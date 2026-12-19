const functions = require('firebase-functions/v1');
const { defineJsonSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const { FieldValue } = require('firebase-admin/firestore');
const crypto = require('crypto');

admin.initializeApp();
const db = admin.firestore();

const FUNCTIONS_CONFIG = defineJsonSecret('FUNCTIONS_CONFIG_EXPORT');

// === НАСТРОЙКИ ===
const ADMIN_EMAIL = 'alxemilla@gmail.com';

const allowedOrigins = [
  'https://alxemilla.com',
  'https://www.alxemilla.com',
  'https://knitting-shop-7526c.web.app',
  'http://localhost:5000',
];
// Hostnames reCAPTCHA may report for a solved challenge.
const allowedCaptchaHosts = [
  'alxemilla.com',
  'www.alxemilla.com',
  'knitting-shop-7526c.web.app',
  'knitting-shop-7526c.firebaseapp.com',
  'localhost',
];

const PRODUCT_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;
const LOCALES = ['ru', 'en', 'sr'];

const corsFn = require('cors')({
  origin: (origin, callback) => {
    callback(null, allowedOrigins.includes(origin));
  },
});

function getLegacyConfig() {
  const config = FUNCTIONS_CONFIG.value();

  return {
    GMAIL_USER: config?.gmail?.email || '',
    GMAIL_PASS: config?.gmail?.pass || '',
    RECAPTCHA_SECRET: config?.recaptcha?.secret || '',
    SKIP_CAPTCHA_SECRET: config?.test?.skip_captcha_secret || '',
  };
}

function createTransporter(gmailUser, gmailPass) {
  // Required lazily so catalog requests do not pay for loading nodemailer.
  const nodemailer = require('nodemailer');
  return nodemailer.createTransport({
    service: 'Gmail',
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
  });
}

function setCatalogCache(res) {
  res.set(
    'Cache-Control',
    'public, max-age=30, s-maxage=60, stale-while-revalidate=3600',
  );
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPriceNumber(price) {
  if (typeof price === 'number') return price;
  const match = String(price || '')
    .replace(',', '.')
    .match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function isValidProductId(id) {
  return typeof id === 'string' && PRODUCT_ID_RE.test(id);
}

// Answers 405 for any method not listed. OPTIONS is handled by cors.
function allowMethods(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.set('Allow', methods.join(', '));
  res.status(405).send('Method Not Allowed');
  return false;
}

// Short, readable order numbers such as "K7P3QX": no 0/O or 1/I/L to mix up.
const ORDER_ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ORDER_ID_LENGTH = 6;

function newOrderId() {
  let id = '';
  for (let i = 0; i < ORDER_ID_LENGTH; i++) {
    id += ORDER_ID_ALPHABET[crypto.randomInt(ORDER_ID_ALPHABET.length)];
  }
  return id;
}

// Saves the order under a new short id; create() fails if the id is taken,
// so a rare collision is retried instead of overwriting another order.
async function saveOrder(orderData) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const ref = db.collection('orders').doc(newOrderId());
    try {
      await ref.create(orderData);
      return ref;
    } catch (err) {
      if (err.code !== 6) throw err; // 6 = ALREADY_EXISTS
    }
  }
  throw new Error('Could not pick a free order id');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

// ——————————————————————————————————————————
// 1) getProducts
// ——————————————————————————————————————————
exports.getProducts = functions.region('europe-west1').https.onRequest((req, res) => {
  corsFn(req, res, async () => {
    if (!allowMethods(req, res, ['GET', 'HEAD'])) return;
    try {
      const snap = await db.collection('products').get();
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          category: data.category,
          price: data.price,
          group: data.group || '',
          color: data.color || {},
          image: data.image,
          hoverImage: data.hoverImage,
          translations: {
            ru: { title: data.translations?.ru?.title || '' },
            en: { title: data.translations?.en?.title || '' },
            sr: { title: data.translations?.sr?.title || '' },
          },
        };
      });
      setCatalogCache(res);
      res.json(list);
    } catch (err) {
      console.error('getProducts error:', err);
      res.status(500).send('Internal Server Error');
    }
  });
});

