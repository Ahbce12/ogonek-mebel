'use strict';
const $ = (s, r = document) => r.querySelector(s);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('ogonek.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ogonek.' + k, JSON.stringify(v)); } catch { /* приватный режим */ } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = new Map(CATALOG.map(p => [p.id, p]));

let lang = store.get('lang', 'uk') === 'ru' ? 'ru' : 'uk';
const L = () => (lang === 'uk' ? 0 : 1);
const t = (k, n) => TEXT[k][L()].replace('{n}', () => n ?? '');
const tt = (g, k) => TEXT[g][k][L()];
const plural = n => {
  const f = TEXT.goods[L()], a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? f[0] : a > 1 && a < 5 && (b < 12 || b > 14) ? f[1] : f[2]}`;
};
const num = n => n.toLocaleString(lang === 'uk' ? 'uk-UA' : 'ru-RU');
const money = n => `${num(n)} ₴`;
const priceOf = (p, v) => v?.price ?? p.price;
const sizeOf = (p, v) => v?.size ?? p.size;
const price = (p, v) => (priceOf(p, v) == null ? t('ask') : money(priceOf(p, v)));
const lowest = p => Math.min(...(p.variants || []).map(v => v.price ?? Infinity), p.price ?? Infinity);
const cardPrice = p => (p.price == null ? t('ask') : lowest(p) < Math.max(p.price, ...(p.variants || []).map(v => v.price ?? 0)) ? t('from', money(lowest(p))) : money(p.price));

/* Корзина: { "id|цвет": количество } */
function line(key) {
  const [id, v] = key.split('|'), p = byId.get(id);
  if (!p) return null;
  const variant = v && p.variants?.find(x => x.id === v);
  return { p, img: variant?.img || p.img, price: priceOf(p, variant), color: variant ? variant[lang] : p.color?.[lang] || '' };
}
let cart = {};
for (const [k, q] of Object.entries(store.get('cart', {}))) if (line(k) && q > 0) cart[k] = Math.min(99, Math.floor(q));
const keyOf = (p, v) => (p.variants ? `${p.id}|${v || p.variants[0].id}` : p.id);
const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
function setQty(key, q) {
  if (q > 0) cart[key] = Math.min(99, q); else delete cart[key];
  store.set('cart', cart); drawCount();
}
function drawCount() { const n = count(), e = $('#count'); e.textContent = n; e.hidden = !n; }

let toastTimer;
function toast(s) {
  const e = $('#toast'); e.textContent = s; e.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), 2600);
}

/* Общие части */
const pic = (name, alt, cls = '', eager = false) => `<img src="img/${name}.webp" alt="${esc(alt)}" class="${cls}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
const dims = p => (p.size ? `${num(p.size.w)} × ${num(p.size.h)} × ${num(p.size.d)} ${t('cm')}` : '');
const card = p => `<li class="card">
  <a class="card-link" href="#/p/${p.id}">
    <span class="ph">${pic(p.img, '', p.cut ? 'whole' : '')}</span>
    <span class="maker">${BRANDS[p.brand]}</span>
    <span class="name">${p.name[lang]}</span>
    <span class="dims">${dims(p)}</span>
  </a>
  <div class="buy"><b class="${p.price == null ? 'ask' : ''}">${cardPrice(p)}</b>
  <button class="btn small" data-add="${p.id}" aria-label="${t('add')}: ${p.name[lang]}">${t('add')}</button></div>
</li>`;
const crumbs = list => `<nav class="crumbs" aria-label="${t('path')}"><a href="#/">${t('home')}</a>${list.map(([n, h]) => `<i aria-hidden="true">/</i>${h ? `<a href="${h}">${n}</a>` : `<span aria-current="page">${n}</span>`}`).join('')}</nav>`;
const val = v => (v ? esc(v) : `<mark>${t('todo')}</mark>`);
const TYPES = Object.keys(TEXT.T);

