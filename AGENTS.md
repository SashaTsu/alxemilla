# Project Guidance

## Preserve the current architecture

Keep the existing structure and architecture unless there is a clear, documented reason to change it:

- A framework-free, vanilla JavaScript SPA lives in `public/`.
- Firebase Hosting serves `public/` and rewrites SPA routes to `index.html`.
- Frontend modules are under `public/js/`; source CSS is `public/style.css`.
- Separate Firebase HTTPS Cloud Functions live in `functions/` and provide the frontend API.
- Firestore stores products and orders.
- Firebase Storage holds product images and static visual assets; admin image uploads currently go directly from the browser to Storage.
- UI and product content support Russian, English, and Serbian (`ru`, `en`, `sr`).
- The `/admin` SPA route uses Firebase Authentication and an admin-claim-protected function for product writes.

Prefer focused changes that fit these boundaries. Do not introduce a frontend framework, additional backend, database, queue, scheduler, or hosting platform without a concrete need.

## Firestore product model

Products are stored as individual documents at `products/{documentId}`. Treat the Firestore document ID as the canonical product ID; the legacy top-level `id` field is optional and is missing from some existing documents. The admin UI sends product changes to the admin-claim-protected `addOrUpdateProduct` HTTPS function, which writes with `set(..., { merge: true })`. Product images are uploaded separately from the admin browser to Storage paths under `products/{productId}/` before their metadata is saved in Firestore.

The observed product shape is:

```text
category: string
price: string                         # display value, e.g. "70€" or "0"
group: string                         # groups color variants; empty when unused
fileUrl: string                       # download URL for downloadable patterns
color: { name: string, rgb: string }
sizes: string[]
stock: { [size: string]: integer }
image: Image
hoverImage: Image
images: Image[]
translations: {
  ru: { title, description, materials, sizeChart },
  en: { title, description, materials, sizeChart },
  sr: { title, description, materials, sizeChart }
}
id?: string                           # legacy/redundant; do not depend on it
```

`Image` currently has two compatible forms. Newer/admin-managed data uses `{ jpegUrl, width, height }`; legacy records may additionally contain `avifUrl` and `webpUrl`. Preserve both forms when reading data and do not remove legacy fields without an explicit migration plan.

Clothing products normally have `category: "clothing"`, size strings, integer stock entries, color data, and an optional non-empty `group` shared by color variants. Pattern products use `category: "pattern"`, generally have empty color/group/stock values, and may use `fileUrl`; existing patterns currently encode no size as `sizes: [""]` rather than `[]`, so readers should tolerate both.

At the time of inspection, the collection contained seven documents: `Mohair_vest_01`, `Mohair_vest_01_black`, `Mohair_vest_01_grey`, `biker_shorts`, `cardigan_01`, `cardigan_pattern`, and `mohair_pattern`. Five are clothing and two are patterns. Existing data is not fully normalized: image metadata varies between legacy and JPEG-only forms, some documents lack the redundant `id`, stock can contain keys not present in `sizes`, and color names use mixed casing. Preserve compatibility when editing code; propose normalization or migration separately before changing stored data.

## Cost constraints

Keep the site as close to free-to-run as practical.

- Prefer Firebase free-tier-compatible solutions and existing project services.
- Avoid paid third-party services, paid APIs, and infrastructure with recurring costs.
- Minimize Firestore reads/writes, Cloud Function invocations and runtime, Storage operations and egress, and Hosting bandwidth.
- Avoid scheduled jobs, polling, background processing, server-side image conversion, and unnecessary backend work.
- Prefer static/client-side work when it is secure, maintainable, and does not create excessive downloads or database usage.
- Do not add dependencies or services merely for convenience when a small local implementation is sufficient.

Before changing architecture, explain why the change is necessary and whether it may increase Firebase, GCP, hosting, API, third-party, or other recurring costs. When several approaches are viable, favor the simplest low-cost option. Otherwise, use the implementation approach best suited to the task.

## Build and deployment

- Root scripts format and minify the frontend. `npm run build` runs Prettier and generates `public/style.min.css`, `public/js/main.min.js`, and `public/js/views.min.js`.
- Keep generated minified assets synchronized with their source files when frontend source changes.
- Husky/lint-staged enforce formatting and regenerate minified assets around Git operations.
- GitHub Actions deploy from `main` using separate workflows: `.github/workflows/deploy-hosting.yml` for Firebase Hosting and `.github/workflows/deploy-functions.yml` for Cloud Functions.
- Production releases must go through a committed and pushed GitHub version so the applicable GitHub Actions workflows perform the deployment. Do not run `firebase deploy` directly from a workstation unless the user explicitly authorizes an emergency exception.
- After pushing a release, verify that every triggered GitHub Actions deployment completes successfully. Treat Firestore/Storage migrations as separate production operations that require explicit approval; a code deployment does not authorize them.
- Preserve the split deployment model unless a change is justified. Check whether changes to Firebase rules, indexes, secrets, or configuration require deployment work not currently covered by those workflows.

## Change discipline

- Inspect the relevant frontend, function, Firebase configuration, rules, localization, and admin flows before editing.
- Preserve all three locales when changing user-visible text or product translation fields.
- Treat authentication, admin claims, Firestore/Storage rules, order validation, reCAPTCHA, secrets, user data, HTML rendering, uploads, and download URLs as security-sensitive.
- Do not rely on CORS or client-side checks as authorization.
- Keep changes scoped; do not fix unrelated issues unless requested.
