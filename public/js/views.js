import { fetchProducts, fetchProduct, submitOrder } from './api.js';
import { t, tColor, getCurrentLang } from './locale.js';

const SITE_ORIGIN = 'https://alxemilla.com';
// The shop's PayPal.Me name (what follows paypal.me/). Patterns are paid
// through a PayPal.Me link with the price; prices on the site are in euros.
const PAYPAL_ME = 'alxemilla';

function payPalMeUrl(amount) {
  if (!/^[A-Za-z0-9]{1,20}$/.test(PAYPAL_ME) || !(amount > 0)) return '';
  return `https://www.paypal.com/paypalme/${PAYPAL_ME}/${amount}EUR`;
}
export const CATEGORIES = ['clothing', 'bags', 'pattern'];

function getPriceNumber(p) {
  // Получить число из строки (например, "1500 €" => 1500, "0" => 0)
  if (typeof p.price === 'number') return p.price;
  if (!p.price) return 0;
  const match = String(p.price)
    .replace(',', '.')
    .match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : 0;
}
function getColorTitle(c) {
  if (!c) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(getColorTitle).join(', ');
  if (typeof c === 'object' && c.name) return c.name;
  return String(c);
}

// Static assets. The logo is served from Hosting (small, cached for a year);
// the social icons stay in Firebase Storage.
const STORAGE_ICONS =
  'https://firebasestorage.googleapis.com/v0/b/knitting-shop-7526c.firebasestorage.app/o/icons_and_logo%2F';
const ASSETS = {
  logo: {
    avif: '/assets/images/logo-280.avif',
    webp: '/assets/images/logo-280.webp',
    png: '/assets/images/logo-280.png',
  },
  instagram: {
    avif: `${STORAGE_ICONS}instagram.avif?alt=media`,
    webp: `${STORAGE_ICONS}instagram.webp?alt=media`,
    jpg: `${STORAGE_ICONS}instagram.jpg?alt=media`,
  },
  gmail: {
    avif: `${STORAGE_ICONS}gmail.avif?alt=media`,
    webp: `${STORAGE_ICONS}gmail.webp?alt=media`,
    png: `${STORAGE_ICONS}gmail.png?alt=media`,
  },
  etsy: {
    avif: `${STORAGE_ICONS}etsy.avif?alt=media`,
    webp: `${STORAGE_ICONS}etsy.webp?alt=media`,
    png: `${STORAGE_ICONS}etsy.png?alt=media`,
  },
  ravelry: {
    avif: `${STORAGE_ICONS}ravelry.avif?alt=media`,
    webp: `${STORAGE_ICONS}ravelry.webp?alt=media`,
    jpg: `${STORAGE_ICONS}ravelry.jpg?alt=media`,
  },
};

function pictureHTML(srcs, alt, cls, w, h, loading = 'lazy') {
  return `
    <picture>
      ${srcs.avif ? `<source srcset="${srcs.avif}" type="image/avif">` : ''}
      ${srcs.webp ? `<source srcset="${srcs.webp}" type="image/webp">` : ''}
      <img src="${srcs.jpg || srcs.png}"
           alt="${escapeHtml(alt)}"
           ${cls ? `class="${cls}"` : ''}
           ${w ? `width="${w}"` : ''}
           ${h ? `height="${h}"` : ''}
           style="border-radius:8px;"
           loading="${loading}"
           decoding="async">
    </picture>
  `;
}

const CATALOG_IMAGE_SIZES =
  '(max-width: 480px) calc(100vw - 80px), (max-width: 768px) calc(50vw - 40px), (max-width: 1024px) calc(33vw - 40px), 285px';
const PRODUCT_IMAGE_SIZES = '(max-width: 600px) 72vw, (max-width: 1024px) 100vw, 720px';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
const escapeAttribute = escapeHtml;

function multilineHtml(text) {
  return escapeHtml(text).split('\n').join('<br>');
}

// Only allow plain colour values in inline styles (hex, rgb(), named colours).
function safeColor(value) {
  const v = String(value || '').trim();
  return /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i.test(v) ? v : '#eee';
}

function productPath(id) {
  return `/product/${encodeURIComponent(id)}`;
}

function getImageUrl(image) {
  return image?.jpegUrl || image?.url || '';
}

function getWebpSrcset(image) {
  const variants = Array.isArray(image?.variants?.webp) ? image.variants.webp : [];
  return variants
    .filter((variant) => variant?.url && Number(variant.width) > 0)
    .sort((a, b) => Number(a.width) - Number(b.width))
    .map((variant) => `${variant.url} ${Number(variant.width)}w`)
    .join(', ');
}

