// 101 Cool Stuff Online - single-page app. Real URLs via the History API.
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONS = { ai: 'AI_Icon', 'helpful-tools': 'Helpful_Tools_Icon', lifestyle: 'Lifestyle_Icon', entertainment: 'Entertainment_Icon', products: 'Products_Icon', discovery: 'Discovery_Icon' };
const icon = (m, cls = '') => ICONS[m.slug] ? `<img ${cls ? 'class="' + cls + '" ' : ''}src="/assets/icons/${ICONS[m.slug]}.webp" alt="" width="400" height="300">` : '';
const SITE = '101 Cool Stuff Online';
const IMG = (file, size = 'md') => /^https?:/.test(file) ? file : `/assets/img/${size}/${file}`;
// Screens with more pixels get the full-size picture, so nothing looks soft.
const SET = (f, wide) => /^https?:/.test(f) ? '' : `srcset="${IMG(f)} 1200w, ${IMG(f, 'lg')} 2400w" sizes="(max-width:760px) 380px, ${wide}px"`;
const FOC = f => `object-position:50% ${(cfg.focus || {})[f] ?? 50}%`;
const PAGES = { about: 'About Us', contact: 'Contact Us', 'privacy-policy': 'Privacy Policy', 'terms-of-use': 'Terms of Use', disclaimer: 'Disclaimer' };  // Suggestions has its own view

const [tax, cfg, itemsRaw] = await Promise.all(['taxonomy', 'site', 'items'].map(n => fetch(`/data/${n}.json`).then(r => { if (!r.ok) throw new Error(n); return r.json(); }))).catch(err => {
  $('#main').innerHTML = '<div class="wrap nf"><h1>The page did not load</h1><p>Check your connection, then <a href="" style="text-decoration:underline">try again</a>.</p></div>';
  throw err;
});
// The five text pages load only when they are needed.
const pageHtml = {};
const loadPage = async k => pageHtml[k] ??= await fetch(`/data/pages/${k}.html`).then(r => { if (!r.ok) throw new Error(k); return r.text(); });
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
// The medium picture is already cached from the page before, so it sits behind the large one while that loads.
function banner(file, title, text = '') {
  return `<div class="lead" style="background-image:url(${IMG(file)})"><img src="${IMG(file, 'lg')}" style="${FOC(file)}" alt="" width="2400" height="800" fetchpriority="high">
    <div class="cap"><h1>${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ''}</div></div>`;
}
function catCard(m, c) {
  const n = countIn(m.id, c.id);
  return `<a class="ccard" href="${hrefC(m, c)}" data-link><div class="ph"><img src="${IMG(c.image)}" style="${FOC(c.image)}" alt="" width="1200" height="400" loading="lazy"></div>
    <div class="bd"><strong>${esc(c.name)}</strong>${n ? `<small>${n} ${n === 1 ? 'pick' : 'picks'}</small>` : ''}</div></a>`;
}

/* ---------- views ---------- */

/* ---------- hero: Deryck's design, only the woman changes ---------- */
const HERO_WOMEN = ['n01','n02','n03','n04','n05','n06','n07','n08','n09','n10'];
const HERO_SPOT = {
  wide: { w: 2400, h: 960, x0: 850, x1: 1660, y0: 10, y1: 960 },
  tall: { w: 941, h: 1672, x0: 299, x1: 941, y0: 152, y1: 1169 }
};
const womanSrc = i => `/assets/hero/women/${HERO_WOMEN[i]}.webp`;
function heroWomen(kind) {
  const { w, h, x0, x1, y0, y1 } = HERO_SPOT[kind];
  const pc = (v, t) => (v / t * 100).toFixed(3) + '%';
  // Only the first photo loads with the page. startHero fetches each next one just before it is shown.
  return `<div class="hero-women ${kind}" style="left:${pc(x0, w)};top:${pc(y0, h)};width:${pc(x1 - x0, w)};height:${pc(y1 - y0, h)}" aria-hidden="true">` +
    HERO_WOMEN.map((_, i) => `<img ${i ? '' : `class="on" src="${womanSrc(0)}" fetchpriority="high"`} alt="">`).join('') + '<i class="seam"></i></div>';
}
// How long each woman stays up. Phones change half as often as wide screens (client request).
const phone = matchMedia('(max-width:760px)');
const heroHold = () => phone.matches ? 10400 : 5200;
let heroRun = 0, heroSeen = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function startHero() {
  const run = ++heroRun;
  heroSeen?.disconnect();
  const box = $('.hero-box', main);
  if (!box) return;  // with system animations off the photos still change, just without the moving effect
  let onScreen = true;
  heroSeen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
  heroSeen.observe(box);
  const lists = [...box.querySelectorAll('.hero-women')];
  for (let i = 0; ;) {
    const next = (i + 1) % HERO_WOMEN.length;
    const pic = new Image(); pic.src = womanSrc(next);
    const [ok] = await Promise.all([pic.decode().then(() => true, () => false), wait(heroHold())]);
    while (run === heroRun && (document.hidden || !onScreen)) await wait(400);
    if (run !== heroRun) return;
    if (!ok) { await wait(heroHold()); if (run !== heroRun) return; continue; }  // offline: keep the current photo, try again
    const shown = lists.map(l => l.children[next]);
    shown.forEach(im => { im.src = pic.src; });
    await Promise.all(shown.map(im => im.decode().catch(() => {})));
    if (run !== heroRun) return;
    lists.forEach(l => {
      l.classList.remove('run');
      l.querySelectorAll('img').forEach(im => { im.className = ''; });
      l.children[i].className = 'prev';
      l.children[next].className = 'on';
      void l.offsetWidth;
      l.classList.add('run');
    });
    i = next;
  }
}

