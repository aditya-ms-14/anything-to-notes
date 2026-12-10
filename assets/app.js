(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const MAC = __MACROS__, CFG = __CFG__;

/* ---------- saved state (stays in this browser) ---------- */
let st = { done: [], theme: null };
try { Object.assign(st, JSON.parse(localStorage.getItem(CFG.key) || '{}')); } catch (e) {}
const done = new Set(st.done);
const save = () => { st.done = [...done]; try { localStorage.setItem(CFG.key, JSON.stringify(st)); } catch (e) {} };

/* ---------- formulas: MathML is in the page already, KaTeX replaces it when it becomes visible ---------- */
function tex(el) {
  const a = el.querySelector('annotation'); if (el.dataset.k || !a || !window.katex) return;
  el.dataset.k = 1;
  try { katex.render(a.textContent, el, { displayMode: el.classList.contains('M'), macros: { ...MAC }, throwOnError: false, strict: false, trust: false }); } catch (e) {}
}
function renderIn(r) {
  const wide = [];
  $$('.m:not([data-k]),.M:not([data-k])', r).forEach(el => {
    const d = el.closest('details:not([open])');
    if (d && !el.closest('summary')) return;
    tex(el); if (el.classList.contains('M')) wide.push(el);
  });
  // shrink display formulas that are too wide for the column; whatever still doesn't fit scrolls
  const fit = wide.map(el => el.scrollWidth > el.clientWidth + 1 ? Math.max(.74, el.clientWidth / el.scrollWidth) : 0);
  wide.forEach((el, i) => { if (fit[i]) el.style.fontSize = fit[i].toFixed(3) + 'em'; });
}
document.addEventListener('toggle', e => { if (e.target.matches('details.q') && e.target.open) renderIn(e.target); }, true);

/* ---------- pages ---------- */
const pages = $$('.page');
let cur = null, spy = null;
function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
function go(first) {
  const id = decodeURIComponent(location.hash.slice(1)) || 'home';
  const el = document.getElementById(id) || $('#home'), page = el.closest('.page') || $('#home'), swap = page !== cur;
  pages.forEach(p => { p.hidden = p !== page; });
  cur = page;
  if (page.dataset.c) document.body.dataset.c = page.dataset.c; else delete document.body.dataset.c;
  $$('.tabs a').forEach(a => { if (a.hash === '#' + page.id) { a.setAttribute('aria-current', 'page'); const t = a.parentNode; t.scrollLeft = a.offsetLeft - t.clientWidth / 2 + a.offsetWidth / 2; } else a.removeAttribute('aria-current'); });
  document.title = page.dataset.title ? page.dataset.title + ', ' + CFG.title : CFG.title;
  renderIn(page);
  if (swap) watchToc(page);
  if (el === page) { if (swap && !first) scrollTo(0, 0); }
  else if (el.matches('details.q')) { el.scrollIntoView({ block: el.offsetHeight > innerHeight * .7 ? 'start' : 'center' }); flash(el); }
  else { const f = el.matches('.fcard'); el.scrollIntoView({ block: f ? 'center' : 'start' }); if (f) flash(el); }
}
addEventListener('hashchange', () => go(false));
function watchToc(page) {
  if (spy) removeEventListener('scroll', spy);
  const links = $$('.toc a', page), secs = links.map(a => document.getElementById(a.hash.slice(1)));
  if (!links.length) { spy = null; return; }
  let tick = false;
  spy = () => {
    if (tick) return; tick = true;
    requestAnimationFrame(() => {
      tick = false; let k = -1;
      secs.forEach((s, i) => { if (s.getBoundingClientRect().top < 150) k = i; });
      links.forEach((a, i) => { if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    });
  };
  addEventListener('scroll', spy, { passive: true }); spy();
}

/* ---------- toast ---------- */
const toastEl = $('#toast'); let tt;
function toast(s) { toastEl.textContent = s; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 3400); }
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- progress ---------- */
const qs = $$('details.q');
function refresh() {
  $$('.qchip').forEach(a => a.classList.toggle('done', done.has(a.hash.slice(1))));
  qs.forEach(q => { const on = done.has(q.id); q.classList.toggle('done', on); $('.tick input', q).checked = on; });
  pages.forEach(p => {
    const list = $$('details.q', p); if (!list.length) return;
    const k = list.filter(q => done.has(q.id)).length;
    $$(`[data-count="${p.id}"]`).forEach(e => { e.textContent = `${k} of ${list.length} ${CFG.doneWord}`; });
    $$(`.tabs a[href="#${p.id}"],.pad[href="#${p.id}"]`).forEach(e => e.style.setProperty('--p', k / list.length));
  });
}
document.addEventListener('change', e => {
  if (!e.target.matches('.tick input')) return;
  const q = e.target.closest('details.q'), page = q.closest('.page');
  if (e.target.checked) done.add(q.id); else done.delete(q.id);
  save(); refresh();
  if (e.target.checked) toast($$('details.q', page).every(x => done.has(x.id)) ? page.dataset.title + ': ' + pick(CFG.full) : pick(CFG.cheers));
});
$$('[data-act]').forEach(b => b.addEventListener('click', () => {
  const page = b.closest('.page'), a = b.dataset.act;
  if (a === 'print') return print();
  $$('details.q', page).forEach(d => { d.open = a === 'open'; });
  renderIn(page);
  toast(a === 'open' ? 'All answers are open.' : 'All answers are hidden.');
}));
let printOpen = [], wasTheme;
addEventListener('beforeprint', () => { wasTheme = root.dataset.theme; root.dataset.theme = 'light'; if (!cur) return; printOpen = $$('details:not([open])', cur); printOpen.forEach(d => { d.open = true; }); renderIn(cur); });
addEventListener('afterprint', () => { if (wasTheme) root.dataset.theme = wasTheme; printOpen.forEach(d => { d.open = false; }); printOpen = []; });

/* ---------- surprise me ---------- */
$$('[data-lucky]').forEach(b => b.addEventListener('click', () => {
  const here = cur && !b.closest('.home') ? $$('details.q', cur) : [];
  let pool = here.length ? here : qs; const left = pool.filter(q => !done.has(q.id)); if (left.length) pool = left;
  const q = pick(pool); q.open = false;
  if (location.hash === '#' + q.id) go(false); else location.hash = q.id;
  setTimeout(() => $('summary', q).focus({ preventScroll: true }), 80);
  toast(pick(CFG.dares));
}));

/* ---------- finder ---------- */
const dlg = $('#finder'), fin = $('#fq'), fsel = $('#fsel'), flist = $('#flist'); let index = null;
const norm = s => s.toLowerCase().replace(/\\[a-z]+/g, w => ' ' + w.slice(1) + ' ').replace(/[{}$^_\\]/g, '').replace(/\s+/g, ' ');
function build() {
  const at = n => { const p = n.closest('.page'); return { p: p.id, c: p.dataset.c, nm: p.dataset.label || '' }; };
  const txt = n => { const c = n.cloneNode(true); $$('.m,.M', c).forEach(e => { const a = e.querySelector('annotation'); e.textContent = a ? a.textContent : ''; }); return c.textContent; };
  index = $$('.page section.s').map(s => ({ ...at(s), id: s.id, k: 'Topic', src: $('h2', s) }))
    .concat($$('.page .fcard').map(f => ({ ...at(f), id: f.id, k: 'Basics', src: $('h3', f) })))
    .concat(qs.map(q => ({ ...at(q), id: q.id, k: $('.qt', q).textContent, src: $('.qx', q), sec: $('h2', q.closest('section.s')) })));
  index.forEach(x => { x.t = norm([x.k, x.k.replace(/\s/g, ''), txt(x.src), x.sec ? txt(x.sec) : '', x.nm].join(' ')); });
}
function list() {
  const words = norm(fin.value).trim().split(' ').filter(Boolean);
  const hits = index.filter(x => (!fsel.value || x.p === fsel.value) && words.every(w => x.t.includes(w)));
  flist.innerHTML = '';
  hits.slice(0, 50).forEach(x => {
    const li = document.createElement('li'), a = document.createElement('a'), k = document.createElement('span'), c = document.createElement('span');
    if (x.c) li.dataset.c = x.c; a.href = '#' + x.id; k.className = 'k'; k.textContent = (x.nm ? x.nm + ', ' : '') + x.k;
    const s = x.src.cloneNode(true); $$('figure,svg,img', s).forEach(e => e.remove()); $$('a', s).forEach(e => e.replaceWith(...e.childNodes)); c.append(...s.childNodes);
    a.append(k, c); li.append(a); flist.append(li);
  });
  $$('.m:not([data-k]),.M:not([data-k])', flist).forEach(tex);
  if (!hits.length) flist.innerHTML = '<li class="none">Nothing matches that. Try one short word.</li>';
  else if (hits.length > 50) { const li = document.createElement('li'); li.className = 'none'; li.textContent = `Showing 50 of ${hits.length}. Type a word to narrow it down.`; flist.append(li); }
  flist.scrollTop = 0;
}
const openFinder = () => { if (!index) build(); list(); dlg.showModal(); fin.focus(); fin.select(); };
$$('[data-find]').forEach(b => b.addEventListener('click', openFinder));
let ft; fin.addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(list, 90); });
fsel.addEventListener('change', list);
$('#fclose').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', e => { const a = e.target.closest('.flist a'); if (e.target === dlg || a) dlg.close(); if (a && a.hash === location.hash) go(false); });
addEventListener('keydown', e => { if (e.key === '/' && !dlg.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openFinder(); } });

