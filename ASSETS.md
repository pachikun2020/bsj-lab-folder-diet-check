# Assets and licensing scope

| Item | Files | License / status |
|---|---|---|
| Source code | `*.mjs`, `sw.js`, `index.html`, `style.css`, `manifest.webmanifest`, `wrangler.jsonc`, `worker/`, `tools/`, `tests/` | MIT (see `LICENSE`) |
| Documentation | `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `ASSETS.md` | MIT |
| Names | "BSJ LAB", "MERYDS", "FDC", "Folder Diet Check" | Not licensed under the MIT License. Forks must use their own display name. |
| Icons and share image | `icon.svg`, `public-assets/` | Official branding of the hosted app. **Not covered by the MIT license.** Replace them in forks. |

## Third-party material

None. The app uses only standard browser APIs. The repository contains no dependencies, vendored code, fonts, analytics or external requests. The UI font stack is the user's system fonts. The images were rendered locally by `tools/make-images.mjs` and `tools/ogp.mjs`.

`tools/accept.mjs` is a development check that expects a locally installed Google Chrome and `playwright-core`; neither is included here.

## Provenance

The code was written for BSJ LAB by MERYDS LLC. No code was copied from other open-source projects.
