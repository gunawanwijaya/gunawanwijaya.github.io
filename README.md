# gunawan.wijaya.cc

Personal site and project pages hosted via GitHub Pages at [gunawan.wijaya.cc](https://gunawan.wijaya.cc/).

## Architecture

- **Build-Time SSR (`lmnop/lmn/ssr`):** Static HTML for `/`, `/apic/`, and `/shape/` is rendered at build time in Node (`scripts/build.mjs`) with zero framework JS shipped to the browser.
- **Self-Hosted SIL OFL 1.1 Fonts:** `Newsreader` (serif), `Inter v4.1` (sans), and `Cascadia Code v2407.24` (mono) are fetched and cached at build time into `dist/fonts/` alongside their `OFL-*.txt` notices under a strict `font-src 'self'` CSP.
- **Hydrated `apic` Inspector (`/apic/inspector/`):** `scripts/fetch-assets.mjs` resolves the latest `gunawanwijaya/apic` GitHub Release (or an explicit `APIC_TAG`), verifies SHA-256 digests against `checksums.txt`, and stages `index.html` + `apic.wasm`.
- **Retired `/shape/`:** Redirected at the Cloudflare edge (`301` -> `/apic/inspector/`), with a minimal static fallback (`shape/index.html`) and a self-destructing `shape/sw.js` to unregister legacy PWA caches.

## Local Development

```bash
npm install
npm run build
npm run serve
```

## Deployment

Pushes to `main` and manual `workflow_dispatch` runs (with optional `apic_tag` override) build, verify, and deploy `dist/` via [`.github/workflows/pages.yml`](./.github/workflows/pages.yml).