function shell() {
  document.documentElement.lang = lang;
  $('#skip').textContent = t('skip');
  $('#top').innerHTML = `
  <div class="bar"><div class="wrap">
    <a class="logo" href="#/">Огонёк</a>
    <form class="search" role="search" id="search"><input type="search" name="q" aria-label="${t('search')}" placeholder="${t('search')}"><button class="btn small">${t('find')}</button></form>
    <a class="info-link" href="#/info">${t('info')}</a>
    <div class="langs" role="group" aria-label="Мова / Язык"><button data-lang="uk" aria-pressed="${lang === 'uk'}">UA</button><button data-lang="ru" aria-pressed="${lang === 'ru'}">RU</button></div>
    <a class="cart-link" href="#/cart" aria-label="${t('cart')}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.5l2.3 11h10l2.2-8H6.3"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/></svg><span>${t('cart')}</span><b id="count" hidden></b></a>
  </div></div>
  <nav class="cats-nav" aria-label="${t('cats')}"><div class="wrap"><a href="#/catalog">${t('all')}</a>${TYPES.map(k => `<a href="#/catalog?type=${k}">${tt('T', k)}</a>`).join('')}</div></nav>`;
  $('#foot').innerHTML = `<div class="wrap foot-grid">
    <div><a class="logo" href="#/">Огонёк</a><p>${t('priceNote')}</p></div>
    <div><h2>${t('catalog')}</h2>${TYPES.map(k => `<a href="#/catalog?type=${k}">${tt('T', k)}</a>`).join('')}</div>
    <div><h2>${t('makers')}</h2>${Object.entries(BRANDS).map(([k, n]) => `<a href="#/catalog?brand=${k}">${n}</a>`).join('')}</div>
    <div><h2><a href="#/info">${t('info')}</a></h2><p>${t('phone')}: ${val(SHOP.phone)}</p><p>${t('address')}: ${val(SHOP.address[lang])}</p><p>${t('hours')}: ${val(SHOP.hours[lang])}</p></div>
  </div>`;
  drawCount();
}

/* Страницы */
function home() {
  const cover = Object.fromEntries(TYPES.map(k => [k, COVERS[k] || CATALOG.find(p => p.type === k)?.img]));
  const cut = new Set(CATALOG.filter(p => p.cut).map(p => p.img));
  const makers = { svit: 'svitText', komp: 'kompText', star: 'starText' };
  const row = (type, title) => `<section class="wrap sec"><div class="sec-head"><h2>${title}</h2><a href="#/catalog?type=${type}">${t('seeAll')}</a></div>
    <ul class="grid">${CATALOG.filter(p => p.type === type).slice(0, 4).map(card).join('')}</ul></section>`;
  return { title: '', html: `
  <section class="wrap"><div class="banner">
    <div class="banner-text"><h1>${t('title')}</h1><p>${t('lead')}</p><a class="btn" href="#/catalog">${t('openCatalog')}</a></div>
    ${pic(COVERS.banner, '', '', true)}
  </div></section>
  <section class="wrap sec"><h2>${t('cats')}</h2><ul class="tiles">${TYPES.map(k => `<li><a href="#/catalog?type=${k}"><span class="ph">${pic(cover[k], '', cut.has(cover[k]) ? 'whole' : '')}</span><b>${tt('T', k)}</b><small>${plural(CATALOG.filter(p => p.type === k).length)}</small></a></li>`).join('')}</ul></section>
  ${row('set', t('sets'))}${row('chest', t('chests'))}${row('wardrobe', t('wards'))}
  <section class="wrap sec"><h2>${t('makers')}</h2><ul class="makers">${Object.entries(makers).map(([k, x]) => `<li><h3>${BRANDS[k]}</h3><p>${t(x)}</p><a href="#/catalog?brand=${k}">${plural(CATALOG.filter(p => p.brand === k).length)}</a></li>`).join('')}</ul></section>
  <section class="wrap sec"><h2>${t('how')}</h2><ol class="how"><li>${t('how_1')}</li><li>${t('how_2')}</li><li>${t('how_3')}</li></ol></section>` };
}

