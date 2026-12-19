import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js';
import { app } from './firebase.js';

const CACHE_CONTROL = 'public,max-age=31536000,immutable';
const WEBP_WIDTHS = [480, 960, 1600];
const WEBP_QUALITY = 0.88;

function safeSegment(value, fallback) {
  const normalized = String(value || '')
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || fallback;
}

function publicDownloadUrl(url) {
  const parsed = new URL(url);
  parsed.searchParams.delete('token');
  parsed.searchParams.set('alt', 'media');
  return parsed.toString();
}

async function decodeImage(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Fall through to the broadly supported HTMLImageElement path.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Не удалось прочитать изображение'));
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== type) {
          reject(new Error(`Браузер не смог создать ${type}`));
          return;
        }
        resolve(blob);
      },
      type,
      quality,
    );
  });
}

async function createWebpVariant(source, sourceWidth, sourceHeight, width) {
  const height = Math.round((sourceHeight * width) / sourceWidth);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Не удалось подготовить изображение');

  context.drawImage(source, 0, 0, width, height);
  const blob = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY);
  canvas.width = 1;
  canvas.height = 1;

  return { blob, width, height };
}

function getVariantWidths(sourceWidth) {
  if (sourceWidth < 960) return [];
  const widths = WEBP_WIDTHS.filter((candidate) => candidate <= sourceWidth);
  if (sourceWidth < 1600 && !widths.includes(sourceWidth)) widths.push(sourceWidth);
  return widths;
}

export async function uploadOptimizedProductImage(file, productId, role = 'image') {
  if (!productId) {
    throw new Error('Сначала укажите ID товара');
  }

  const source = await decodeImage(file);
  const sourceWidth = source.naturalWidth || source.width;
  const sourceHeight = source.naturalHeight || source.height;
  if (!sourceWidth || !sourceHeight)
    throw new Error('Не удалось определить размер изображения');

  const version = crypto.randomUUID();
  const productPath = safeSegment(productId, 'product');
  const rolePath = safeSegment(role, 'image');
  const originalName = safeSegment(file.name, 'original.jpg');
  const storage = getStorage(app);

  const originalRef = ref(
    storage,
    `products/${productPath}/originals/${rolePath}-${version}-${originalName}`,
  );
  await uploadBytes(originalRef, file, {
    contentType: 'image/jpeg',
    cacheControl: CACHE_CONTROL,
  });
  const jpegUrl = publicDownloadUrl(await getDownloadURL(originalRef));

  const variants = [];
  try {
    for (const width of getVariantWidths(sourceWidth)) {
      const variant = await createWebpVariant(source, sourceWidth, sourceHeight, width);
      const variantRef = ref(
        storage,
        `products/${productPath}/optimized/${rolePath}-${version}-${width}.webp`,
      );
      await uploadBytes(variantRef, variant.blob, {
        contentType: 'image/webp',
        cacheControl: CACHE_CONTROL,
      });
      variants.push({
        url: publicDownloadUrl(await getDownloadURL(variantRef)),
        width: variant.width,
        height: variant.height,
      });
    }
  } finally {
    if (typeof source.close === 'function') source.close();
  }

  return {
    jpegUrl,
    width: sourceWidth,
    height: sourceHeight,
    variants: { webp: variants },
  };
}

export { CACHE_CONTROL, WEBP_WIDTHS };
