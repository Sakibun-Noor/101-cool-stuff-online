// Reads the owner's workbook (unzipped to a folder) and writes data/taxonomy.json.
// Usage: node tools/build-taxonomy.mjs <unzipped-xlsx-folder>
import fs from 'node:fs';
const dir = process.argv[2];
const dec = s => s.replace(/&amp;/g, '&');
function rows(n) {
  const x = fs.readFileSync(`${dir}/xl/worksheets/sheet${n}.xml`, 'utf8');
  return [...x.matchAll(/<x:row[^>]*>([\s\S]*?)<\/x:row>/g)].map(r =>
    [...r[1].matchAll(/<x:c [^>]*?>([\s\S]*?)<\/x:c>/g)].map(c => {
      const v = c[1].match(/<x:v>([\s\S]*?)<\/x:v>/); return v ? dec(v[1]) : '';
    })).slice(1);
}
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const files = fs.readdirSync(new URL('../assets/cats/', import.meta.url)).filter(f => f.endsWith('.webp')).sort();
const masters = rows(3).map(([id, name]) => ({ id, name, slug: slug(name) }));
const mById = Object.fromEntries(masters.map(m => [m.name, m]));
const categories = rows(1).map(([id, primary, name], i) => ({
  id, name, slug: slug(name), primaryMaster: mById[primary].id, image: 'assets/cats/' + files[i]
}));
const mappings = rows(2).map(([cid, , master, type]) => ({
  master: mById[master].id, category: cid, primary: type === 'Primary',
  // Suggested extra placements stay off until the owner approves them (handoff section 9).
  active: type === 'Primary'
}));
fs.writeFileSync(new URL('../data/taxonomy.json', import.meta.url), JSON.stringify({ masters, categories, mappings }, null, 1));
console.log(masters.length, 'masters', categories.length, 'categories', mappings.length, 'mappings');