// ——————————————————————————————————————————
// 2) getProduct
// ——————————————————————————————————————————
exports.getProduct = functions.region('europe-west1').https.onRequest((req, res) => {
  corsFn(req, res, async () => {
    if (!allowMethods(req, res, ['GET', 'HEAD'])) return;
    const id = req.query.id;
    if (typeof id !== 'string' || !id || id.length > 150 || id.includes('/')) {
      return res.status(404).send('Not found');
    }
    try {
      const doc = await db.collection('products').doc(id).get();

      if (!doc.exists) {
        return res.status(404).send('Not found');
      }

      const d = doc.data();
      // The download link is public only for free patterns; a paid pattern's
      // file is sent by hand after payment.
      const isFree = getPriceNumber(d.price) === 0;

      setCatalogCache(res);
      res.json({
        id: doc.id,
        category: d.category || '',
        price: d.price || '',
        sizes: Array.isArray(d.sizes) ? d.sizes : [],
        image: d.image || '',
        hoverImage: d.hoverImage || '',
        images: Array.isArray(d.images) ? d.images.filter(Boolean) : [],
        fileUrl: isFree ? d.fileUrl || '' : '',
        color: d.color || { name: '', rgb: '' },
        group: d.group || '',
        stock: d.stock || {},
        translations: Object.fromEntries(
          LOCALES.map((lang) => [
            lang,
            {
              title: d.translations?.[lang]?.title || '',
              description: d.translations?.[lang]?.description || '',
              materials: d.translations?.[lang]?.materials || '',
              sizeChart: d.translations?.[lang]?.sizeChart || '',
            },
          ]),
        ),
      });
    } catch (err) {
      console.error('getProduct error:', err);
      res.status(500).send('Internal Server Error');
    }
  });
});

// ——————————————————————————————————————————
// 3) createOrder
// ——————————————————————————————————————————
async function verifyCaptcha(token, secret) {
  const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
  });
  if (!response.ok) throw new Error(`siteverify HTTP ${response.status}`);
  const data = await response.json();
  return data.success === true && allowedCaptchaHosts.includes(data.hostname);
}

