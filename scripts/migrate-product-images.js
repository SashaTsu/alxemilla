/*
 * Creates responsive WebP derivatives from the JPEGs already referenced by
 * products. The original objects are never replaced or deleted.
 *
 * Default: read-only audit.
 * Write mode (run only after explicit production approval):
 *   npm run migrate:images -- --apply --confirm-project=knitting-shop-7526c
 */
const crypto = require('crypto');
const admin = require('firebase-admin');
const sharp = require('sharp');

const PROJECT_ID = 'knitting-shop-7526c';
const STORAGE_BUCKET = 'knitting-shop-7526c.firebasestorage.app';
const WIDTHS = [480, 960, 1600];
const CACHE_CONTROL = 'public,max-age=31536000,immutable';
const APPLY = process.argv.includes('--apply');
const CONFIRM_PROJECT = process.argv
  .find((arg) => arg.startsWith('--confirm-project='))
  ?.split('=')[1];

if (APPLY && CONFIRM_PROJECT !== PROJECT_ID) {
  throw new Error(`Write mode requires --confirm-project=${PROJECT_ID}`);
}

admin.initializeApp({ projectId: PROJECT_ID, storageBucket: STORAGE_BUCKET });
const db = admin.firestore();
const bucket = admin.storage().bucket();

function storageObjectFromUrl(value) {
  if (!value || typeof value !== 'string') return null;
  const url = new URL(value);

  const firebaseMatch = url.pathname.match(/^\/v0\/b\/[^/]+\/o\/(.+)$/);
  if (firebaseMatch) return decodeURIComponent(firebaseMatch[1]);

  if (url.hostname === 'storage.googleapis.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.shift() === STORAGE_BUCKET) return decodeURIComponent(parts.join('/'));
  }
  return null;
}

function imageSlots(product) {
  const slots = [];
  if (product.image?.jpegUrl) {
    slots.push({ label: 'image', root: 'image', image: product.image });
  }
  if (product.hoverImage?.jpegUrl) {
    slots.push({ label: 'hoverImage', root: 'hoverImage', image: product.hoverImage });
  }
  if (Array.isArray(product.images)) {
    product.images.forEach((image, index) => {
      if (image?.jpegUrl) {
        slots.push({ label: `images.${index}`, root: 'images', image });
      }
    });
  }
  return slots;
}

function displayDimensions(metadata) {
  const swapsAxes = [5, 6, 7, 8].includes(metadata.orientation);
  return {
    width: swapsAxes ? metadata.height : metadata.width,
    height: swapsAxes ? metadata.width : metadata.height,
  };
}

function variantWidths(sourceWidth) {
  if (sourceWidth < 960) return [];
  const widths = WIDTHS.filter((candidate) => candidate <= sourceWidth);
  if (sourceWidth < 1600 && !widths.includes(sourceWidth)) widths.push(sourceWidth);
  return widths;
}

function publicUrl(objectName) {
  return `https://firebasestorage.googleapis.com/v0/b/${STORAGE_BUCKET}/o/${encodeURIComponent(objectName)}?alt=media`;
}

async function inspectSource(objectName, cache) {
  if (cache.has(objectName)) return cache.get(objectName);

  const task = (async () => {
    const file = bucket.file(objectName);
    const [[storageMetadata], [buffer]] = await Promise.all([
      file.getMetadata(),
      file.download(),
    ]);
    const metadata = await sharp(buffer).metadata();
    const { width, height } = displayDimensions(metadata);
    if (!width || !height) throw new Error('Image dimensions are unavailable');
    if (metadata.format !== 'jpeg')
      throw new Error(`Expected JPEG, got ${metadata.format}`);

    return {
      buffer,
      file,
      storageMetadata,
      width,
      height,
      eligibleWidths: variantWidths(width),
    };
  })();
  cache.set(objectName, task);
  return task;
}

async function ensureSourceCache(source) {
  if (source.storageMetadata.cacheControl !== CACHE_CONTROL) {
    await source.file.setMetadata({ cacheControl: CACHE_CONTROL });
    source.storageMetadata.cacheControl = CACHE_CONTROL;
  }
}

async function createVariants(objectName, source) {
  const fingerprint = crypto
    .createHash('sha256')
    .update(`${objectName}:${source.storageMetadata.generation}`)
    .digest('hex')
    .slice(0, 16);
  const slash = objectName.lastIndexOf('/');
  const directory = slash >= 0 ? objectName.slice(0, slash) : 'products';
  const variants = [];

  for (const width of source.eligibleWidths) {
    const object = `${directory}/optimized/migration-v1/${fingerprint}-${width}.webp`;
    const output = await sharp(source.buffer)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 88, effort: 6 })
      .toBuffer({ resolveWithObject: true });

    if (output.info.width !== width) {
      throw new Error(
        `Refused unexpected ${output.info.width}px output for ${objectName}`,
      );
    }

    try {
      await bucket.file(object).save(output.data, {
        resumable: false,
        preconditionOpts: { ifGenerationMatch: 0 },
        metadata: { contentType: 'image/webp', cacheControl: CACHE_CONTROL },
      });
    } catch (error) {
      // A previous interrupted run may already have produced this immutable file.
      if (![409, 412].includes(Number(error.code))) throw error;
    }
    variants.push({
      url: publicUrl(object),
      width: output.info.width,
      height: output.info.height,
    });
  }

  await ensureSourceCache(source);
  return variants;
}

async function main() {
  const snapshot = await db.collection('products').get();
  const sourceCache = new Map();
  const generatedCache = new Map();
  const report = [];

  for (const document of snapshot.docs) {
    const product = document.data();
    const changedRoots = new Set();

    for (const slot of imageSlots(product)) {
      const objectName = storageObjectFromUrl(slot.image.jpegUrl);
      if (!objectName) {
        report.push({ product: document.id, slot: slot.label, status: 'external-url' });
        continue;
      }

      try {
        const source = await inspectSource(objectName, sourceCache);
        report.push({
          product: document.id,
          slot: slot.label,
          object: objectName,
          source: `${source.width}x${source.height}`,
          variants: source.eligibleWidths,
          status: source.eligibleWidths.length ? 'eligible' : 'leave-as-is',
        });

        if (!APPLY) continue;
        if (source.eligibleWidths.length === 0) {
          await ensureSourceCache(source);
          continue;
        }
        if (!generatedCache.has(objectName)) {
          generatedCache.set(objectName, createVariants(objectName, source));
        }
        slot.image.variants = {
          ...(slot.image.variants || {}),
          webp: await generatedCache.get(objectName),
        };
        changedRoots.add(slot.root);
      } catch (error) {
        report.push({
          product: document.id,
          slot: slot.label,
          object: objectName,
          status: 'leave-as-is',
          reason: error.message,
        });
      }
    }

    if (APPLY && changedRoots.size) {
      const updates = Object.fromEntries(
        [...changedRoots].map((root) => [root, product[root]]),
      );
      await document.ref.update(updates);
    }
  }

  console.table(report);
  console.log(
    APPLY
      ? `Migration completed for ${PROJECT_ID}; originals were preserved.`
      : `Read-only audit completed. Re-run with --apply --confirm-project=${PROJECT_ID} only after approval.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
