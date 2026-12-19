/*
 * Copies the public product catalog into the LOCAL Firestore emulator.
 *
 * Reads only the public production API (getProducts + getProduct per item),
 * never writes to production: FIRESTORE_EMULATOR_HOST is always set (default
 * 127.0.0.1:8080, see firebase.json) before the Admin SDK starts, so every
 * write goes to the emulator.
 *
 * Usage (emulators already running in another terminal):
 *   npm run emulators:seed
 */
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';

const admin = require('firebase-admin');

const PROJECT_ID = 'knitting-shop-7526c';
const SOURCE = process.env.SEED_SOURCE || 'https://alxemilla.com';

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status} ${res.statusText}`);
  return res.json();
}

async function main() {
  admin.initializeApp({ projectId: PROJECT_ID });
  const db = admin.firestore();

  const list = await getJson(`${SOURCE}/getProducts`);
  console.log(`Fetched ${list.length} products from ${SOURCE}`);

  for (const { id } of list) {
    const product = await getJson(`${SOURCE}/getProduct?id=${encodeURIComponent(id)}`);
    delete product.id; // the document ID is canonical
    await db.collection('products').doc(id).set(product);
    console.log(`  seeded products/${id}`);
  }
  console.log(`Done: emulator at ${process.env.FIRESTORE_EMULATOR_HOST}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