function viewHome() {
  const sections = masters.map(m => {
    const mc = cfg.masters[m.slug];
    const feat = mc.feature.image;
    // the three chosen ones first, then the rest, reached by sliding or with the > button
    const all = [...mc.featured.map(id => cById[id]), ...catsOf(m.id).filter(c => !mc.featured.includes(c.id))];
    const tiles = all.map(c => `
      <a class="tile" href="${hrefC(m, c)}" data-link><div class="ph"><img src="${IMG(c.image)}" ${SET(c.image, 780)} style="${FOC(c.image)}" alt="" width="1200" height="400" loading="lazy"></div><span>${esc(c.name)}</span></a>`).join('');
    return `<section class="master" id="${m.slug}" aria-labelledby="h-${m.slug}">
      <div class="m-grid">
        <a class="feature" href="${hrefM(m)}" data-link>
          <div class="m-head${ICONS[m.slug] ? '' : ' no-ic'}">${icon(m)}
            <div class="txt"><h2 id="h-${m.slug}">${esc(m.name)}</h2><p>${esc(mc.intro)}</p></div>
            <span class="btn-ghost">More ${arrow}</span></div>
          <div class="ph"><img src="${IMG(feat)}" ${SET(feat, 420)} style="${FOC(feat)}" alt="" width="1200" height="400" loading="lazy"></div></a>
        <div class="rail"><div class="strip">${tiles}</div>
        ${all.length > 2 ? `<button class="slide prev" type="button" aria-label="Previous ${esc(m.name)} categories" hidden><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><button class="slide next" type="button" aria-label="More ${esc(m.name)} categories"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : ''}</div></div></section>`;
  }).join('');
  return { title: SITE, html: `
    <section class="hero" aria-label="Welcome"><div class="hero-box">
      <h1>Selected by our Staff</h1>
      <div class="art"><img class="wide" src="/assets/hero/hero-wide-v5.webp" width="2400" height="960" alt="Selected by our Staff. These are our favorite apps, websites and products. Enjoy!" fetchpriority="high">
      ${heroWomen('wide')}
      <a class="hero-go" href="#masters-start" data-scroll aria-label="Start exploring"></a></div>
      <img class="collage" src="/assets/hero/hero-tall-v4.webp" width="941" height="1672" alt="Selected by our Staff. These are our favorite apps, websites and products. Enjoy!">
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
    ${banner(feat, m.name, mc.intro)}
    <h2 class="h-sec">All ${esc(m.name)} categories</h2>
    ${total ? `<p class="count">${total} ${total === 1 ? 'pick' : 'picks'} so far in ${esc(m.name)}. More are on the way.</p>` : ''}
    <div class="cgrid">${cats.map(c => catCard(m, c)).join('')}</div></div>` };
}

function viewCategory(m, c) {
  const list = itemsIn(m.id, c.id);
  const sibs = catsOf(m.id);
  return { title: `${c.name} - ${m.name} | ${SITE}`, html: `<div class="wrap page">
    ${crumbs([['Home', '/'], [m.name, hrefM(m)], [c.name]])}
    ${banner(c.image, c.name)}
    <nav aria-label="More in ${esc(m.name)}"><div class="chips">${sibs.map(s => `<a class="chip" href="${hrefC(m, s)}" data-link ${s.id === c.id ? 'aria-current="page"' : ''}><img src="${IMG(s.image)}" style="${FOC(s.image)}" alt="" width="34" height="22">${esc(s.name)}</a>`).join('')}</div></nav>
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
  let html = (pageHtml[slug] || '<h1>' + PAGES[slug] + '</h1><p>This page did not load. Check your connection and refresh.</p>').replace(/href="contact\.html"/g, 'href="/contact" data-link');
  const email = (cfg.contactEmail || '').trim();
  html = html.replace(/\[Insert official contact email address\]/, email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : 'coming soon');
  return { title: `${PAGES[slug]} | ${SITE}`, html: `<div class="wrap page"><div class="prose">${crumbs([['Home', '/'], [PAGES[slug]]])}${html}</div></div>` };
}
function viewSuggest() {
  const open = !!(cfg.contactEmail || '').trim();
  return { title: `Suggestions | ${SITE}`, html: `<div class="wrap page"><div class="prose">${crumbs([['Home', '/'], ['Suggestions']])}
    <h1>Suggestions</h1><p>Know a cool website, app, product or AI tool we should add? Tell us about it.</p>
    <form class="suggest" id="suggest">
      <label>What is it?<select name="kind"><option>Website</option><option>App</option><option>Product</option><option>AI tool</option><option>Something else</option></select></label>
      <label>Name<input name="name" required maxlength="120" autocomplete="off"></label>
      <label>Link<input name="link" type="url" required maxlength="500" placeholder="https://" autocomplete="off"></label>
      <label>Why do you like it?<textarea name="why" rows="4" maxlength="1000"></textarea></label>
      <button class="btn-ghost"${open ? '' : ' disabled'}>Send suggestion ${arrow}</button>
      <p class="hint">${open ? `This opens your email app with the message ready to send. No email app? Write to <a href="mailto:${esc(cfg.contactEmail.trim())}">${esc(cfg.contactEmail.trim())}</a>.` : 'Sending opens soon.'}</p>
    </form></div></div>` };
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'suggest') return;
  e.preventDefault();
  const to = (cfg.contactEmail || '').trim(); if (!to) return;
  const f = new FormData(e.target);
  const body = `Type: ${f.get('kind')}\nName: ${f.get('name')}\nLink: ${f.get('link')}\n\nWhy: ${f.get('why')}`;
  location.href = `mailto:${to}?subject=${encodeURIComponent('Suggestion: ' + f.get('name'))}&body=${encodeURIComponent(body)}`;
});
function viewNotFound() {
  return { title: `Page not found | ${SITE}`, html: `<div class="wrap nf"><h1>We could not find that page</h1><p>It may have moved. <a class="btn-ghost" href="/" data-link style="margin-top:14px">Back to home ${arrow}</a></p></div>` };
}