const SORT = { def: 'sDef', cheap: 'sCheap', dear: 'sDear' };
const plain = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[’ʼ`]/g, "'");
const hay = new Map(), ALIAS = { svit: 'свит меблив мебели svit mebliv', komp: 'компанит kompanit', star: 'мебель стар меблі mebel star' };
const haystack = p => hay.get(p) ?? hay.set(p, plain([p.name.uk, p.name.ru, p.color?.uk, p.color?.ru, BRANDS[p.brand], ALIAS[p.brand], ...TEXT.T[p.type], ...TEXT.R[p.room], ...(p.variants || []).flatMap(v => [v.uk, v.ru])].join(' '))).get(p);
function select(q) {
  const f = {};
  for (const k of ['type', 'brand', 'room', 'tone']) f[k] = (q.get(k) || '').split(',').filter(Boolean);
  const maxP = +q.get('maxp') || 0, maxW = +q.get('maxw') || 0, words = plain(q.get('q') || '').split(/\s+/).filter(Boolean);
  const r = CATALOG.filter(p =>
    (!f.type.length || f.type.includes(p.type)) && (!f.brand.length || f.brand.includes(p.brand)) && (!f.room.length || f.room.includes(p.room)) &&
    (!f.tone.length || (p.tones || []).some(x => f.tone.includes(x))) && (!maxP || lowest(p) <= maxP) && (!maxW || (p.size && p.size.w <= maxW)) &&
    words.every(w => haystack(p).includes(w)));
  const dir = { cheap: 1, dear: -1 }[q.get('sort')];
  /* товары без цены всегда в конце */
  if (dir) r.sort((a, b) => (a.price == null) - (b.price == null) || dir * (lowest(a) - lowest(b)));
  return { r, f };
}
const PAGE = 24;
function catalog(q) {
  const { r, f } = select(q), n = Math.max(PAGE, Math.min(+q.get('n') || PAGE, r.length)), rest = r.length - n, one = f.type.length === 1 && TEXT.T[f.type[0]] ? tt('T', f.type[0]) : null, find = q.get('q');
  const group = (k, g, names) => `<fieldset><legend>${t(k)}</legend>${Object.keys(names).map(v => `<label><input type="checkbox" name="${k}" value="${v}" ${f[k].includes(v) ? 'checked' : ''}><span>${g ? tt(g, v) : names[v]}</span></label>`).join('')}</fieldset>`;
  return { title: find ? t('found', find) : one || t('all'), html: `<div class="wrap page">${crumbs(one ? [[t('catalog'), '#/catalog'], [one]] : [[t('catalog')]])}
  <h1>${find ? t('found', esc(find)) : one || t('all')}</h1>
  <div class="shop"><details class="filters" ${innerWidth > 900 || filtersOpen ? 'open' : ''}><summary>${t('filters')}</summary><form id="filters">
    ${group('type', 'T', TEXT.T)}${group('brand', null, BRANDS)}
    <fieldset class="nums"><label>${t('maxP')}<input type="number" name="maxp" min="0" step="500" inputmode="numeric" value="${esc(q.get('maxp') || '')}"></label>
    <label>${t('maxW')}<input type="number" name="maxw" min="0" step="10" inputmode="numeric" value="${esc(q.get('maxw') || '')}"></label></fieldset>
    ${group('room', 'R', TEXT.R)}${group('tone', 'C', TEXT.C)}
    <a class="btn ghost" href="#/catalog">${t('reset')}</a></form></details>
  <div><div class="tools"><span role="status">${plural(r.length)}</span><label>${t('sort')} <select id="sort" name="sort">${Object.entries(SORT).map(([k, x]) => `<option value="${k}" ${q.get('sort') === k ? 'selected' : ''}>${t(x)}</option>`).join('')}</select></label></div>
  ${r.length ? `<ul class="grid three">${r.slice(0, n).map(card).join('')}</ul>${rest > 0 ? `<div class="more"><p class="muted">${t('shown', `${n} / ${r.length}`)}</p><button class="btn ghost" id="more">${t('showMore', Math.min(PAGE, rest))}</button></div>` : ''}` : `<div class="empty"><h2>${t('empty')}</h2><p>${t('emptyText')}</p><a class="btn" href="#/catalog">${t('reset')}</a></div>`}
  </div></div></div>` };
}

function product(id, q) {
  const p = byId.get(id);
  if (!p) return missing();
  const v = p.variants?.find(x => x.id === q.get('color')) || p.variants?.[0], key = keyOf(p, v?.id), size = sizeOf(p, v);
  /* фото: сначала выбранный цвет, потом остальные снимки модели */
  const shots = [...new Set([v?.img, ...p.photos].filter(Boolean))], at = Math.min(Math.max(0, (+q.get('photo') || 1) - 1), shots.length - 1), img = shots[at];
  const spec = [[t('brand'), BRANDS[p.brand]], ...(v || p.color?.[lang] ? [[t(v?.kind === 's' ? 'variant' : 'color'), v ? v[lang] : p.color[lang]]] : [])];
  if (size) spec.push([t('w'), `${num(size.w)} ${t('cm')}`], [t('h'), `${num(size.h)} ${t('cm')}`], [t(p.type === 'bed' ? 'len' : 'd'), `${num(size.d)} ${t('cm')}`]);
  if (p.weight) spec.push([t('weight'), `${num(p.weight)} ${t('kg')}`]);
  /* похожие: та же категория, начиная с соседей этого товара */
  const near = CATALOG.filter(x => x.type === p.type), i = near.indexOf(p), same = [...near.slice(i + 1), ...near.slice(0, i)].slice(0, 4);
  return { title: p.name[lang], html: `<div class="wrap page">${crumbs([[t('catalog'), '#/catalog'], [tt('T', p.type), `#/catalog?type=${p.type}`], [p.name[lang]]])}
  <div class="product"><div class="gallery"><a class="big" href="img/${img}.webp" target="_blank" rel="noopener" aria-label="${t('enlarge')}">${pic(img, p.name[lang], '', true)}</a>
    ${shots.length > 1 ? `<div class="thumbs" role="group" aria-label="${t('photos')}">${shots.map((s, j) => `<button data-photo="${j + 1}" aria-label="${t('photoN', j + 1)}" aria-pressed="${j === at}">${pic(s, '')}</button>`).join('')}</div>` : ''}
    ${p.yt ? `<a class="btn ghost" href="https://www.youtube.com/watch?v=${p.yt}" target="_blank" rel="noopener">${t('video')}</a>` : ''}</div>
  <div class="about"><a class="maker" href="#/catalog?brand=${p.brand}">${BRANDS[p.brand]}</a><h1>${p.name[lang]}</h1>
    <p class="price ${p.price == null ? 'ask' : ''}">${price(p, v)}</p>
    ${p.variants ? `<fieldset class="colors"><legend>${t(p.variants.some(x => x.kind === 's') ? 'variant' : 'color')}</legend><div>${p.variants.map(x => `<label><input type="radio" name="variant" value="${x.id}" ${x === v ? 'checked' : ''}><span>${x[lang]}</span></label>`).join('')}</div></fieldset>` : ''}
    <button class="btn wide" data-add="${p.id}" data-variant="${v?.id || ''}">${t('add')}</button>
    ${cart[key] ? `<a class="btn ghost wide" href="#/cart">${t('inCart')}: ${cart[key]}</a>` : ''}
    ${p.note?.[lang] ? `<h2>${t('inside')}</h2><p>${p.note[lang]}</p>` : ''}
    <h2>${t('specs')}</h2><dl>${spec.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    <p class="muted">${t('priceNote')}</p></div></div>
  <section class="sec"><h2>${t('similar')}</h2><ul class="grid">${same.map(card).join('')}</ul></section></div>` };
}

function totals() {
  let sum = 0, ask = 0;
  for (const [k, q] of Object.entries(cart)) { const { price: c } = line(k); if (c == null) ask += q; else sum += c * q; }
  return !sum ? t('ask') : money(sum) + (ask ? ' ' + t('plusAsk', ask) : '');
}
let draft = {};
const link = k => { const [id, v] = k.split('|'); return `#/p/${id}${v ? `?color=${v}` : ''}`; };
function cartPage() {
  const keys = Object.keys(cart);
  if (!keys.length) return { title: t('cart'), html: `<div class="wrap page">${crumbs([[t('cart')]])}<div class="empty"><h1>${t('cartEmpty')}</h1><p>${t('cartEmptyText')}</p><a class="btn" href="#/catalog">${t('openCatalog')}</a></div></div>` };
  const field = (n, label, type, ac) => `<p class="field"><label for="f-${n}">${label}</label><input id="f-${n}" name="${n}" type="${type}" autocomplete="${ac}" value="${esc(draft[n] || '')}" aria-describedby="e-${n}"><span class="err" id="e-${n}"></span></p>`;
  return { title: t('cart'), html: `<div class="wrap page">${crumbs([[t('cart')]])}<h1>${t('cart')}</h1><div class="cart">
  <ul class="lines">${keys.map(k => { const { p, img, color, price: c } = line(k), q = cart[k], n = p.name[lang]; return `<li>
    <a class="ph" href="${link(k)}" tabindex="-1" aria-hidden="true">${pic(img, '', p.cut ? 'whole' : '')}</a>
    <div class="what"><a href="${link(k)}">${n}</a><small>${[BRANDS[p.brand], color].filter(Boolean).join(', ')}</small><button class="link" data-remove="${k}" aria-label="${t('remove')}: ${n}">${t('remove')}</button></div>
    <div class="qty" role="group" aria-label="${t('qty')}"><button data-step="-1" data-key="${k}" aria-label="${t('less', n)}">−</button><output>${q}</output><button data-step="1" data-key="${k}" aria-label="${t('more', n)}">+</button></div>
    <b class="sum">${c == null ? t('ask') : money(c * q)}</b></li>`; }).join('')}</ul>
  <form class="checkout" id="order" novalidate><h2>${t('order')}</h2>
    ${field('name', t('fName'), 'text', 'name')}${field('phone', t('fPhone'), 'tel', 'tel')}${field('city', t('fCity'), 'text', 'address-level2')}
    <p class="field"><label for="f-how">${t('fHow')}</label><select id="f-how" name="how">${['how1', 'how2', 'how3'].map(k => `<option value="${k}" ${draft.how === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select></p>
    <p class="field"><label for="f-note">${t('fNote')}</label><textarea id="f-note" name="note" rows="3">${esc(draft.note || '')}</textarea></p>
    <p class="total"><span>${t('total')}</span><b>${totals()}</b></p><p class="muted">${t('noDelivery')}</p>
    <button class="btn wide">${t('submit')}</button></form></div></div>` };
}
function orderText() {
  return [t('orderHead'), '', ...Object.entries(cart).map(([k, q]) => { const { p, color, price: c } = line(k); return `${q} × ${p.name[lang]} (${[BRANDS[p.brand], color].filter(Boolean).join(', ')}): ${c == null ? t('ask') : money(c * q)}`; }), '',
    `${t('total')}: ${totals()}`, '', `${t('fName')}: ${draft.name}`, `${t('fPhone')}: ${draft.phone}`, `${t('fCity')}: ${draft.city}`, `${t('fHow')}: ${t(draft.how)}`, ...(draft.note ? [draft.note] : [])].join('\n');
}
let ordered = false;
function donePage() {
  if (!count() || !ordered) { history.replaceState(null, '', '#/cart'); return cartPage(); }
  const x = orderText(), e = encodeURIComponent(x), ways = [
    SHOP.telegram && [t('sendTg'), `https://t.me/${encodeURIComponent(SHOP.telegram)}?text=${e}`],
    SHOP.viber && [t('sendVb'), `viber://chat?number=%2B${encodeURIComponent(SHOP.viber)}&draft=${e}`],
    SHOP.email && [t('sendEm'), `mailto:${encodeURIComponent(SHOP.email)}?subject=${encodeURIComponent(t('orderHead'))}&body=${e}`]].filter(Boolean);
  const title = t(ways.length ? 'done' : 'doneDemo');
  return { title, html: `<div class="wrap page narrow"><h1>${title}</h1><p>${t(ways.length ? 'doneText' : 'doneDemoText')}</p><pre id="text" tabindex="0">${esc(x)}</pre>
  <div class="ways">${ways.map(([n, h]) => `<a class="btn" href="${esc(h)}" target="_blank" rel="noopener">${n}</a>`).join('')}<button class="btn ${ways.length ? 'ghost' : ''}" id="copy">${t('copy')}</button><a class="btn ghost" href="#/cart">${t('backCart')}</a></div></div>` };
}
const infoPage = () => ({ title: t('info'), html: `<div class="wrap page narrow">${crumbs([[t('info')]])}<h1>${t('info')}</h1><dl>${[['phone', SHOP.phone], ['email', SHOP.email], ['address', SHOP.address[lang]], ['hours', SHOP.hours[lang]], ['delivery', SHOP.delivery[lang]], ['payment', SHOP.payment[lang]], ['returns', SHOP.returns[lang]]].map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${val(v)}</dd></div>`).join('')}</dl></div>` });
const missing = () => ({ title: t('notFound'), html: `<div class="wrap page"><div class="empty"><h1>${t('notFound')}</h1><p>${t('notFoundText')}</p><a class="btn" href="#/catalog">${t('openCatalog')}</a></div></div>` });

/* Переходы между страницами */
let filtersOpen = false, lastPath = null;
const where = () => { const [path, qs] = (location.hash.slice(1) || '/').split('?'); return { path, q: new URLSearchParams(qs || '') }; };
function render() {
  const { path, q } = where(), [, a, b] = path.split('/');
  const act = document.activeElement, keep = path === lastPath && act?.name ? [act.name, act.value] : null;
  const page = !a ? home() : a === 'catalog' ? catalog(q) : a === 'p' ? product(b, q) : a === 'cart' ? cartPage() : a === 'done' ? donePage() : a === 'info' ? infoPage() : missing();
  $('#main').innerHTML = page.html;
  document.title = page.title ? `${page.title}. Огонёк` : t('siteTitle');
  $('#search input').value = a === 'catalog' ? q.get('q') || '' : '';
  const here = q.get('type') ? `#/catalog?type=${q.get('type')}` : q.get('q') ? '' : '#/catalog';
  document.querySelectorAll('.cats-nav a').forEach(x => { if (a === 'catalog' && x.getAttribute('href') === here) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  if (path !== lastPath) { scrollTo(0, 0); if (lastPath !== null) $('#main').focus({ preventScroll: true }); }
  else if (keep) [...document.getElementsByName(keep[0])].find(x => !['checkbox', 'radio'].includes(x.type) || x.value === keep[1])?.focus({ preventScroll: true });
  lastPath = path;
}
function filterHash() {
  const d = new FormData($('#filters')), find = where().q.get('q'), q = new URLSearchParams();
  for (const k of ['type', 'brand', 'room', 'tone']) { const v = d.getAll(k); if (v.length) q.set(k, v.join(',')); }
  for (const k of ['maxp', 'maxw']) if (+d.get(k) > 0) q.set(k, d.get(k));
  if ($('#sort').value !== 'def') q.set('sort', $('#sort').value);
  if (find) q.set('q', find);
  const s = q.toString().replace(/%2C/g, ',');
  history.replaceState(null, '', '#/catalog' + (s ? '?' + s : '')); render();
}

addEventListener('hashchange', render);
document.addEventListener('toggle', e => { if (e.target.matches?.('.filters')) filtersOpen = e.target.open; }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('button, a'); if (!b) return;
  if (b.id === 'skip') { e.preventDefault(); $('#main').focus(); }
  else if (b.dataset.lang) { lang = b.dataset.lang; store.set('lang', lang); shell(); render(); $(`[data-lang=${lang}]`).focus(); }
  else if (b.dataset.add) {
    const p = byId.get(b.dataset.add), k = keyOf(p, b.dataset.variant), main = b.closest('.about');
    setQty(k, (cart[k] || 0) + 1); toast(t('added', p.name[lang]));
    if (main) { render(); $('.about [data-add]').focus({ preventScroll: true }); }
  } else if (b.dataset.remove) { setQty(b.dataset.remove, 0); render(); $('#main').focus({ preventScroll: true }); }
  else if (b.dataset.step) {
    const { key, step } = b.dataset; setQty(key, cart[key] + +step); render();
    ($(`[data-key="${CSS.escape(key)}"][data-step="${step}"]`) || $('#main')).focus({ preventScroll: true });
  } else if (b.dataset.photo) {
    const { path, q } = where(); q.set('photo', b.dataset.photo); history.replaceState(null, '', `#${path}?${q}`); render();
    $(`[data-photo="${b.dataset.photo}"]`).focus({ preventScroll: true });
  } else if (b.id === 'more') {
    const { path, q } = where(), n = $('.grid.three').children.length; q.set('n', n + PAGE); history.replaceState(null, '', `#${path}?${q}`.replace(/%2C/g, ',')); render();
    $('.grid.three').children[n].querySelector('a').focus({ preventScroll: true });
  } else if (b.id === 'copy') {
    (navigator.clipboard?.writeText($('#text').textContent) ?? Promise.reject()).then(() => toast(t('copied')), () => toast(t('copyFail')));
  }
});
document.addEventListener('change', e => {
  if (e.target.closest('#filters') || e.target.id === 'sort') filterHash();
  else if (e.target.name === 'variant') { history.replaceState(null, '', `#${where().path}?color=${e.target.value}`); render(); }
});
document.addEventListener('input', e => { if (e.target.closest('#order')) draft[e.target.name] = e.target.value; });
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'search') { const q = new FormData(e.target).get('q').trim(); location.hash = q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog'; }
  if (e.target.id !== 'order') return;
  draft = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]));
  const bad = { name: !draft.name && 'eName', phone: draft.phone.replace(/\D/g, '').length < 10 && 'ePhone', city: !draft.city && 'eCity' };
  for (const [k, x] of Object.entries(bad)) { $(`#e-${k}`).textContent = x ? t(x) : ''; $(`#f-${k}`).setAttribute('aria-invalid', !!x); }
  const first = Object.keys(bad).find(k => bad[k]);
  if (first) $(`#f-${first}`).focus(); else { ordered = true; location.hash = '/done'; }
});

shell(); render();
