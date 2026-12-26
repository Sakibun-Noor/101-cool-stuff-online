// Builds taxonomy.json / items.json / site.json from the owner's 12.17.26 FFF spreadsheet (tools/fff-rows.json).
import fs from 'node:fs';
const src = JSON.parse(fs.readFileSync('tools/fff-rows.json', 'utf8'));
const old = JSON.parse(fs.readFileSync('data/items.json', 'utf8'));
const oldSite = JSON.parse(fs.readFileSync('data/site.json', 'utf8'));
const nu = u => (u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const MASTERS = [
  ['Artificial Intelligence', 'AI', 'ai', 'Powerful tools to create images, music and video with AI.', 'm1_ai.webp', 'Create with AI'],
  ['Helpful Tools', 'Helpful Tools', 'helpful-tools', 'Handy apps that make your computer and your day easier.', '06_useful_tools.webp', 'Tools That Help'],
  ['Lifestyle', 'Lifestyle', 'lifestyle', 'Ideas and tools for a healthier, happier and easier life.', 'm2_lifestyle.webp', 'Live a Better Life'],
  ['Entertainment', 'Entertainment', 'entertainment', 'Fun, games and amazing things to watch, play and enjoy.', 'm3_entertainment.webp', 'A World of Entertainment'],
  ['Products', 'Products', 'products', 'The coolest gadgets, gear and everyday products.', 'm4_products.webp', 'Discover Cool Products'],
  ['Discovery', 'Discovery', 'discovery', 'Explore the world, nature, learning and beyond.', 'm5_discovery.webp', 'Explore the World'],
];
const SUBIMG = { 'Image Creation': '02_art_design', 'Music Creation': '03_music_audio', 'Video Creation': '04_photos_videos', 'AI Help': '01_ai_assistants', 'Computer Performance': '06_useful_tools', 'Ancestry Research': '15_history_culture', 'Communication': '07_communication', 'Legal Advice': '13_business_money', 'Medical Advice': '08_health_fitness', 'People Search': '14_people_relationships', 'Practical Help': '11_home_garden', 'Social Media': '20_interactive_experiences', 'Wellness': '10_food_cooking', 'Music & Radio': '03_music_audio', 'Online Games': '16_games_puzzles', 'Video Streaming': '17_movies_television', 'Visual Arts': '02_art_design', 'Car Accessories': '23_cool_inventions', 'Electronic Gadgets': '22_gadgets_electronics', 'Home Essentials': '25_household_products', 'Online Shopping': '24_personal_products', 'Personal Essentials': '24_personal_products', 'Product Reviews': '05_apps_software', 'Natural World': '27_nature_wildlife', 'Online Learning': '12_education_learning', 'World Exploration': '26_travel_virtual_tours' };

// ---- rows: fix known problems ----
const HOLD = new Set(['Frying Pan', 'Portable Air Conditioner', 'Electric Razor', 'Language Learning App (Duolingo — proposed)']);
const FIX = {
  'Grallion3': { name: 'Graillon 3' },
  'JubileeTV': { url: 'https://getjubileetv.com' },
  'Power Bank, Jump Starter, Air Compressor': { url: 'https://www.amazon.com/dp/B0H1D3S63R' },
  'Hotels Worldwide': { name: 'Hotels.com' },
  'Godaddy (websites)': { name: 'GoDaddy' },
  'Flow Free (connect the dots)': { name: 'Flow Free' },
  'Avvo (Free legal advice)': { name: 'Avvo' },
  'HelpGuide (Advice)': { name: 'HelpGuide' },
  'PetMD (advice on sick pets)': { name: 'PetMD' },
  'Puffer (watch basic TV for free)': { name: 'Puffer' },
  'Neave (Games)': { name: 'Neave Games' },
  'Leaply (Child Development)': { name: 'Leaply' },
  'Bambu Lab A1 Mini (3D Printer)': { name: 'Bambu Lab A1 Mini 3D Printer' },
  'Harvard University – Free Online Courses': { name: 'Harvard Free Online Courses' },
  'Magic Hour – Talking Photo': { name: 'Magic Hour Talking Photo' },
};
const rows = src.rows.filter(r => r[2] && !HOLD.has(r[2])).map(r => {
  let [cat, sub, name, url] = r; const f = FIX[name] || {};
  return { cat, sub, name: f.name || name, url: f.url || url };
});
const extra = src.additional.map(r => ({ cat: r[0], sub: r[1], name: (FIX[r[2]] || {}).name || r[2], url: r[3] }));

// ---- taxonomy ----
const masters = MASTERS.map((m, i) => ({ id: 'M0' + (i + 1), name: m[1], slug: m[2], full: m[0] }));
const mByFull = Object.fromEntries(masters.map(m => [m.full, m]));
const subs = new Map(); // sub name -> {id,...}
const mappings = [];
const addMap = (mid, sid, primary) => { if (!mappings.some(x => x.master === mid && x.category === sid)) mappings.push({ master: mid, category: sid, primary, active: true }); };
for (const r of rows) {
  const m = mByFull[r.cat];
  if (!subs.has(r.sub)) { const id = 'S' + String(subs.size + 1).padStart(2, '0'); subs.set(r.sub, { id, name: r.sub, slug: slug(r.sub), primaryMaster: m.id, image: SUBIMG[r.sub] + '.webp' }); }
  addMap(m.id, subs.get(r.sub).id, true);
}
for (const e of extra) addMap(mByFull[e.cat].id, subs.get(e.sub).id, false);
const taxonomy = { masters: masters.map(({ id, name, slug }) => ({ id, name, slug })), categories: [...subs.values()], mappings };

// ---- items ----
const DESC = JSON.parse(fs.readFileSync('tools/descriptions.json', 'utf8'));
const items = []; const byKey = new Map(); let n = 0;
const oldBy = new Map(old.map(i => [nu(i.url), i]));
const oldByName = new Map(old.map(i => [i.name.toLowerCase().replace(/[^a-z0-9]/g, ''), i]));
const key = r => r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
const typeOf = r => /amazon\.com/.test(r.url) || /Cosmo Wonder|JubileeTV/.test(r.name) ? 'product' : 'website';
const OLDMATCH = { 'OpenArt': 'I22', 'OiiOii AI Music Video Generator': 'I23' };
for (const r of rows) {
  const o = (OLDMATCH[r.name] && old.find(i => i.id === OLDMATCH[r.name])) || oldBy.get(nu(r.url)) || oldByName.get(key(r));
  const id = o ? o.id : 'I' + String(100 + ++n);
  const it = o ? { ...o, name: r.name, url: r.url, active: true, placements: [] }
    : { id, name: r.name, url: r.url, type: typeOf(r), description: DESC[r.name] || '', placements: [], active: true };
  if (/^Product$|Cosmo|Bambu|HP Smart|Meta Glasses|Tagry|Back Massager|Clark|Power Bank|Jump Starter|JubileeTV/.test(r.name) && !o) it.type = 'product';
  if (o && o.type === 'product') it.type = 'product';
  it.placements.push([mByFull[r.cat].id, subs.get(r.sub).id]);
  items.push(it); byKey.set(key(r), it);
}
for (const e of extra) { const it = byKey.get(key(e)); if (it) it.placements.push([mByFull[e.cat].id, subs.get(e.sub).id]); else console.log('extra without item', e.name); }
const missing = items.filter(i => !i.description); if (missing.length) console.log('NO DESCRIPTION:', missing.map(i => i.name).join('; '));
const keepOld = old.filter(i => !items.some(x => x.id === i.id)).map(i => ({ ...i, active: false, placements: [] }));
fs.writeFileSync('data/items.json', JSON.stringify([...items, ...keepOld], null, 1));
fs.writeFileSync('data/taxonomy.json', JSON.stringify(taxonomy, null, 1));
const site = { ...oldSite, activatedMappings: [], masters: {} };
MASTERS.forEach(m => { site.masters[m[2]] = { intro: m[3], feature: { headline: m[5], image: m[4] }, featured: [] }; });
fs.writeFileSync('data/site.json', JSON.stringify(site, null, 1));
console.log('items active', items.length, 'subs', subs.size, 'maps', mappings.length, 'old dropped', keepOld.map(i => i.name));