function renderProductImage(
  image,
  {
    alt = '',
    className = '',
    loading = 'lazy',
    fetchPriority = 'auto',
    sizes = PRODUCT_IMAGE_SIZES,
    deferred = false,
  } = {},
) {
  const jpegUrl = getImageUrl(image);
  if (!jpegUrl) return '';

  const width = Number(image?.width) || '';
  const height = Number(image?.height) || '';
  const webpSrcset = getWebpSrcset(image);
  const sourceAttribute = deferred ? 'data-srcset' : 'srcset';
  const imageAttribute = deferred ? 'data-src' : 'src';
  const deferredClass = deferred ? ' deferred-product-picture' : '';

  return `
    <picture class="product-picture${deferredClass}">
      ${
        webpSrcset
          ? `<source type="image/webp" ${sourceAttribute}="${escapeAttribute(webpSrcset)}" sizes="${escapeAttribute(sizes)}">`
          : ''
      }
      <img
        ${imageAttribute}="${escapeAttribute(jpegUrl)}"
        ${width ? `width="${width}"` : ''}
        ${height ? `height="${height}"` : ''}
        alt="${escapeAttribute(alt)}"
        class="product-image ${escapeAttribute(className)}"
        loading="${loading}"
        decoding="async"
        fetchpriority="${fetchPriority}"
        ${webpSrcset ? `sizes="${escapeAttribute(sizes)}"` : ''}>
    </picture>`;
}

function markImageReady(image) {
  image.classList.add('is-loaded');
  image.closest('.card-image, .slider-slide')?.classList.add('is-loaded');
}

function initializeImageLoading(root) {
  root.querySelectorAll('img.product-image:not([data-src])').forEach((image) => {
    if (image.complete) markImageReady(image);
    else {
      image.addEventListener('load', () => markImageReady(image), { once: true });
      image.addEventListener('error', () => markImageReady(image), { once: true });
    }
  });
}

function loadDeferredPictures(root) {
  root.querySelectorAll('picture.deferred-product-picture').forEach((picture) => {
    picture.querySelectorAll('[data-srcset]').forEach((source) => {
      source.srcset = source.dataset.srcset;
      source.removeAttribute('data-srcset');
    });
    const image = picture.querySelector('img[data-src]');
    if (image) {
      image.addEventListener('load', () => markImageReady(image), { once: true });
      image.src = image.dataset.src;
      image.removeAttribute('data-src');
    }
    picture.classList.remove('deferred-product-picture');
  });
}

function scheduleDeferredPictures(root) {
  const load = () => loadDeferredPictures(root);
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(load, { timeout: 800 });
  } else {
    setTimeout(load, 250);
  }
}

let recaptchaPromise;
function loadRecaptcha() {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
  if (recaptchaPromise) return recaptchaPromise;

  recaptchaPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.grecaptcha);
    script.onerror = () => {
      script.remove();
      recaptchaPromise = undefined;
      reject(new Error('Не удалось загрузить CAPTCHA'));
    };
    document.head.appendChild(script);
  });
  return recaptchaPromise;
}

// ——— Page metadata (title, description, canonical, robots) ———