exports.createOrder = functions
  .region('europe-west1')
  .runWith({ secrets: [FUNCTIONS_CONFIG] })
  .https.onRequest((req, res) => {
    corsFn(req, res, async () => {
      if (!allowMethods(req, res, ['POST'])) return;
      const data = req.body && typeof req.body === 'object' ? req.body : {};
      const { name, email, comment, size, productId } = data;
      const preorder = data.preorder === true;

      const { GMAIL_USER, GMAIL_PASS, RECAPTCHA_SECRET, SKIP_CAPTCHA_SECRET } =
        getLegacyConfig();

      // --- 0. Имя ---
      const n = typeof name === 'string' ? name.trim() : '';
      if (!/^(?=(?:.*[\p{L}]){2,})[\p{L} .'-]+$/u.test(n) || n.length > 100) {
        return res.status(400).send('Invalid name');
      }

      // --- 1. Email ---
      const e = typeof email === 'string' ? email.trim() : '';
      const emailRe =
        /^[A-Za-z0-9]+(?:[._%+-][A-Za-z0-9]+)*@(?:[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)*\.[A-Za-z]{2,}$/;
      if (!emailRe.test(e) || e.length > 254 || e.split('@')[0].length > 64) {
        return res.status(400).send('Invalid email');
      }

      // --- 2. Комментарий ---
      const c = typeof comment === 'string' ? comment.trim() : '';
      if (!c || c.length > 500 || /<[^>]+>/.test(c)) {
        return res.status(400).send('Invalid comment');
      }

      // --- 3. Товар ---
      if (!isValidProductId(productId)) {
        return res.status(400).send('Invalid product');
      }

      try {
        // --- 4. reCAPTCHA (before any database read, so bots cost nothing) ---
        const skipHeader = req.headers['x-skip-captcha'];
        const skipCaptcha =
          SKIP_CAPTCHA_SECRET !== '' &&
          typeof skipHeader === 'string' &&
          safeEqual(skipHeader, SKIP_CAPTCHA_SECRET);

        if (skipCaptcha) {
          console.log('Skipping CAPTCHA (test header matched)');
        } else {
          const token = data['g-recaptcha-response'];
          if (typeof token !== 'string' || !token) {
            return res.status(400).send('Missing CAPTCHA token');
          }
          if (!(await verifyCaptcha(token, RECAPTCHA_SECRET))) {
            return res.status(403).send('CAPTCHA verification failed');
          }
        }

        // --- 5. Размер и цвет берём из данных товара ---
        const prodSnap = await db.collection('products').doc(productId).get();
        if (!prodSnap.exists) {
          return res.status(400).send('Invalid product');
        }
        const productData = prodSnap.data();
        const validSizes = Array.isArray(productData.sizes) ? productData.sizes : [];
        const isPattern = productData.category === 'pattern';

        let orderSize = '';
        if (!isPattern) {
          if (!validSizes.includes(size)) {
            return res.status(400).send('Invalid size');
          }
          orderSize = size;
        } else if (typeof size === 'string' && validSizes.includes(size)) {
          orderSize = size;
        }
        const orderColor = isPattern ? '' : String(productData.color?.name || '');
        const productTitle = String(productData.translations?.ru?.title || productId);

        // --- 6. Заказ в Firestore ---
        const orderData = {
          productId,
          name: n,
          email: e,
          comment: c,
          created: FieldValue.serverTimestamp(),
        };
        if (orderSize) orderData.size = orderSize;
        if (orderColor) orderData.color = orderColor;
        if (preorder) orderData.preorder = true;

        const ref = await saveOrder(orderData);
        const orderId = ref.id;

        // --- 7. Письмо админу ---
        // The order is already saved: a mail failure is logged and flagged on
        // the order, but the customer still gets a success answer so that
        // they do not submit the same order twice.
        const kind = preorder ? 'предзаказ' : 'заказ';
        const rows = [
          ['Номер заказа', orderId],
          ['Тип', kind],
          ['Товар', `${productTitle} (${productId})`],
          ['Размер', orderSize],
          ['Цвет', orderColor],
          ['Имя', n],
          ['Email', e],
          ['Комментарий', c],
        ];
        try {
          await createTransporter(GMAIL_USER, GMAIL_PASS).sendMail({
            from: `"Alxemilla Shop" <${GMAIL_USER}>`,
            to: ADMIN_EMAIL,
            replyTo: e,
            subject: `Новый ${kind} №${orderId}`,
            text: rows.map(([label, value]) => `${label}: ${value || ''}`).join('\n'),
            html: `
              <h2>Новый ${escapeHtml(kind)} №${escapeHtml(orderId)}</h2>
              <ul>
                ${rows
                  .map(
                    ([label, value]) =>
                      `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value || '')}</li>`,
                  )
                  .join('')}
              </ul>
            `,
          });
        } catch (mailErr) {
          console.error(`Order ${orderId} saved, but the admin email failed:`, mailErr);
          await ref.update({ emailFailed: true }).catch((updateErr) => {
            console.error('Could not flag the order:', updateErr);
          });
        }

        // --- 8. Ответ клиенту ---
        return res.json({ id: orderId });
      } catch (err) {
        console.error('Error in createOrder:', err);
        return res.status(500).send('Internal server error');
      }
    });
  });

