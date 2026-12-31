// 101 Cool Stuff Online - single-page app. Real URLs via the History API.
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONS = { ai: 'AI_Icon', 'helpful-tools': 'Helpful_Tools_Icon', lifestyle: 'Lifestyle_Icon', entertainment: 'Entertainment_Icon', products: 'Products_Icon', discovery: 'Discovery_Icon' };
const icon = (m, cls = '') => ICONS[m.slug] ? `<img ${cls ? 'class="' + cls + '" ' : ''}src="/assets/icons/${ICONS[m.slug]}.webp" alt="" width="400" height="300">` : '';
const SITE = '101 Cool Stuff Online';
const IMG = (file, size = 'md') => /^https?:/.test(file) ? file : `/assets/img/${size}/${file}`;
const FOC = f => `object-position:50% ${(cfg.focus || {})[f] ?? 50}%`;
const PAGES = { about: 'About Us', contact: 'Contact Us', 'privacy-policy': 'Privacy Policy', 'terms-of-use': 'Terms of Use', disclaimer: 'Disclaimer' };

const [tax, cfg, itemsRaw] = await Promise.all(['taxonomy', 'site', 'items'].map(n => fetch(`/data/${n}.json`).then(r => r.json())));
const pageHtml = Object.fromEntries(await Promise.all(Object.keys(PAGES).map(async k => [k, await fetch(`/data/pages/${k}.html`).then(r => r.text())])));
const masters = tax.masters;
const mBySlug = Object.fromEntries(masters.map(m => [m.slug, m]));
const mById = Object.fromEntries(masters.map(m => [m.id, m]));
const cById = Object.fromEntries(tax.categories.map(c => [c.id, c]));
const cBySlug = Object.fromEntries(tax.categories.map(c => [c.slug, c]));
const activated = new Set(cfg.activatedMappings);
const activeMaps = tax.mappings.filter(x => x.active || activated.has(`${x.master}:${x.category}`));
const items = itemsRaw.filter(i => i.active);
// A master lists its own (primary) categories first, in workbook order, then any extra categories switched on for it.
const catsOf = mid => activeMaps.filter(x => x.master === mid)
  .sort((a, b) => (b.primary - a.primary) || a.category.localeCompare(b.category))
  .map(x => cById[x.category]);
const validPair = (mid, cid) => activeMaps.some(x => x.master === mid && x.category === cid);
const itemsIn = (mid, cid) => items.filter(i => i.placements.some(([m, c]) => m === mid && c === cid));
const countIn = (mid, cid) => itemsIn(mid, cid).length;
const hrefM = m => `/m/${m.slug}`;
const hrefC = (m, c) => `/m/${m.slug}/${c.slug}`;
const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