/* ---------- router ---------- */
function resolve(url) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const seg = p.split('/').filter(Boolean);
  if (p === '/') return viewHome();
  if (seg.length === 1 && PAGES[seg[0]]) return viewPage(seg[0]);
  if (p === '/suggestions') return viewSuggest();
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

const calm = matchMedia('(prefers-reduced-motion:reduce)');
function render(first, y = 0) {
  const url = new URL(location.href);
  const v = resolve(url);
  main.innerHTML = v.html;
  startHero();
  document.title = v.title;
  const seg = url.pathname.split('/').filter(Boolean);
  nav.querySelectorAll('.m-tab').forEach(a => {
    if (seg[0] === 'm' && a.getAttribute('href') === `/m/${seg[1]}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const qEl = $('#q');
  qEl.value = seg[0] === 'search' ? url.searchParams.get('q') || '' : '';
  scrollTo({ top: y, behavior: 'instant' });
  if (!first) {
    live.textContent = v.title.split(' | ')[0];
    const h = $('h1', main) || main; h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true });
  }
}
// Text pages need their file first; everything else is already in memory.
const ready = async () => { const k = location.pathname.replace(/\//g, ''); if (PAGES[k]) await loadPage(k).catch(() => {}); };
// The picture you press grows into the banner of the page it opens.
async function show(y, from) {
  await ready();
  if (!document.startViewTransition || calm.matches) return render(false, y);
  if (from) from.style.viewTransitionName = 'lead';
  let drawn = false;
  const draw = () => {
    if (drawn) return; drawn = true;
    if (from) from.style.viewTransitionName = '';
    render(false, y);
    const lead = from && $('.lead', main);
    if (lead) lead.style.viewTransitionName = 'lead';
  };
  const t = document.startViewTransition(draw);
  // The page must never wait on the animation: if the browser is slow to start it, open the page without it.
  const late = setTimeout(() => { if (!drawn) { t.skipTransition(); draw(); } }, 250);
  t.ready.catch(() => {}); // skipped transitions are fine
  t.finished.catch(() => {}).finally(() => { clearTimeout(late); const l = $('.lead', main); if (l) l.style.viewTransitionName = ''; });
}
function go(href, from) {
  history.replaceState({ y: scrollY }, '');
  history.pushState({ y: 0 }, '', href);
  show(0, from);
}
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a'); if (!a) return;
  if (a.dataset.scroll !== undefined) { e.preventDefault(); const t = $(a.getAttribute('href')); if (t) scrollTo({ top: t.getBoundingClientRect().top + scrollY - $('.site').offsetHeight, behavior: calm.matches ? 'auto' : 'smooth' }); return; }
  if (a.hasAttribute('data-link')) { e.preventDefault(); go(a.getAttribute('href'), a.querySelector('.ph')); }
});
// Search. On phones it is only an icon until tapped: the first tap opens it, the next one searches.
const sForm = $('#search-form'), sInput = $('#q');
const openSearch = () => { sForm.classList.add('open'); sInput.focus(); sInput.select(); };
const closeSearch = () => sForm.classList.remove('open');
$('button', sForm).addEventListener('click', e => {
  if (!sInput.offsetWidth || !sInput.value.trim()) { e.preventDefault(); openSearch(); }
});
sInput.addEventListener('focus', () => sForm.classList.add('open'));
sForm.addEventListener('submit', e => {
  e.preventDefault();
  const q = sInput.value.trim();
  if (!q) return sInput.focus();
  closeSearch(); sInput.blur();
  go('/search?q=' + encodeURIComponent(q));
});
sForm.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSearch(); sInput.blur(); } });
sForm.addEventListener('focusout', e => { if (e.relatedTarget && !sForm.contains(e.relatedTarget)) closeSearch(); });
document.addEventListener('pointerdown', e => { if (!sForm.contains(e.target)) { closeSearch(); sInput.blur(); } });
history.scrollRestoration = 'manual';
/* sideways slide in the home rows */
const syncStrip = s => {
  const g = s.parentElement, prev = $('.prev', g), next = $('.next', g); if (!next) return;
  prev.hidden = s.scrollLeft < 8; next.hidden = s.scrollLeft + s.clientWidth > s.scrollWidth - 8;
};
const syncStrips = () => document.querySelectorAll('.strip').forEach(syncStrip);
addEventListener('resize', syncStrips);
new MutationObserver(syncStrips).observe($('#main'), { childList: true });
document.addEventListener('scroll', e => { if (e.target.classList?.contains('strip')) syncStrip(e.target); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('.slide'); if (!b) return;
  const s = $('.strip', b.parentElement);
  s.scrollBy({ left: (b.classList.contains('next') ? 1 : -1) * (s.clientWidth + 12), behavior: calm.matches ? 'auto' : 'smooth' });
});

/* page skipper: one full screen of rows at a time, then back to the top */
const skip = $('#skip-btn'), hdr = $('.site');
new ResizeObserver(() => document.documentElement.style.setProperty('--hd', hdr.offsetHeight + 'px')).observe(hdr);
const stops = () => {
  const rows = [...document.querySelectorAll('.master')], n = +getComputedStyle(document.documentElement).getPropertyValue('--rows') || 2;
  return rows.filter((_, i) => i % n === 0).map(r => Math.round(r.getBoundingClientRect().top + scrollY - hdr.offsetHeight - 14));
};
const syncSkip = () => {
  const all = stops(); skip.hidden = !all.length; if (!all.length) return;
  const end = scrollY >= all[all.length - 1] - 8;
  skip.classList.toggle('up', end); $('span', skip).textContent = end ? 'Top' : 'Next';
};
let goal = 0, goalUntil = 0;
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, () => { goalUntil = 0; }, { passive: true });
skip.addEventListener('click', () => {
  // while a jump is still moving, the next click counts from where it is heading
  const from = Date.now() < goalUntil ? goal : scrollY;
  const to = stops().find(y => y > from + 24) ?? 0;
  goal = to; goalUntil = Date.now() + 900;
  scrollTo({ top: to, behavior: calm.matches ? 'auto' : 'smooth' });
});
addEventListener('scroll', syncSkip, { passive: true });
addEventListener('resize', syncSkip);
new MutationObserver(syncSkip).observe($('#main'), { childList: true });

/* phone menu */
const mBtn = $('#menu-btn'), menu = $('#menu');
const setMenu = on => { menu.hidden = !on; mBtn.setAttribute('aria-expanded', on); };
mBtn.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('pointerdown', e => { if (!menu.contains(e.target) && !mBtn.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); mBtn.focus(); } });
document.addEventListener('focusin', e => { if (!menu.contains(e.target) && e.target !== mBtn) setMenu(false); });

addEventListener('popstate', e => { setMenu(false); show(e.state?.y || 0); });
addEventListener('pagehide', () => history.replaceState({ y: scrollY }, ''));
await ready();
render(true, history.state?.y || 0);