// ——————————————————————————————————————————
// 4) addOrUpdateProduct (admin-claim)
// ——————————————————————————————————————————
const isStr = (v, max) => typeof v === 'string' && v.length <= max;
const isHttpsUrl = (v) => isStr(v, 2048) && /^https:\/\/[^\s"<>]+$/.test(v);

function cleanImage(img) {
  if (img === null || img === undefined || img === '') return null;
  if (typeof img !== 'object' || Array.isArray(img)) throw new Error('image');
  if (img.jpegUrl && !isHttpsUrl(img.jpegUrl)) throw new Error('image url');
  const webp = img.variants?.webp;
  if (webp !== undefined) {
    if (!Array.isArray(webp) || webp.length > 20) throw new Error('image variants');
    for (const v of webp) {
      if (!v || !isHttpsUrl(v.url) || !(Number(v.width) > 0)) {
        throw new Error('image variant');
      }
    }
  }
  for (const key of ['avifUrl', 'webpUrl', 'url']) {
    if (img[key] && !isHttpsUrl(img[key])) throw new Error(`image ${key}`);
  }
  return img;
}

function validateProduct(data) {
  if (!isValidProductId(data.id)) throw new Error('id');
  if (!isStr(data.category, 50) || !data.category.trim()) throw new Error('category');
  if (!(isStr(data.price, 30) || typeof data.price === 'number'))
    throw new Error('price');

  const sizes = data.sizes ?? [];
  if (!Array.isArray(sizes) || sizes.length > 40 || !sizes.every((s) => isStr(s, 20))) {
    throw new Error('sizes');
  }

  const stock = data.stock ?? {};
  if (typeof stock !== 'object' || Array.isArray(stock)) throw new Error('stock');
  for (const [key, qty] of Object.entries(stock)) {
    if (key.length > 20 || !Number.isInteger(qty) || qty < 0 || qty > 100000) {
      throw new Error('stock');
    }
  }

  const color = data.color || { name: '', rgb: '' };
  if (
    typeof color !== 'object' ||
    !isStr(color.name ?? '', 50) ||
    !(
      color.rgb === undefined ||
      color.rgb === '' ||
      /^#[0-9A-Fa-f]{3,8}$/.test(color.rgb)
    )
  ) {
    throw new Error('color');
  }

  if (!isStr(data.group ?? '', 100)) throw new Error('group');
  if (data.fileUrl && !isHttpsUrl(data.fileUrl)) throw new Error('fileUrl');

  const images = data.images ?? [];
  if (!Array.isArray(images) || images.length > 30) throw new Error('images');

  const translations = data.translations;
  if (!translations || typeof translations !== 'object') throw new Error('translations');
  const cleanTranslations = {};
  for (const lang of LOCALES) {
    const tr = translations[lang] || {};
    if (!isStr(tr.title ?? '', 200)) throw new Error(`title ${lang}`);
    for (const field of ['description', 'materials', 'sizeChart']) {
      if (!isStr(tr[field] ?? '', 10000)) throw new Error(`${field} ${lang}`);
    }
    cleanTranslations[lang] = {
      title: tr.title || '',
      description: tr.description || '',
      materials: tr.materials || '',
      sizeChart: tr.sizeChart || '',
    };
  }

  return {
    category: data.category.trim(),
    price: data.price,
    sizes,
    image: cleanImage(data.image),
    hoverImage: cleanImage(data.hoverImage),
    images: images.map(cleanImage).filter(Boolean),
    translations: cleanTranslations,
    fileUrl: data.fileUrl || '',
    color: { name: color.name || '', rgb: color.rgb || '' },
    group: data.group || '',
    stock,
  };
}

exports.addOrUpdateProduct = functions
  .region('europe-west1')
  .https.onRequest((req, res) => {
    corsFn(req, res, async () => {
      if (!allowMethods(req, res, ['POST'])) return;
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).send('Unauthorized');
      }

      const idToken = authHeader.split(' ')[1];
      let decoded;

      try {
        decoded = await admin.auth().verifyIdToken(idToken);
      } catch (err) {
        return res.status(401).send('Invalid or expired token');
      }

      if (decoded.admin !== true) {
        return res.status(403).send('Forbidden');
      }

      const data = req.body;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return res.status(400).send('Invalid body');
      }

      let product;
      try {
        product = validateProduct(data);
      } catch (err) {
        return res.status(400).send(`Invalid product field: ${err.message}`);
      }

      try {
        await db.collection('products').doc(data.id).set(product, { merge: true });
        return res.status(200).json({ id: data.id });
      } catch (err) {
        console.error('Product save error:', err);
        return res.status(500).send('Failed to save product');
      }
    });
  });
