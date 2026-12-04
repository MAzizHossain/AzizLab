# AzizLab

This repository keeps the five original website pages at the project root:

- `index.html` — main lab website
- `experiments.html` — in-silico bio-simulation
- `inventory.html` — lab inventory
- `research.html` — research showcase
- `README.md` — project notes

The page code is now separated into assets:

- `css/` — one stylesheet per page
- `js/` — page-specific JavaScript files

## GitHub Pages

Keep the folder structure unchanged. If the repository is published with GitHub Pages from its root, `index.html` remains the homepage. The other pages remain available at `/experiments.html`, `/inventory.html`, and `/research.html`.

## Editing

- Change the appearance of a page in its matching file under `css/`.
- Change page behavior in its matching file or files under `js/`.
- Keep the asset paths relative to the HTML files.
- The original page names are unchanged.

The inventory page's embedded JSON snapshot remains in `inventory.html`; its executable JavaScript is externalized separately.