/* ---------- shared pieces ---------- */
function crumbs(trail) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${trail.map((t, i) =>
    i === trail.length - 1 ? `<li><span aria-current="page">${esc(t[0])}</span></li>` : `<li><a href="${t[1]}" data-link>${esc(t[0])}</a></li>`).join('')}</ol></nav>`;
}
function itemCard(i, ctx) {
  const [pm, pc] = ctx || i.placements[0];
  const cat = cById[pc], mas = mById[pm];
  if (i.type === 'amazon') return `<article class="icard amz">
    <div class="meta"><span class="badge">Amazon item</span><span class="host">${esc(i.brand)}</span></div>
    <div class="bd"><h3>${esc(i.name)}</h3><p>${esc(i.description)}</p>
    <span class="model">Model: <b>${esc(i.model)}</b></span>
    ${ctx ? '' : `<span class="path">${esc(mas.name)} &rsaquo; ${esc(cat.name)}</span>`}
    <p class="buy">Item can be purchased on <a href="https://www.amazon.com" target="_blank" rel="noopener noreferrer">www.amazon.com<span class="sr"> (opens in a new tab)</span></a></p></div></article>`;
  const label = i.type === 'product' ? 'View Product' : i.type === 'video' ? 'Watch Video' : 'Visit Website';
  return `<article class="icard">
    <div class="meta"><span class="badge">${i.type === 'product' ? 'Product' : i.type === 'video' ? 'Video' : 'Website'}</span><span class="host">${esc(i.type === 'video' ? 'YouTube video' : new URL(i.url).hostname.replace(/^www\./, ''))}</span></div>
    <div class="bd"><h3>${esc(i.name)}</h3><p>${esc(i.description)}</p>
    ${ctx ? '' : `<span class="path">${esc(mas.name)} &rsaquo; ${esc(cat.name)}</span>`}
    <a class="btn" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${label} ${arrow}<span class="sr"> ${esc(i.name)} (opens in a new tab)</span></a></div></article>`;
}
function catCard(m, c) {
  const n = countIn(m.id, c.id);
  return `<a class="ccard" href="${hrefC(m, c)}" data-link><div class="ph"><img src="${IMG(c.image)}" style="${FOC(c.image)}" alt="" width="800" height="450" loading="lazy"></div>
    <div class="bd"><strong>${esc(c.name)}</strong>${n ? `<small>${n} ${n === 1 ? 'pick' : 'picks'}</small>` : ''}</div></a>`;
}

/* ---------- views ---------- */

/* ---------- hero: Deryck's design, only the woman changes ---------- */
const HERO_WOMEN = ['w01','w02','w03','w04','w05','w06','w07','w08','w09','w10'];
const HERO_SPOT = {
  wide: { w: 2000, h: 588, pts: [[777,0],[724,215],[822,250],[878,542],[884,588],[1100,588],[1105,575],[1232,296],[1290,268],[1352,0]] },
  tall: { w: 941, h: 1672, pts: [[430,285],[925,150],[941,145],[941,1095],[520,1168],[490,1160]] }
};
function heroWomen(kind) {
  const { w, h, pts } = HERO_SPOT[kind];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const clip = pts.map(([x, y]) => (x / w * 100).toFixed(2) + '% ' + (y / h * 100).toFixed(2) + '%').join(',');
  const box = 'left:' + (x0 / w * 100).toFixed(2) + '%;top:' + (y0 / h * 100).toFixed(2) + '%;width:' + ((x1 - x0) / w * 100).toFixed(2) + '%;height:' + ((y1 - y0) / h * 100).toFixed(2) + '%';
  return '<div class="hero-women ' + kind + '" style="clip-path:polygon(' + clip + ')" aria-hidden="true">' +
    HERO_WOMEN.map((n, i) => '<img class="' + (i ? '' : 'on') + '" style="' + box + '" src="/assets/hero/women/' + n + '.webp" alt=""' + '>').join('') + '</div>';
}
let heroTimer = 0;
function startHero() {
  clearInterval(heroTimer);
  const lists = [...main.querySelectorAll('.hero-women')];
  if (!lists.length || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let i = 0;
  heroTimer = setInterval(() => {
    i = (i + 1) % HERO_WOMEN.length;
    lists.forEach(l => [...l.children].forEach((im, k) => im.classList.toggle('on', k === i)));
  }, 5500);
}

function viewHome() {
  const sections = masters.map(m => {
    const mc = cfg.masters[m.slug];
    const feat = mc.feature.image;
    const tiles = mc.featured.map(id => cById[id]).filter(c => validPair(m.id, c.id) || true).map(c => `
      <a class="tile" href="${hrefC(m, c)}" data-link><div class="ph"><img src="${IMG(c.image)}" style="${FOC(c.image)}" alt="" width="800" height="450" loading="lazy"></div><span>${esc(c.name)}</span></a>`).join('');
    return `<section class="master" id="${m.slug}" aria-labelledby="h-${m.slug}">
      <div class="m-head${ICONS[m.slug] ? '' : ' no-ic'}">${icon(m)}
        <div class="txt"><h2 id="h-${m.slug}">${esc(m.name)}</h2><p>${esc(mc.intro)}</p></div>
        <a class="btn-ghost" href="${hrefM(m)}" data-link>Explore More ${arrow}<span class="sr"> in ${esc(m.name)}</span></a></div>
      <div class="m-grid">
        <a class="feature" href="${hrefM(m)}" data-link aria-label="${esc(mc.feature.headline)} - open ${esc(m.name)}"><img src="${IMG(feat)}" style="${FOC(feat)}" alt="" width="800" height="450" loading="lazy"><b>${esc(mc.feature.headline)}</b></a>
        ${tiles}</div></section>`;
  }).join('');
  return { title: SITE, h1: null, html: `
    <section class="hero" aria-label="Welcome"><div class="hero-box">
      <h1>Picked by People</h1>
      <img class="wide" src="/assets/hero/hero-wide-v2.webp" width="2000" height="588" alt="Selected by our Staff. These are our favorite apps, products and websites." fetchpriority="high">
      ${heroWomen('wide')}
      <a class="hero-go" href="#masters-start" data-scroll aria-label="Start exploring"></a>
      <img class="collage" src="/assets/hero/hero-tall-v2.webp" width="941" height="1672" alt="">
      ${heroWomen('tall')}
      <a class="hero-go-tall" href="#masters-start" data-scroll aria-label="Start exploring"></a>
    </div></section>
    <div class="wrap home-masters" id="masters-start">${sections}</div>` };
}

function viewMaster(m) {
  const mc = cfg.masters[m.slug], feat = mc.feature.image, cats = catsOf(m.id);
  const total = items.filter(i => i.placements.some(([x]) => x === m.id)).length;
  return { title: `${m.name} | ${SITE}`, html: `<div class="wrap page">
    ${crumbs([['Home', '/'], [m.name]])}
    <div class="p-head">${icon(m, 'ic')}<div><h1>${esc(m.name)}</h1><p>${esc(mc.intro)}</p></div></div>
    <div class="lead"><img src="${IMG(feat, 'lg')}" style="${FOC(feat)}" alt="" width="1920" height="1080"><b>${esc(mc.feature.headline)}</b></div>
    <h2 class="h-sec">All ${esc(m.name)} categories</h2>
    ${total ? `<p class="count">${total} ${total === 1 ? 'pick' : 'picks'} so far in ${esc(m.name)}. More are on the way.</p>` : ''}
    <div class="cgrid">${cats.map(c => catCard(m, c)).join('')}</div></div>` };
}

function viewCategory(m, c) {
  const list = itemsIn(m.id, c.id);
  const sibs = catsOf(m.id);
  return { title: `${c.name} - ${m.name} | ${SITE}`, html: `<div class="wrap page">
    ${crumbs([['Home', '/'], [m.name, hrefM(m)], [c.name]])}
    <div class="lead"><img src="${IMG(c.image, 'lg')}" style="${FOC(c.image)}" alt="" width="1920" height="1080"><b>${esc(c.name)}</b></div>
    <h1 class="sr">${esc(c.name)}</h1>
    <nav aria-label="More in ${esc(m.name)}"><div class="chips">${sibs.map(s => `<a class="chip" href="${hrefC(m, s)}" data-link ${s.id === c.id ? 'aria-current="page"' : ''}><img src="${IMG(s.image)}" style="${FOC(s.image)}" alt="" width="34" height="20">${esc(s.name)}</a>`).join('')}</div></nav>
    ${list.length ? `<p class="count">${list.length} ${list.length === 1 ? 'pick' : 'picks'}</p><div class="igrid">${list.map(i => itemCard(i, [m.id, c.id])).join('')}</div>`
      : `<div class="empty"><strong>Nothing here yet</strong>We are still collecting the best of ${esc(c.name)}. Try another category above.</div>`}
  </div>` };
}

function searchResults(q) {
  const t = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = s => t.every(w => s.toLowerCase().includes(w));
  const its = items.filter(i => hit([i.name, i.description, i.type, ...i.placements.flatMap(([m, c]) => [mById[m].name, cById[c].name])].join(' ')));
  const cats = [], seen = new Set();
  for (const mp of activeMaps) { const c = cById[mp.category]; if (!seen.has(c.id) && hit(c.name)) { seen.add(c.id); cats.push([mById[c.primaryMaster], c]); } }
  const ms = masters.filter(m => hit(m.name));
  return { its, cats, ms };
}
function viewSearch(q) {
  if (!q.trim()) return { title: `Search | ${SITE}`, html: `<div class="wrap page">${crumbs([['Home', '/'], ['Search']])}<h1 class="h-sec">Search</h1><div class="empty"><strong>What are you curious about?</strong>Type a website, a tool or a topic in the box at the top.</div></div>` };
  const { its, cats, ms } = searchResults(q);
  const n = its.length + cats.length + ms.length;
  return { title: `"${q}" - Search | ${SITE}`, html: `<div class="wrap page">${crumbs([['Home', '/'], ['Search']])}
    <h1 class="h-sec">Results for &ldquo;${esc(q)}&rdquo;</h1>
    ${n ? '' : `<div class="empty"><strong>No matches</strong>Try a shorter word, like &ldquo;music&rdquo; or &ldquo;travel&rdquo;.</div>`}
    ${ms.length ? `<div class="s-block"><h2 class="h-sec">Sections</h2><div class="chips">${ms.map(m => `<a class="chip" href="${hrefM(m)}" data-link>${esc(m.name)}</a>`).join('')}</div></div>` : ''}
    ${cats.length ? `<div class="s-block"><h2 class="h-sec">Categories</h2><div class="cgrid">${cats.map(([m, c]) => catCard(m, c)).join('')}</div></div>` : ''}
    ${its.length ? `<div class="s-block"><h2 class="h-sec">Websites and products</h2><p class="count">${its.length} ${its.length === 1 ? 'result' : 'results'}</p><div class="igrid">${its.map(i => itemCard(i)).join('')}</div></div>` : ''}
  </div>` };
}
function viewPage(slug) {
  let html = pageHtml[slug].replace(/href="contact\.html"/g, 'href="/contact" data-link');
  const email = (cfg.contactEmail || '').trim();
  html = html.replace(/\[Insert official contact email address\]/, email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : 'coming soon');
  return { title: `${PAGES[slug]} | ${SITE}`, html: `<div class="wrap page"><div class="prose">${crumbs([['Home', '/'], [PAGES[slug]]])}${html}</div></div>` };
}
function viewNotFound() {
  return { title: `Page not found | ${SITE}`, html: `<div class="wrap nf"><h1>We could not find that page</h1><p>It may have moved. <a class="btn-ghost" href="/" data-link style="margin-top:14px">Back to home ${arrow}</a></p></div>` };
}

/* ---------- router ---------- */
function resolve(url) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const seg = p.split('/').filter(Boolean);
  if (p === '/') return viewHome();
  if (seg.length === 1 && PAGES[seg[0]]) return viewPage(seg[0]);
  if (seg[0] === 'search') return viewSearch(url.searchParams.get('q') || '');
  if (seg[0] === 'm' && seg[1] && mBySlug[seg[1]]) {
    const m = mBySlug[seg[1]];
    if (seg.length === 2) return viewMaster(m);
    const c = cBySlug[seg[2]];
    if (seg.length === 3 && c && validPair(m.id, c.id)) return viewCategory(m, c);
  }
  return viewNotFound();
}
const main = $('#main'), live = $('#live'), nav = $('#masters');
nav.innerHTML = masters.map(m => `<a class="m-tab" href="${hrefM(m)}" data-link>${icon(m) || '<i class="m-gap"></i>'}<span>${esc(m.name)}</span></a>`).join('');

function render(first) {
  const url = new URL(location.href);
  const v = resolve(url);
  main.innerHTML = v.html;
  startHero();
  document.title = v.title;
  const seg = url.pathname.split('/').filter(Boolean);
  nav.querySelectorAll('.m-tab').forEach(a => a.toggleAttribute('aria-current', seg[0] === 'm' && a.getAttribute('href') === `/m/${seg[1]}`) || a.removeAttribute('aria-current'));
  nav.querySelectorAll('.m-tab[aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
  const qEl = $('#q'); if (qEl && seg[0] !== 'search') qEl.value = '';
  if (seg[0] === 'search' && qEl) qEl.value = url.searchParams.get('q') || '';
  if (!first) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    live.textContent = v.title.split(' | ')[0];
    const h = $('h1', main) || main; h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true });
  }
}
function go(href) { history.pushState({}, '', href); render(false); }
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a'); if (!a) return;
  if (a.dataset.scroll !== undefined) { e.preventDefault(); const t = $(a.getAttribute('href')); if (t) { t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } return; }
  if (a.hasAttribute('data-link')) { e.preventDefault(); go(a.getAttribute('href')); }
});
$('#search-form').addEventListener('submit', e => { e.preventDefault(); go('/search?q=' + encodeURIComponent($('#q').value.trim())); });
addEventListener('popstate', () => render(false));
render(true);
