# 101 Cool Stuff Online

Static site: `index.html` + `app.js` + `styles.css`, data in `data/`. No build step.

- `data/taxonomy.json` is generated from the owner's workbook: `node tools/build-taxonomy.mjs <unzipped xlsx folder>`
- `data/items.json` holds the listings. Add rows here (or import later); never duplicate an item, add another placement instead.
- `data/site.json` holds featured tiles, intros and which suggested mappings are switched on.
- Run locally: `node tools/dev-server.mjs 8770` then open http://localhost:8770
- Deploy: import the repo in Vercel (framework "Other", no build command, output directory `.`). `vercel.json` handles the clean URLs.
