// Writes public/sitemap.xml from the public catalog API. Run by the hosting
// deploy workflow right before `firebase deploy --only hosting`, so the
// sitemap matches the catalog at release time (no extra function or job).
// If the API cannot be reached, the static pages are still listed.
const fs = require('fs');
const path = require('path');

const SITE = 'https://alxemilla.com';
const API = process.env.SITEMAP_API || `${SITE}/getProducts`;
const PAGES = ['/', '/about', '/delivery'];
const CATEGORIES = ['clothing', 'bags', 'pattern'];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function main() {
  let products = [];
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    products = await res.json();
  } catch (error) {
    console.warn(`Sitemap: catalog not reachable (${error.message}); static pages only.`);
  }

  // A category is listed only when it has products (an empty page is thin content).
  const categories = products.length
    ? CATEGORIES.filter((c) => products.some((p) => p && p.category === c))
    : CATEGORIES;
  const urls = [
    ...PAGES,
    ...categories.map((c) => `/${c}`),
    ...products
      .map((p) => p && p.id)
      .filter((id) => typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id))
      .map((id) => `/product/${id}`),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${escapeXml(SITE + u)}</loc></url>`).join('\n')}
</urlset>
`;
  const out = path.join(__dirname, '..', 'public', 'sitemap.xml');
  fs.writeFileSync(out, xml);
  console.log(`Sitemap: ${urls.length} URLs written to public/sitemap.xml`);
}

main();