function setMetaContent(selector, attr, key, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setPageMeta({ title = '', description = '', path = '/', noindex = false } = {}) {
  const fullTitle = title ? `${title} — alxemilla` : t('meta.siteTitle');
  const desc = (description || t('meta.siteDescription'))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  const url = `${SITE_ORIGIN}${path}`;
  document.title = fullTitle;
  setMetaContent('meta[name="description"]', 'name', 'description', desc);
  setMetaContent('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  setMetaContent('meta[property="og:description"]', 'property', 'og:description', desc);
  setMetaContent('meta[property="og:url"]', 'property', 'og:url', url);
  setMetaContent(
    'meta[name="robots"]',
    'name',
    'robots',
    noindex ? 'noindex' : 'index, follow',
  );
  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = url;
  setStructuredData(null);
}

function setStructuredData(data) {
  let script = document.getElementById('structured-data');
  if (!data) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'structured-data';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
}

// ——— Routing ———
// Every view renders only; history is handled here so that direct links,
// reloads, Back/Forward and language switches all go through one place.

let renderSeq = 0;
function startRender() {
  renderSeq += 1;
  return renderSeq;
}
function isStale(seq) {
  return seq !== renderSeq;
}

function getApp() {
  const app = document.getElementById('app');
  app.className = '';
  return app;
}

function renderStatus(app, message, retry) {
  app.innerHTML = `
    <div class="container">
      <p class="page-status" role="status">${escapeHtml(message)}</p>
      ${retry ? `<button type="button" class="back-button" id="page-retry">${escapeHtml(t('common.retry'))}</button>` : ''}
    </div>`;
  app.setAttribute('aria-busy', retry ? 'false' : 'true');
  if (retry) document.getElementById('page-retry').addEventListener('click', retry);
}

function renderLoadError(app, seq, retry) {
  if (isStale(seq)) return;
  app.removeAttribute('aria-busy');
  renderStatus(app, t('common.loadError'), retry);
}

function finishRender(app) {
  app.removeAttribute('aria-busy');
}

// Show "Loading…" only if the data takes noticeably long, so cached
// navigation does not flash.
function showLoadingLater(app, seq) {
  const timer = setTimeout(() => {
    if (!isStale(seq)) renderStatus(app, t('common.loading'));
  }, 250);
  return () => clearTimeout(timer);
}

export function renderRoute(path = location.pathname, state = history.state || {}) {
  closeProductTabModal();
  if (path.startsWith('/product/')) {
    return showProduct(safeDecode(path.slice('/product/'.length)));
  }
  if (path.startsWith('/order/')) {
    return renderOrderForm(
      safeDecode(path.slice('/order/'.length)),
      state?.size,
      state?.color,
      state?.preorder,
    );
  }
  if (path === '/about') return renderAbout();
  if (path === '/delivery') return renderDelivery();
  const category = path.replace(/^\/|\/$/g, '');
  if (CATEGORIES.includes(category)) return renderProductList(category);
  if (path !== '/') history.replaceState({}, '', '/');
  return renderProductList(null);
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function navigate(path, state = {}) {
  if (location.pathname === path) history.replaceState(state, '', path);
  else history.pushState(state, '', path);
  renderRoute(path, state);
  updateNavCurrent();
  window.scrollTo(0, 0);
}

export function updateNavCurrent() {
  document.querySelectorAll('.sidebar-menu a[data-nav]').forEach((a) => {
    if (a.getAttribute('href') === location.pathname)
      a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

// ——— Sidebar ———

export function renderSidebar() {
  const user = window.currentUser || null;
  const lang = getCurrentLang();
  const path = location.pathname;
  const item = (href, label) =>
    `<li><a href="${href}" data-nav${path === href ? ' aria-current="page"' : ''}>${escapeHtml(label.toUpperCase())}</a></li>`;
  document.querySelector('.sidebar').innerHTML = `
<div class="sidebar-header">
  <a href="/" data-nav>
    ${pictureHTML(ASSETS.logo, 'Alxemilla', 'sidebar-logo', 140, 160, 'eager')}
  </a>
</div>
<div class="lang-switcher" role="group" aria-label="${escapeHtml(t('common.language'))}">
  ${['ru', 'en', 'sr']
    .map(
      (code) =>
        `<button type="button" data-lang="${code}" lang="${code}" aria-pressed="${code === lang}"${code === lang ? ' class="active"' : ''}>${code.toUpperCase()}</button>`,
    )
    .join('')}
</div>

<nav class="sidebar-menu" aria-label="${escapeHtml(t('common.menu'))}">
  <ul>
    ${item('/', t('menu.all'))}
    ${item('/clothing', t('menu.clothing'))}
    ${item('/bags', t('menu.bags'))}
    ${item('/pattern', t('menu.pattern'))}
    ${item('/about', t('menu.about'))}
    ${item('/delivery', t('menu.delivery'))}
    ${user ? `<li><a href="/admin">Добавить товар</a></li>` : ''}
  </ul>
</nav>
  `;
  const burger = document.getElementById('burger');
  if (burger) burger.setAttribute('aria-label', t('common.menu'));
}

// ——— Catalog ———

export async function renderProductList(category = null) {
  const seq = startRender();
  const app = getApp();
  const lang = getCurrentLang();
  setPageMeta({
    title: category ? t(`menu.${category}`) : '',
    path: category ? `/${category}` : '/',
  });

  const cancelLoading = showLoadingLater(app, seq);
  let products;
  try {
    products = await fetchProducts(category);
  } catch (error) {
    cancelLoading();
    console.error(error);
    return renderLoadError(app, seq, () => renderProductList(category));
  }
  cancelLoading();
  if (isStale(seq)) return;
  finishRender(app);

  app.innerHTML = `
  <div class="container">
    <div class="product-grid">
      ${products
        .map((p, index) => {
          const thumb = p.image;
          const hover = p.hoverImage;
          const title = p.translations?.[lang]?.title || '';

          return `
<a class="card" href="${productPath(p.id)}" data-nav>
  <div class="card-image">
    ${renderProductImage(thumb, {
      alt: title,
      className: 'card-primary-image',
      loading: index === 0 ? 'eager' : 'lazy',
      fetchPriority: index === 0 ? 'high' : 'auto',
      sizes: CATALOG_IMAGE_SIZES,
    })}
    ${
      hover
        ? renderProductImage(hover, {
            alt: '',
            className: 'hover',
            loading: 'lazy',
            fetchPriority: 'low',
            sizes: CATALOG_IMAGE_SIZES,
            deferred: true,
          })
        : ''
    }
  </div>
  <div class="card-info">
    <div class="card-title">${escapeHtml(title)}</div>
    <div class="card-price">${getPriceNumber(p) === 0 ? t('product.free') : escapeHtml(p.price)}</div>
  </div>
</a>
`;
        })
        .join('')}
    </div>
  </div>
  <footer class="site-credit">
    Site by <a href="https://www.linkedin.com/in/atsukanova/" target="_blank" rel="noopener">
      Aleksandra Tsukanova
    </a>
  </footer>`;
  initializeImageLoading(app);
  app.querySelectorAll('.card').forEach((card) => {
    const loadHover = () => loadDeferredPictures(card);
    card.addEventListener('pointerenter', loadHover, { once: true });
    card.addEventListener('focusin', loadHover, { once: true });

    const primaryImage = card.querySelector('.card-primary-image');
    if (primaryImage?.complete) scheduleDeferredPictures(card);
    else
      primaryImage?.addEventListener('load', () => scheduleDeferredPictures(card), {
        once: true,
      });
  });
}

// ——— Product tab modal (materials / size chart) ———

let modalReturnFocus = null;

function closeProductTabModal() {
  const modal = document.querySelector('.product-tab-modal');
  if (!modal) return;
  modal.remove();
  document.removeEventListener('keydown', onModalKeydown);
  if (modalReturnFocus?.isConnected) modalReturnFocus.focus();
  modalReturnFocus = null;
}

function onModalKeydown(e) {
  const modal = document.querySelector('.product-tab-modal');
  if (!modal) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeProductTabModal();
    return;
  }
  if (e.key !== 'Tab') return;
  const focusable = [
    ...modal.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])'),
  ];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function openProductTabModal(productTabs, selectedKey = 'materials') {
  let modal = document.querySelector('.product-tab-modal');
  if (!modal) {
    modalReturnFocus = document.activeElement;
    modal = document.createElement('div');
    modal.className = 'product-tab-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'product-tab-modal-title');
    modal.innerHTML = `
      <div class="product-tab-modal-bg"></div>
      <div class="product-tab-modal-panel">
        <button type="button" class="product-tab-modal-close" aria-label="${escapeHtml(t('common.close'))}">&times;</button>
        <div class="product-tab-modal-header" id="product-tab-modal-title">${escapeHtml(t('product.productInfo'))}</div>
        <div class="product-tab-modal-nav" role="tablist"></div>
        <div class="product-tab-modal-content" role="tabpanel" tabindex="0"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('.product-tab-modal-close').onclick = closeProductTabModal;
    modal.querySelector('.product-tab-modal-bg').onclick = closeProductTabModal;
    document.addEventListener('keydown', onModalKeydown);
  }
  modal.querySelector('.product-tab-modal-nav').innerHTML = productTabs
    .map(
      (tab) =>
        `<button type="button" role="tab" aria-selected="${tab.key === selectedKey}" class="product-modal-tab${tab.key === selectedKey ? ' active' : ''}" data-tab="${tab.key}">${escapeHtml(tab.title)}</button>`,
    )
    .join('');
  modal.querySelector('.product-tab-modal-content').innerHTML =
    productTabs.find((tab) => tab.key === selectedKey)?.content || '';

  modal.querySelectorAll('.product-modal-tab').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      openProductTabModal(productTabs, btn.dataset.tab);
      modal.querySelector(`.product-modal-tab[data-tab="${btn.dataset.tab}"]`)?.focus();
    };
  });
  if (!modal.contains(document.activeElement)) {
    modal.querySelector('.product-tab-modal-close').focus();
  }
}

// ——— Product page ———

function productStructuredData(p, tr, priceNum) {
  const images = [p.image, ...(Array.isArray(p.images) ? p.images : [])]
    .map(getImageUrl)
    .filter(Boolean);
  const inStock = Object.values(p.stock || {}).some((n) => Number(n) > 0);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: tr.title || p.id,
    description: tr.description || undefined,
    image: images.length ? [...new Set(images)] : undefined,
    sku: p.id,
    brand: { '@type': 'Brand', name: 'alxemilla' },
    offers: {
      '@type': 'Offer',
      url: `${SITE_ORIGIN}${productPath(p.id)}`,
      price: String(priceNum),
      priceCurrency: 'EUR',
      availability:
        p.category === 'pattern' || inStock
          ? 'https://schema.org/InStock'
          : 'https://schema.org/PreOrder',
    },
  };
}

export async function showProduct(id) {
  const seq = startRender();
  const app = getApp();
  const lang = getCurrentLang();

  const cancelLoading = showLoadingLater(app, seq);
  let p;
  let allProducts;
  try {
    [p, allProducts] = await Promise.all([fetchProduct(id), fetchProducts()]);
  } catch (error) {
    cancelLoading();
    console.error(error);
    return renderLoadError(app, seq, () => showProduct(id));
  }
  cancelLoading();
  if (isStale(seq)) return;
  finishRender(app);

  if (!p) {
    setPageMeta({ title: t('meta.notFound'), path: productPath(id), noindex: true });
    app.innerHTML = `
      <div class="container">
        <p class="page-status">${escapeHtml(t('meta.notFound'))}</p>
        <button type="button" class="back-button" data-nav-to="/">${escapeHtml(t('product.back'))}</button>
      </div>`;
    return;
  }

  const priceNum = getPriceNumber(p);
  const tr = p.translations?.[lang] || {};
  setPageMeta({
    title: tr.title || p.id,
    description: tr.description,
    path: productPath(p.id),
  });
  setStructuredData(productStructuredData(p, tr, priceNum));

  let groupProducts = [];
  if (p.group && typeof p.group === 'string' && p.group.trim() !== '') {
    // Только если у товара реально задана группа!
    groupProducts = allProducts.filter((prod) => prod.group === p.group);
  }

  // Блок цветовых свотчей
  let colorBlock = '';
  if (groupProducts.length > 1) {
    colorBlock = `
    <div class="product-colors" style="margin-bottom:16px;">
      <span id="product-color-label" style="display:block; margin-bottom:6px;">${escapeHtml(t('product.color'))}</span>
      <div role="group" aria-labelledby="product-color-label">
        ${groupProducts
          .map((prod) => {
            const name = tColor(prod.color?.name || '');
            return `<a
  href="${productPath(prod.id)}"
  data-nav
  class="color-swatch"
  title="${escapeAttribute(name)}"
  aria-label="${escapeAttribute(name || prod.id)}"
  style="background: ${safeColor(prod.color?.rgb)};"
  data-id="${escapeAttribute(prod.id)}"
  ${prod.id === p.id ? 'data-active="1" aria-current="true"' : ''}
></a>`;
          })
          .join('')}
      </div>
    </div>
  `;
  } else if (p.color && p.color.rgb) {
    const name = tColor(p.color?.name || '');
    colorBlock = `
    <div class="product-colors" style="margin-bottom:12px;">
      <span style="display:block; margin-bottom:6px;">${escapeHtml(t('order.color') || t('product.color'))}</span>
      <div>
        <span
          class="color-swatch"
          role="img"
          aria-label="${escapeAttribute(name)}"
          style="background: ${safeColor(p.color.rgb)}; opacity:0.7; cursor: default;"
          title="${escapeAttribute(name)}">
        </span>
      </div>
    </div>
  `;
  }

  // Галерея
  const gallery = (
    Array.isArray(p.images) && p.images.length > 0 ? p.images : [p.image, p.hoverImage]
  ).filter((item) => item && typeof item === 'object' && (item.jpegUrl || item.url));

  function renderGalleryImg(item, index) {
    if (!item) return '';
    const alt =
      index === 0
        ? tr.title || ''
        : `${tr.title || ''} — ${t('common.photo', { n: index + 1 })}`;
    return `
      <div class="slider-slide">
        ${renderProductImage(item, {
          alt,
          loading: index === 0 ? 'eager' : 'lazy',
          fetchPriority: index === 0 ? 'high' : 'low',
          sizes: PRODUCT_IMAGE_SIZES,
        })}
      </div>`;
  }

  const isPattern = p.category === 'pattern';

  // Размер (селектор) и stock
  let selectedSize = null;
  if (Array.isArray(p.sizes) && p.sizes.length > 0) {
    selectedSize =
      p.sizes.find((size) => p.stock && Number(p.stock[size]) > 0) || p.sizes[0];
  }
  let sizeBlock = '';
  if (!isPattern && Array.isArray(p.sizes) && p.sizes.length > 0) {
    sizeBlock = `
      <div class="product-sizes">
        <label for="product-size-select">${escapeHtml(t('order.size'))}</label>
        <select id="product-size-select">
          ${p.sizes.map((s) => `<option${s === selectedSize ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('')}
        </select>
        <div class="size-stock-info" id="size-stock-info" aria-live="polite"></div>
      </div>
    `;
  }

  // Кнопка купить/предзаказ
  let inStockForSize = true;
  if (p.stock && selectedSize) {
    inStockForSize = Number(p.stock[selectedSize]) > 0;
  }
  let actionButton = '';
  if (isPattern) {
    if (priceNum === 0 && p.fileUrl) {
      actionButton = `<button type="button" id="download-btn" class="buy-button">${t('product.download').toUpperCase()}</button>`;
    } else if (priceNum === 0 && !p.fileUrl) {
      actionButton = `<div class="product-warning">${escapeHtml(t('product.noFileUrl') || 'Нет файла для скачивания')}</div>`;
    } else {
      actionButton = `<button type="button" id="buy-button" class="buy-button">${t('product.buy').toUpperCase()}</button>`;
    }
  } else {
    actionButton = inStockForSize
      ? `<button type="button" id="buy-button" class="buy-button">${t('product.buy').toUpperCase()}</button>`
      : `<button type="button" id="buy-button" class="buy-button" data-preorder="1">${t('product.preorder').toUpperCase()}</button>`;
  }

  app.innerHTML = `
  <div class="container product-two-column">
    <div class="product-gallery-main">
      <div class="slider-container">
        <div class="slider-track">
          ${gallery.map(renderGalleryImg).join('')}
        </div>
      </div>
    </div>
 <div class="product-info-block">
      <h1 class="product-title">${escapeHtml(tr.title)}</h1>
      <p class="product-price">${priceNum === 0 ? t('product.free') : escapeHtml(p.price)}</p>
      <div class="product-description"><p>${escapeHtml(tr.description)}</p></div>
      ${!isPattern ? colorBlock : ''}
      ${!isPattern ? sizeBlock : ''}
      <div class="product-buy-tabs-wrap">
  ${actionButton}
  <div class="product-tabs-row">
    <button type="button" class="product-tab-btn" data-tab="materials" aria-haspopup="dialog">${escapeHtml(t('product.materials'))}</button>
    <button type="button" class="product-tab-btn" data-tab="sizeChart" aria-haspopup="dialog">${escapeHtml(t('product.sizeChart'))}</button>
  </div>
</div>
      <button type="button" class="back-button" data-nav-to="/">
        ${escapeHtml(t('product.back'))}
      </button>
    </div>
  </div>`;
  initializeImageLoading(app);
  window.scrollTo(0, 0);

  const productTabs = [
    {
      key: 'materials',
      title: t('product.materials'),
      content: multilineHtml(tr.materials),
    },
    {
      key: 'sizeChart',
      title: t('product.sizeChart'),
      content: multilineHtml(tr.sizeChart),
    },
  ];
  app.querySelectorAll('.product-tab-btn').forEach((btn) => {
    btn.onclick = () => openProductTabModal(productTabs, btn.dataset.tab);
  });

  // Смена размера и отображение наличия/остатка
  const sizeSelect = document.getElementById('product-size-select');
  if (sizeSelect) {
    const sizeStockInfo = document.getElementById('size-stock-info');
    const updateStock = () => {
      const val = sizeSelect.value;
      const stock =
        p.stock && typeof p.stock[val] !== 'undefined' ? Number(p.stock[val]) : null;
      let msg = '';
      const buyBtn = document.getElementById('buy-button');
      if (stock === null || stock > 0) {
        msg = stock === null ? '' : t('product.inStock', { count: stock });
        if (buyBtn) {
          buyBtn.disabled = false;
          buyBtn.textContent = t('product.buy');
          buyBtn.removeAttribute('data-preorder');
        }
      } else {
        msg = t('product.outOfStockForSize');
        if (buyBtn) {
          buyBtn.disabled = false; // предзаказ всегда доступен
          buyBtn.textContent = t('product.preorder');
          buyBtn.setAttribute('data-preorder', '1');
        }
      }
      if (sizeStockInfo) sizeStockInfo.textContent = msg;
    };
    sizeSelect.onchange = updateStock;
    updateStock();
  }

  // Кнопка купить
  const buyBtn = document.getElementById('buy-button');
  if (buyBtn) {
    const warmRecaptcha = () => loadRecaptcha().catch(() => {});
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(warmRecaptcha, { timeout: 2500 });
    }
    buyBtn.addEventListener('pointerenter', warmRecaptcha, { once: true });
    buyBtn.addEventListener('pointerdown', warmRecaptcha, { once: true });
    buyBtn.addEventListener('click', () => {
      const size = !isPattern && sizeSelect ? sizeSelect.value : undefined;
      navigate(`/order/${encodeURIComponent(p.id)}`, {
        size,
        color: getColorTitle(p.color) || undefined,
        preorder: buyBtn.dataset.preorder === '1',
      });
    });
  }

  // Кнопка скачать
  const downloadBtn = document.getElementById('download-btn');
  if (downloadBtn && p.fileUrl) {
    let lastClick = 0;
    const wait = 10000;
    downloadBtn.addEventListener('click', function (e) {
      e.preventDefault();
      const now = Date.now();
      if (now - lastClick < wait || downloadBtn.classList.contains('loading')) return;
      lastClick = now;
      downloadBtn.classList.add('loading');
      downloadBtn.disabled = true;
      window.open(p.fileUrl, '_blank', 'noopener');
      setTimeout(() => {
        downloadBtn.classList.remove('loading');
        downloadBtn.disabled = false;
      }, wait);
    });
  }
}

// ——— Order form ———

export async function renderOrderForm(
  id,
  preSize = null,
  preColor = null,
  isPreorder = false,
) {
  const seq = startRender();
  const captchaReady = loadRecaptcha();
  captchaReady.catch(() => {});
  const app = getApp();
  app.className = 'order-page';
  const lang = getCurrentLang();

  const cancelLoading = showLoadingLater(app, seq);
  let p;
  try {
    p = await fetchProduct(id);
  } catch (error) {
    cancelLoading();
    console.error(error);
    return renderLoadError(app, seq, () =>
      renderOrderForm(id, preSize, preColor, isPreorder),
    );
  }
  cancelLoading();
  if (isStale(seq)) return;
  finishRender(app);
  if (!p) {
    history.replaceState({}, '', '/');
    return renderProductList(null);
  }

  const orderTitle = isPreorder ? t('order.preorderTitle') : t('order.title');
  setPageMeta({
    title: orderTitle,
    path: `/order/${encodeURIComponent(p.id)}`,
    noindex: true,
  });

  const hasPreSize = preSize && preSize !== 'undefined';
  // PayPal is used only for paid patterns; clothing keeps the usual payment.
  const paysByPayPal = p.category === 'pattern' && getPriceNumber(p) > 0;
  const payUrl = paysByPayPal ? payPalMeUrl(getPriceNumber(p)) : '';
  const needsSizeSelect =
    !hasPreSize &&
    p.category !== 'pattern' &&
    Array.isArray(p.sizes) &&
    p.sizes.length > 0;

  app.innerHTML = `
  <div class="container container-narrow">
    <h1 class="order-title-label">${escapeHtml(orderTitle)}</h1>
    <form id="order-form" class="order-form" novalidate>
      ${
        hasPreSize
          ? `<div class="form-field" style="margin-bottom:10px;">
          <div class="checkout-params-row">
            <span class="checkout-product-title">${escapeHtml(p.translations?.[lang]?.title)}</span>
            <span class="checkout-size-badge">${escapeHtml(preSize)}</span>
          </div>
       </div>`
          : ''
      }
      ${
        needsSizeSelect
          ? `<div class="form-field">
          <label for="size-select">${escapeHtml(t('order.size'))}</label>
          <select id="size-select" name="size" aria-describedby="error-size">
            ${p.sizes.map((s) => `<option>${escapeHtml(s)}</option>`).join('')}
          </select>
          <div class="field-error" id="error-size"></div>
       </div>`
          : ''
      }
      <div class="form-field"><label for="name-input">${escapeHtml(t('order.name'))}</label><input id="name-input" name="name" autocomplete="name" required maxlength="100" aria-describedby="error-name"/><div class="field-error" id="error-name"></div></div>
      <div class="form-field"><label for="email-input">${escapeHtml(t('order.email'))}</label><input id="email-input" name="email" type="email" autocomplete="email" required maxlength="254" aria-describedby="error-email"/><div class="field-error" id="error-email"></div></div>
      <div class="form-field"><label for="comment-input">${escapeHtml(t('order.comment'))}</label><textarea id="comment-input" name="comment" maxlength="500" required aria-describedby="error-comment"></textarea><div class="field-error" id="error-comment"></div></div>
      <div class="form-field"><div id="recaptcha-container" class="recaptcha-loading" aria-busy="true"><span class="recaptcha-spinner" aria-hidden="true"></span></div><div class="field-error" id="error-captcha"></div></div>
      ${
        paysByPayPal
          ? `<div class="payment-note">
          <p class="payment-note-title">${escapeHtml(t('order.paymentTitle'))}</p>
          <p>${escapeHtml(t('order.paymentNote'))}</p>
          <p>${escapeHtml(t('order.paymentSorry'))}</p>
       </div>`
          : ''
      }
      <div id="order-error" class="order-error" role="alert"></div>
      <button type="submit" class="buy-button">
  ${(isPreorder ? t('order.confirmPreorder') : t('order.confirm')).toUpperCase()}
</button>
    </form>
    <button type="button" class="back-button" data-nav-to="${productPath(p.id)}">${escapeHtml(t('product.back'))}</button>
  </div>
  `;

  let captchaWidgetId = null;
  let captchaFailed = false;
  const captchaContainer = document.getElementById('recaptcha-container');
  captchaReady
    .then((grecaptcha) => {
      if (!captchaContainer.isConnected) return;
      captchaContainer.replaceChildren();
      captchaContainer.classList.remove('recaptcha-loading');
      captchaContainer.setAttribute('aria-busy', 'false');
      captchaWidgetId = grecaptcha.render(captchaContainer, {
        sitekey: '6LebqB8rAAAAAGu7irZmYxKl6Up_4CmFHT2Uhotk',
        hl: lang,
      });
    })
    .catch(() => {
      if (!captchaContainer.isConnected) return;
      captchaFailed = true;
      captchaContainer.replaceChildren();
      captchaContainer.classList.remove('recaptcha-loading');
      captchaContainer.setAttribute('aria-busy', 'false');
      document.getElementById('error-captcha').textContent = t('order.captchaLoadError');
    });

  const form = document.getElementById('order-form');
  const showFieldError = (field, key, input) => {
    document.getElementById(`error-${field}`).textContent = t(key);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // 1) Сброс всех ошибок
    form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
    form
      .querySelectorAll('[aria-invalid]')
      .forEach((el) => el.removeAttribute('aria-invalid'));
    document.getElementById('order-error').textContent = '';

    // 2) Чтение полей
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const comment = form.elements.comment.value.trim();

    // 3) Валидация полей
    if (!name) return showFieldError('name', 'order.nameError', form.elements.name);
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return showFieldError('email', 'order.emailError', form.elements.email);
    }
    if (!comment)
      return showFieldError('comment', 'order.commentError', form.elements.comment);
    if (form.elements.size && !form.elements.size.value) {
      return showFieldError('size', 'order.sizeError', form.elements.size);
    }

    // 4) Капча
    const token =
      captchaWidgetId === null ? '' : window.grecaptcha.getResponse(captchaWidgetId);
    if (!token) {
      document.getElementById('error-captcha').textContent = t(
        captchaFailed
          ? 'order.captchaLoadError'
          : captchaWidgetId === null
            ? 'order.captchaLoading'
            : 'order.captchaError',
      );
      captchaContainer.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.classList.add('loading');
    btn.disabled = true;

    const payload = {
      name,
      email,
      comment,
      productId: p.id,
      'g-recaptcha-response': token,
    };
    if (hasPreSize) payload.size = preSize;
    else if (form.elements.size && form.elements.size.value) {
      payload.size = form.elements.size.value;
    }
    if (preColor) {
      payload.color = typeof preColor === 'string' ? preColor : getColorTitle(preColor);
    }
    if (isPreorder) payload.preorder = true;

    try {
      const res = await submitOrder(payload);
      history.replaceState({}, '', location.pathname);
      setPageMeta({
        title: t('order.thanksTitle'),
        path: location.pathname,
        noindex: true,
      });
      app.innerHTML = `
      <div class="container container-narrow">
        <h1 class="order-title-label">${escapeHtml(t('order.thanksTitle'))}</h1>
        <p>${escapeHtml(t('order.thanksBody').replace('{id}', res.id))}</p>
        ${
          payUrl
            ? `<p>${escapeHtml(t('order.thanksPayment').replace('{id}', res.id))}</p>
        <p>${escapeHtml(t('order.paymentSorry'))}</p>
        <a class="buy-button paypal-button" href="${escapeHtml(payUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('order.payNow').replace('{price}', p.price))}</a>`
            : ''
        }
        <button type="button" class="${payUrl ? 'back-button' : 'buy-button'}" data-nav-to="/">
          ${escapeHtml(t('order.backToProducts'))}
        </button>
      </div>
    `;
      window.scrollTo(0, 0);
    } catch (err) {
      window.grecaptcha?.reset(captchaWidgetId);
      const msg = err.message;
      if (msg === 'Invalid name') {
        showFieldError('name', 'order.nameError', form.elements.name);
      } else if (msg === 'Invalid email') {
        showFieldError('email', 'order.emailError', form.elements.email);
      } else if (msg === 'Invalid comment') {
        showFieldError('comment', 'order.commentError', form.elements.comment);
      } else if (msg === 'Invalid size' && form.elements.size) {
        showFieldError('size', 'order.sizeError', form.elements.size);
      } else if (
        msg === 'Missing CAPTCHA token' ||
        msg === 'CAPTCHA verification failed'
      ) {
        document.getElementById('error-captcha').textContent = t('order.captchaError');
      } else {
        document.getElementById('order-error').textContent = t('order.submitError');
      }
    } finally {
      if (btn.isConnected) {
        btn.classList.remove('loading');
        btn.disabled = false;
      }
    }
  });
  window.scrollTo(0, 0);
}

// ——— Static pages ———

export function renderAbout() {
  startRender();
  const app = getApp();
  finishRender(app);
  setPageMeta({ title: t('menu.about'), description: t('about.text'), path: '/about' });
  app.innerHTML = `
    <div class="container">
      <h1>${escapeHtml(t('menu.about'))}</h1>
      <p>${t('about.text')}</p>
      <div class="about-socials" style="margin-top:24px; display:flex; gap:18px; align-items:center;">
        <a href="https://www.ravelry.com/designers/alxemilla" target="_blank" rel="noopener">
          ${pictureHTML(ASSETS.ravelry, 'Ravelry', '', 32, 32)}
        </a>
        <a href="https://www.instagram.com/alxemilla/" target="_blank" rel="noopener">
          ${pictureHTML(ASSETS.instagram, 'Instagram', '', 32, 32)}
        </a>
        <a href="mailto:alxemilla@gmail.com">
          ${pictureHTML(ASSETS.gmail, 'Email', '', 32, 32)}
        </a>
        <a href="https://www.etsy.com/people/wkanlq89y8coffwc" target="_blank" rel="noopener">
          ${pictureHTML(ASSETS.etsy, 'Etsy', '', 32, 32)}
        </a>
      </div>
    </div>`;
}

export function renderDelivery() {
  startRender();
  const app = getApp();
  finishRender(app);
  setPageMeta({
    title: t('menu.delivery'),
    description: t('delivery.text'),
    path: '/delivery',
  });
  app.innerHTML = `
    <div class="container">
      <h1>${escapeHtml(t('menu.delivery'))}</h1>
      <p>${t('delivery.text').split('\n\n').join('</p><p>')}</p>
    </div>`;
}
