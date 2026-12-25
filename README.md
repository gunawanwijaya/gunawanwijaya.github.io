# gunawan.wijaya.cc

Personal site and project pages hosted via GitHub Pages at [gunawan.wijaya.cc](https://gunawan.wijaya.cc/).

## Routes

- `/` — Personal profile, leadership highlights, and project index.
- `/apprentice/` — Applied AI & pure-Go ML systems monorepo overview.
- `/apic/` & `/apic/inspector/` — `apic` compiler overview + release-hydrated offline WASM Inspector.
- `/exert/`, `/exert/crm/`, `/exert/rummy/` — `exert` DAG/FSA rule engine overview + release-hydrated WASM showcases sharing `/exert/exert.wasm`.
- `/lmnop/`, `/lmnop/layar/`, `/lmnop/davis/` — Zero-VDOM ESM stack and subpath overviews.
- `/shape/` — Retired legacy workbench (`301` Cloudflare redirect to `/apic/inspector/` + killer `sw.js`).

## Architecture

- **Build-Time SSR (`lmnop/lmn/ssr`):** Static HTML for all routes is compiled in Node (`scripts/build.mjs`) from `src/projects.js` with zero framework JS shipped to the browser.
- **Self-Hosted SIL OFL 1.1 Fonts:** `Newsreader` (serif), `Inter v4.1` (sans), and `Cascadia Code v2407.24` (mono) are fetched and cached at build time into `dist/fonts/` alongside their `OFL-*.txt` notices under a strict `font-src 'self'` CSP.
- **Hydrated `apic` Inspector (`/apic/inspector/`):** `scripts/fetch-assets.mjs` resolves the latest `gunawanwijaya/apic` GitHub Release (or an explicit `APIC_TAG`), verifies SHA-256 digests against `checksums.txt`, and stages `index.html` + `apic.wasm`.
- **Hydrated `exert` Showcases (`/exert/crm/`, `/exert/rummy/`):** `scripts/fetch-assets.mjs` resolves the latest `gunawanwijaya/exert` GitHub Release (or an explicit `EXERT_TAG`), verifies `SHA256SUMS` and `demos.json` digests, and stages shared `exert.wasm` alongside public showcases (excluding local-only `blackjack`).

## Local Development

```bash
npm install
npm run build  # regenerate static/og/*.png via `npm run og` when branding changes
npm run serve
```

## Deployment

Pushes to `main` and manual `workflow_dispatch` runs (with optional `apic_tag` and `exert_tag` overrides) build, verify, and deploy `dist/` via [`.github/workflows/pages.yml`](./.github/workflows/pages.yml).