/* ---------- pop-up basics ---------- */
const pop = $('#fpop'), popB = $('#fpopb'), popAll = $('#fpopall');
document.addEventListener('click', e => {
  const a = e.target.closest('a.fx'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const src = document.getElementById(a.hash.slice(1)); if (!src) return;
  e.preventDefault();
  const c = src.cloneNode(true); c.removeAttribute('id'); $$('[id]', c).forEach(x => x.removeAttribute('id'));
  if (!$('h3', c)) { const h = document.createElement('h3'); h.textContent = a.textContent; c.prepend(h); }
  popB.replaceChildren(c); pop.dataset.c = src.closest('.page').dataset.c || ''; popAll.hash = a.hash;
  $$('[tabindex]', c).forEach(x => x.removeAttribute('tabindex'));
  if (!pop.open) pop.showModal();
  $('#fpopx').focus({ preventScroll: true });
  renderIn(popB); popB.scrollTop = 0;
});
$('#fpopx').addEventListener('click', () => pop.close());
pop.addEventListener('click', e => { if (e.target === pop) pop.close(); });
popAll.addEventListener('click', () => { pop.close(); setTimeout(() => toast('Press Back to return to where you were.'), 350); });

/* ---------- enlarge a picture ---------- */
const zm = $('#zoom');
document.addEventListener('click', e => { const b = e.target.closest('[data-zoom]'); if (!b) return; e.preventDefault(); const s = $('img', b), im = $('img', zm); im.src = s.src; im.alt = s.alt; zm.showModal(); });
$('#zoomx').addEventListener('click', () => zm.close());
zm.addEventListener('click', e => { if (e.target === zm) zm.close(); });

/* ---------- theme ---------- */
const th = $('#theme');
const thLabel = () => { const d = root.dataset.theme === 'dark'; th.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode'); th.title = th.getAttribute('aria-label'); };
thLabel();
th.addEventListener('click', () => { st.theme = root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; save(); thLabel(); });

/* ---------- things to play with: widgets.js in the notes folder uses these ---------- */
const r1 = n => Math.round(n * 10) / 10;
const n2 = (x, d = 2) => (Math.abs(x) < 0.5 * 10 ** -d ? 0 : x).toFixed(d).replace('-', '−');
function plane(W, H, x0, x1, y0, y1) { // graph paper: maths coordinates to picture coordinates
  const X = x => (x - x0) / (x1 - x0) * W, Y = y => H - (y - y0) / (y1 - y0) * H;
  const path = (pts, c) => `<path d="M${pts.map(p => r1(p[0]) + ' ' + r1(Math.max(-9e3, Math.min(9e3, p[1])))).join('L')}" class="${c}"/>`;
  return {
    X, Y, path,
    curve(f, a, b, c, n = 240) { const p = []; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; p.push([X(x), Y(f(x))]); } return path(p, c); },
    line(a, b, c, d, k) { return `<line x1="${r1(X(a))}" y1="${r1(Y(b))}" x2="${r1(X(c))}" y2="${r1(Y(d))}" class="${k}"/>`; },
    dot(x, y, c, R = 5.5) { return `<circle cx="${r1(X(x))}" cy="${r1(Y(y))}" r="${R}" class="${c}"/>`; },
    text(x, y, s, c = 't', a = 'middle', dx = 0, dy = 0) { return `<text x="${r1(X(x) + dx)}" y="${r1(Y(y) + dy)}" class="${c}" text-anchor="${a}">${s}</text>`; }
  };
}
function widget(id, o) { // sliders
  const f = $(`[data-w="${id}"]`); if (!f) return;
  const S = o.sliders || [o];
  f.innerHTML = `<h3>${o.title}</h3><p>${o.hint}</p><svg viewBox="0 0 ${o.w} ${o.h}" role="img" aria-label="${o.alt}"></svg>${S.map(s => `<label><span>${s.label}</span><input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.val}"></label>`).join('')}<div class="out" aria-live="polite"></div>`;
  const s = $('svg', f), is = $$('input', f), out = $('.out', f);
  const draw = () => { const [a, b] = o.draw(...is.map(i => +i.value)); s.innerHTML = a; out.innerHTML = b; };
  is.forEach(i => i.addEventListener('input', draw)); draw();
}
function toggler(id, o) { // on/off switches and buttons
  const f = $(`[data-w="${id}"]`); if (!f) return;
  const v = o.names.map(() => 0);
  f.innerHTML = `<h3>${o.title}</h3><p>${o.hint}</p><svg viewBox="0 0 ${o.w} ${o.h}" role="img" aria-label="${o.alt}"></svg><div class="toggles">${o.names.map((n, i) => `<button class="sw" type="button" data-i="${i}"></button>`).join('')}${(o.acts || []).map((a, i) => `<button class="sw" type="button" data-a="${i}">${a}</button>`).join('')}</div><div class="out" aria-live="polite"></div>`;
  const s = $('svg', f), out = $('.out', f), mem = {};
  const draw = () => { const [a, b] = o.draw(v, mem); s.innerHTML = a; out.innerHTML = b; $$('[data-i]', f).forEach((x, i) => { x.textContent = `${o.names[i]} = ${v[i]}`; x.setAttribute('aria-pressed', !!v[i]); }); };
  $$('[data-i]', f).forEach((x, i) => x.addEventListener('click', () => { v[i] ^= 1; draw(); }));
  $$('[data-a]', f).forEach((x, i) => x.addEventListener('click', () => { o.act(i, v, mem); draw(); }));
  draw();
}
/*WIDGETS*/

/* ---------- start ---------- */
refresh();
go(true);
})();
