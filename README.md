# Syria atlas — preview build

Static, hash-routed build of the governorate pages, published so the pages can be read and reviewed.

This is **not** the live site. The live site is at mo3taz-talalini.github.io and is untouched by this repository.

## Routes

- `#/` — national map
- `#/gov/<slug>` — one governorate, e.g. `#/gov/latakia`, `#/gov/aleppo`, `#/gov/damascus`

## Files

- `index.html`, `base.css`, `theme-boot.js` — shell
- `app.js` — router and rendering
- `data.js` — the archive records the pages render
- `l10n.js`, `i18n/` — interface strings (Arabic and English)
- `tools/i18n-build.js` — the script that compiles `i18n/store.json` from the string manifest

No build step, no bundling, no minification: the files are served as they are.

## Known gap

Plate images are referenced from `assets/` (for example `assets/latakia_coast-1600.webp`). That folder is not in this repository, so governorate plates do not display here.
