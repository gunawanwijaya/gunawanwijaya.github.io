# gunawan.wijaya.cc

Personal site and projects hosted via GitHub Pages at [gunawan.wijaya.cc](https://gunawan.wijaya.cc/).

## Projects

* **[Personal Site](https://gunawan.wijaya.cc/)** (`/`) — Static personal page with automated `1200×630` Open Graph image generation (`.github/workflows/og-image.yml` via Playwright).
* **[Shape](https://gunawan.wijaya.cc/shape)** (`/shape`) — Zero-dependency declarative layout engine and sandboxed OpenAPI contract workbench. See [`shape/README.md`](./shape/README.md).

## Deployment

Pushes to `main` deploy automatically via [`.github/workflows/pages.yml`](./.github/workflows/pages.yml):

* Caches `shape/dist` and `shape/index.html` by source hash so edits outside `./shape/` skip rebuilding Shape.
* Resolves and caches the latest standalone `esbuild` binary outside the published Pages artifact.
