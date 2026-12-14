#!/usr/bin/env node
// node build.mjs <notes folder> [out.html]
// Turns notes.json + pages/*.txt (see references/format.md) into one HTML file that works offline.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ckt, wave, flow } from './lib/draw.mjs';

const SKILL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), NM = path.join(SKILL, 'node_modules');
const [, , DIR, OUTARG] = process.argv;
if (!DIR) { console.log('Use: node build.mjs <notes folder> [out.html]'); process.exit(1); }
if (!fs.existsSync(path.join(NM, 'katex'))) { console.log(`One-time setup first:\n  npm install --prefix "${path.resolve(SKILL)}"`); process.exit(1); }
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
const katex = createRequire(import.meta.url)(path.join(NM, 'katex', 'dist', 'katex.js'));

/* ---------- settings ---------- */
const LABELS = {
  notes: { unit: 'Part', q: 'Solved questions', done: 'solved', hint: 'The first one is open so you can see how it’s done. Try the folded ones on paper, then open them and check yourself step by step.', map: 'Your files, matched to these notes', mapP: 'Keep your file open beside this. Find the page you’re on, then click the topic to understand it, or a question to see it solved.', src: 'In your files', nosrc: 'Not in your files, so this comes from general knowledge.', extra: 'extra practice', slip: 'Where your files slipped', slipP: 'If your answer doesn’t match the file, check here before doubting yourself.', tick: 'I can solve this one on my own' },
  youtube: { unit: 'Video', q: 'Check yourself', done: 'answered', hint: 'Answer first, then open it. If you’re stuck, the time beside the question takes you to that moment in the video.', map: 'The video, minute by minute', mapP: 'Click a time to jump to that moment on YouTube. Click a topic to read it here instead.', src: 'In the video', nosrc: 'Not in the video, added so it makes sense on its own.', extra: 'extra practice', slip: 'Where the video slipped', slipP: 'Small mistakes in the videos, and the right version.', tick: 'I can answer this without looking' },
  codebase: { unit: 'Part', q: 'Check yourself', done: 'answered', hint: 'Answer first, then open it. The file beside each question is where to look.', map: 'Where this lives in the code', mapP: 'Each file this part explains, and what to read about it.', src: 'In the code', nosrc: '', extra: 'general', slip: 'Bugs and surprises found on the way', slipP: 'Things in the code that don’t do what they seem to.', tick: 'I could explain this to someone' }
};
const cfg = JSON.parse(read(DIR, 'notes.json'));
const mode = LABELS[cfg.mode] ? cfg.mode : 'notes', L = { ...LABELS[mode], ...(cfg.labels || {}) };
if (cfg.unit) L.unit = cfg.unit;
const S = cfg.sources || {}, TITLE = cfg.title || 'Notes', CHAT = Object.entries(cfg.chat || {});
const MAC = { '\\ohm': '\\,\\Omega', '\\kohm': '\\,\\text{k}\\Omega', '\\bx': '\\boxed{#1}', ...(cfg.macros || {}) };
const OUT = OUTARG || path.join(DIR, (cfg.file || TITLE.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'notes') + '.html');

let errors = 0, nMath = 0, where = '', page = null;
const warn = s => { errors++; console.log('!!', where, '|', s); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = s => esc(s).replace(/"/g, '&quot;');

/* ---------- text ---------- */
function math(t, disp) {
  nMath++;
  try {
    katex.renderToString(t, { macros: { ...MAC }, throwOnError: true, displayMode: disp, strict: (c, m) => { if (!/unicodeTextInMathMode|htmlExtension|mathVsTextUnits/.test(c)) warn('formula: ' + m + ' :: ' + t); return 'ignore'; } });
    const ml = katex.renderToString(t, { macros: { ...MAC }, displayMode: disp, output: 'mathml', strict: false }).replace(/^<span class="katex">/, '').replace(/<\/span>$/, '').replace(/ xmlns="[^"]*"/, '');
    return `<span class="${disp ? 'M' : 'm'}">${ml}</span>`;
  } catch (e) { warn('formula: ' + e.message + ' :: ' + t); return `<code>${esc(t)}</code>`; }
}
function display(t) { // split on top-level \qquad so wide rows wrap on phones
  const parts = []; let d = 0, buf = '';
  for (let i = 0; i < t.length;) {
    const at = w => t.startsWith(w, i) && !/[a-zA-Z]/.test(t[i + w.length] || '');
    if (d === 0 && at('\\qquad')) { parts.push(buf); buf = ''; i += 6; continue; }
    if (at('\\begin') || at('\\left')) d++; else if (at('\\end') || at('\\right')) d--; else if (t[i] === '{') d++; else if (t[i] === '}') d--;
    buf += t[i++];
  }
  parts.push(buf);
  const ps = parts.map(x => x.trim()).filter(Boolean);
  return ps.length < 2 ? math(t, true) : '<span class="mrow">' + ps.map(x => math(x, true)).join('') + '</span>';
}
const TIME = /^(?:\d{1,2}:)?\d{1,3}:\d{2}$/;
function inline(s) {
  const hold = [], keep = h => '\u0001' + (hold.push(h) - 1) + '\u0002';
  s = s.replace(/`([^`]+)`/g, (_, t) => keep(fileRef(t) || `<code>${esc(t)}</code>`));
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => keep(display(t))).replace(/\\\$/g, () => keep('$')).replace(/\$([^$]+?)\$/g, (_, t) => keep(math(t, false)));
  if (s.includes('$')) warn('a lone $ (write \\$ for money): ' + s);
  s = s.replace(/\[\[(https?:[^|\]]+)\|([^\]]+)\]\]/g, (_, u, t) => keep(`<a href="${attr(u)}" target="_blank" rel="noopener">${inline(t)}</a>`));
  s = s.replace(/\[((?:\d{1,2}:)?\d{1,3}:\d{2})\]/g, (m, t) => page && page.src && S[page.src].unit === 'time' ? keep(timeLink(page.src, t)) : m);
  s = s.replace(/(^|[\s(\[—*])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[“])'/g, '$1‘').replace(/'/g, '’');
  s = esc(s).replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_, id, t) => `<a${id.startsWith('f-') ? ' class="fx"' : ''} href="#${id}">${t}</a>`).replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
  if (/\*\*/.test(s)) warn('a lone ** in: ' + s);
  s = s.replace(/(^|[\s(“>])\*([^*\s][^*]*?)\*(?=$|[\s).,:;!?’”<])/g, '$1<em>$2</em>');
  while (/\u0001/.test(s)) s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => hold[+i]);
  return s;
}
const cells = row => { // split on || but never inside $...$ or `...`
  const hold = []; row = row.replace(/\$[^$]+\$|`[^`]+`/g, m => '\u0003' + (hold.push(m) - 1) + '\u0004');
  return row.split('||').map(c => c.trim().replace(/\u0003(\d+)\u0004/g, (_, i) => hold[+i]));
};
function table(rows, head = true, cls = '') {
  rows = rows.map(cells); const n = Math.max(...rows.map(r => r.length));
  const tt = rows.every((r, i) => (head && !i) || r.every(c => /^[01XQ?–-]?$|^~?Q$/.test(c))) ? ' tt' : '';
  const tr = (r, t) => '<tr>' + Array.from({ length: n }, (_, i) => `<${t}${t === 'th' ? ' scope="col"' : ''}${tt && r[i] === '1' ? ' class="one"' : ''}>${inline((r[i] || '').replace(/(^|[^\^{])\\frac/g, '$1\\dfrac'))}</${t}>`).join('') + '</tr>';
  return `<div class="tw ${cls}${tt}" tabindex="0"><table>${head ? '<thead>' + tr(rows[0], 'th') + '</thead>' : ''}<tbody>${rows.slice(head ? 1 : 0).map(r => tr(r, 'td')).join('')}</tbody></table></div>`;
}

/* ---------- sources: a page of a file, a time in a video, or a line of code ---------- */
Object.entries(S).forEach(([k, s]) => { if (!['page', 'slide', 'time', 'file'].includes(s.unit)) { where = 'notes.json'; warn(`source "${k}" needs "unit": page, slide, time or file`); } });
const secs = t => t.split(':').reduce((a, b) => a * 60 + +b, 0);
const timeLink = (k, t) => `<a class="ts" href="${attr(S[k].url + (S[k].url.includes('?') ? '&' : '?') + 't=' + secs(t) + 's')}" target="_blank" rel="noopener">${t}</a>`;
const codeKey = Object.keys(S).find(k => S[k].unit === 'file');
const rootOf = k => path.resolve(DIR, S[k].root || '.');
const inside = (k, f) => { const p = path.resolve(rootOf(k), f); return p.startsWith(rootOf(k) + path.sep) ? p : ''; };
function fileLink(k, t, must) { // "src/app.py" or "src/app.py:10-24"
  const m = t.match(/^(.+?)(?::(\d+)(?:-(\d+))?)?$/), f = m[1], p = inside(k, f);
  if (!p || !fs.existsSync(p)) { if (must) warn('no such file in the code: ' + f); return ''; }
  if (m[2] && fs.statSync(p).isFile()) { const n = fs.readFileSync(p, 'utf8').split('\n').length; if (+(m[3] || m[2]) > n) warn(`${f} has only ${n} lines, not ${m[3] || m[2]}`); }
  const u = S[k].url ? S[k].url.replace(/\/?$/, '/') + f.replace(/\\/g, '/') + (m[2] ? `#L${m[2]}${m[3] ? '-L' + m[3] : ''}` : '') : '';
  return u ? `<a class="ref" href="${attr(u)}" target="_blank" rel="noopener"><code>${esc(t)}</code></a>` : `<code>${esc(t)}</code>`;
}
function fileRef(t) { return codeKey && /^[\w.@()[\]-]+([/\\][\w.@()[\]-]+)*\.\w+(:\d+(-\d+)?)?$/.test(t) ? fileLink(codeKey, t, /[/\\]/.test(t) || /:\d/.test(t)) : ''; }
const parseSrc = (s, def) => (s || '').split(';').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(':'), k = i < 0 ? x : x.slice(0, i); if (S[k]) return { k, p: i < 0 ? '' : x.slice(i + 1) }; if (def) return { k: def, p: x }; warn('unknown source: ' + x); return null; }).filter(Boolean);
function loc({ k, p }) {
  const u = S[k].unit;
  if (u === 'time') return p.split(',').map(r => { const [a, b] = r.split('-'); if (!TIME.test(a)) { warn('time should look like 12:34, got ' + r); return ''; } return timeLink(k, a) + (b ? ' to ' + b : ''); }).join(', ');
  if (u === 'file') return fileLink(k, p, true) || esc(p);
  return p ? `${u}${/[-,]/.test(p) ? 's' : ''} ${p.replace(/-/g, ' to ').replace(/,/g, ', ')}` : '';
}
const srcText = a => a.map(x => S[x.k].unit === 'time' || S[x.k].unit === 'file' ? loc(x) : `${esc(S[x.k].name)}${x.p ? ', ' + loc(x) : ''}`).join('; ');

/* ---------- pictures, drawings, code ---------- */
const mime = f => ({ '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' })[path.extname(f).toLowerCase()] || 'image/jpeg';
const b64 = p => fs.readFileSync(p).toString('base64');
const used = new Set();
function imgData(f) { const p = path.join(DIR, 'pics', f); if (!fs.existsSync(p)) { warn('no picture pics/' + f); return ''; } used.add(f); return `data:${mime(f)};base64,${b64(p)}`; }
function pic(spec) { // file.jpg key:page|caption
  const [a, ...c] = spec.split('|'), [f, src] = a.trim().split(/\s+/), cap = c.join('|').trim(), d = imgData(f); if (!d) return '';
  const from = src ? srcText(parseSrc(src, page && page.src)) : '';
  return `<figure class="pic"><button type="button" data-zoom aria-label="Enlarge this picture"><img src="${d}" alt="${attr(cap.replace(/\*\*|\$|`/g, ''))}" loading="lazy" decoding="async"></button><figcaption>${cap ? inline(cap) + ' ' : ''}${from ? `<span class="dim">From ${from}.</span>` : ''}</figcaption></figure>`;
}
const figure = (svg, cap) => `<figure class="fig">${svg}${cap ? `<figcaption>${inline(cap)}</figcaption>` : ''}</figure>`;
const KW = 'void|int|float|double|long|char|bool|const|let|var|function|class|return|if|else|elif|for|while|do|switch|case|break|continue|import|from|export|default|as|def|try|except|finally|catch|throw|raise|new|async|await|yield|with|lambda|True|False|None|null|true|false|undefined|this|self|static|public|private|struct|enum|fn|pub|use|match|type|interface|extends|implements|package|func|go|in|not|and|or|is|of|SELECT|FROM|WHERE|INSERT|INTO|UPDATE|DELETE|CREATE|TABLE|JOIN|ON|GROUP|ORDER|BY|LIMIT';
function hl(src, lang = '') {
  if (/^(md|txt|text|html|csv)$/.test(lang)) return esc(src);
  const hash = '#(?!include|define)[^\\n]*', slash = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
  const com = /^(py|sh|rb|ya?ml|toml|r|ps1|dockerfile)$/.test(lang) ? hash : /^(js|mjs|cjs|jsx|ts|tsx|java|c|h|cpp|cs|go|rs|php|css|scss|kt|swift|dart|json)$/.test(lang) ? slash : lang === 'sql' ? '--[^\\n]*' : hash + '|' + slash;
  const re = new RegExp(`(${com})|("""[\\s\\S]*?"""|'''[\\s\\S]*?'''|"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|\\b(${KW})\\b|\\b([A-Z][A-Z0-9_]{2,})\\b|\\b(\\w+)(?=\\()`, 'g');
  let out = '', i = 0;
  for (const m of src.matchAll(re)) { out += esc(src.slice(i, m.index)) + `<i class="${m[1] ? 'o' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'c' : 'f'}">${esc(m[0])}</i>`; i = m.index + m[0].length; }
  return out + esc(src.slice(i));
}
function code(ls, cap, lang, from) {
  while (ls.length && !ls[ls.length - 1].trim()) ls.pop(); while (ls.length && !ls[0].trim()) { ls.shift(); if (from) from++; }
  const pad = Math.min(99, ...ls.filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length));
  const body = hl(ls.map(l => l.slice(pad)).join('\n'), lang);
  return `<figure class="code">${cap ? `<figcaption>${inline(cap)}</figcaption>` : ''}<div class="pre">${from ? `<pre class="gut" aria-hidden="true">${ls.map((_, i) => from + i).join('\n')}</pre>` : ''}<pre tabindex="0"><code>${body}</code></pre></div></figure>`;
}
function snip(spec) { // src/app.py:10-24|caption   the lines come straight from the file, so they can't be made up
  const [a, ...c] = spec.split('|'), m = a.trim().match(/^(.+?):(\d+)-(\d+)$/);
  if (!codeKey) { warn('@snip needs a source with "unit": "file"'); return ''; }
  if (!m) { warn('@snip should look like path:10-24'); return ''; }
  const p = inside(codeKey, m[1]); if (!p || !fs.existsSync(p)) { warn('@snip: no such file ' + m[1]); return ''; }
  const all = fs.readFileSync(p, 'utf8').replace(/\r/g, '').split('\n'), lo = +m[2], hi = +m[3];
  if (hi > all.length || lo < 1 || lo > hi) { warn(`@snip: ${m[1]} has ${all.length} lines, asked for ${lo}-${hi}`); return ''; }
  if (hi - lo > 40) warn(`@snip of ${hi - lo + 1} lines: show the 5 to 25 that matter`);
  const ls = all.slice(lo - 1, hi);
  if (/(?:sk-|ghp_|AKIA|xox[bp]-|AIza)[\w-]{10,}|-----BEGIN|(?:password|secret|api_?key|token)["']?\s*[:=]\s*["'][^"'\s]{8,}/i.test(ls.join('\n'))) { warn('@snip looks like it holds a password or key, left out: ' + a); return ''; }
  const cap = c.join('|').trim();
  return code(ls, (cap ? cap + ' ' : '') + '`' + `${m[1]}:${lo}-${hi}` + '`', path.extname(p).slice(1).toLowerCase(), lo);
}
function tree(ls, cap) { // indented names, "name | what it does"
  const pad = Math.min(99, ...ls.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
  const rows = ls.filter(l => l.trim()).map(l => { const d = Math.round((l.match(/^ */)[0].length - pad) / 2), [a, ...b] = l.trim().split(/\s+\|\s+/); return `<tr><td style="padding-left:${d * 22}px"><code class="${a.endsWith('/') ? 'dir' : ''}">${esc(a)}</code></td><td>${b.length ? inline(b.join(' | ')) : ''}</td></tr>`; });
  return `${cap ? `<h3>${inline(cap)}</h3>` : ''}<div class="tw tree" tabindex="0"><table><tbody>${rows.join('')}</tbody></table></div>`;
}
const paras = ls => ls.map(l => l.startsWith('$$') && l.endsWith('$$') && l.slice(2, -2).indexOf('$$') < 0 ? inline(l) : `<p>${inline(l)}</p>`).join('');
function prose(ls) { // "- " lines become a list, "||" lines a table
  let out = '', li = [], tb = [];
  const fl = () => { if (li.length) out += `<ul class="dots">${li.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`; if (tb.length) out += table(tb); li = []; tb = []; };
  for (const l of ls) { if (l.startsWith('- ')) { if (tb.length) fl(); li.push(l.slice(2)); } else if (l.includes(' || ')) { if (li.length) fl(); tb.push(l); } else { fl(); out += paras([l]); } }
  fl(); return out;
}
function chat(ls) {
  return `<div class="chat">${ls.map(l => { const m = l.match(/^(\w+):\s*(.*)$/); if (m && m[1] === 'N') return `<p class="nn">${inline(m[2])}</p>`; const i = m ? CHAT.findIndex(([k]) => k === m[1]) : -1; if (i < 0) { warn('chat line (add the speaker to "chat" in notes.json): ' + l); return ''; } return `<p class="${i ? 'cb' : 'ca'}"><b>${esc(CHAT[i][1])}</b>${inline(m[2])}</p>`; }).join('')}</div>`;
}

/* ---------- pop-up basics ---------- */
const FX = {};
function chips(ids, label = 'Click to see what this uses:') {
  ids = [...new Set(ids.map(x => x.replace(/^f-/, '')))].filter(x => { if (!FX[x]) { warn('no @f card called ' + x); return false; } return true; });
  return ids.length ? `<div class="fxs">${label ? `<span class="fxl">${label}</span>` : ''}${ids.map(x => `<a class="fx chip" href="#f-${x}">${inline(FX[x])}</a>`).join('')}</div>` : '';
}
function fcard(id, nm, ls) {
  const eg = ls.filter(l => l.startsWith('eg: ')), tb = ls.filter(l => l.includes(' || ')), tx = ls.filter(l => !l.startsWith('eg: ') && !l.includes(' || '));
  return `<div class="fcard" id="f-${id}"><h3>${inline(nm)}</h3>${tx.length ? prose(tx) : ''}${tb.length ? table(tb, false, 'mapt') : ''}${eg.map(l => `<p class="eg"><strong>Example.</strong> ${inline(l.slice(4))}</p>`).join('')}</div>`;
}
const DICT = Object.entries(cfg.autolink || {}).map(([w, id]) => [new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, '[’\']') + '\\b', 'i'), id]);
function autolink(l, seen) { // words that turn into pop-up links the first time they appear in a solution
  return l.split(/(\$\$[\s\S]+?\$\$|\$[^$]+\$|\[\[[^\]]+\]\]|\*\*[^*]+\*\*|`[^`]+`)/).map((p, i) => {
    if (i % 2) { const m = p.match(/^\[\[f-([a-z0-9]+)\|/); if (m) seen.add(m[1]); return p; }
    for (const [re, id] of DICT) if (!seen.has(id) && FX[id]) p = p.replace(re, w => { seen.add(id); return `[[f-${id}|${w}]]`; });
    return p;
  }).join('');
}

/* ---------- blocks ---------- */
const BLOCKS = 'story map read try need f idea why formula recipe trap tip slip sub p table chat flow tree snip code ckt wave pic svg widget'.split(' ');
const RAW = new Set(['code', 'tree']), PLAIN = new Set('pic svg f ckt wave code widget p flow snip tree'.split(' '));
const isCk = l => /^[A-Z]+\+?\s+-?[\d.]+,/.test(l);
function tryBody(ls) {
  let out = '', st = [], tb = [], ck = null;
  const fl = () => { if (st.length) out += `<ol class="steps">${st.map(x => `<li><div>${inline(x)}</div></li>`).join('')}</ol>`; if (tb.length) out += table(tb); if (ck) out += figure(ckt(ck, 'Diagram', warn)); st = []; tb = []; ck = null; };
  for (const l of ls) { if (l.startsWith('@@ckt')) { fl(); ck = []; } else if (ck && isCk(l)) ck.push(l); else if (l.startsWith('- ')) { if (tb.length || ck) fl(); st.push(l.slice(2)); } else if (l.includes(' || ')) { if (st.length || ck) fl(); tb.push(l); } else { fl(); out += paras([l]); } }
  fl(); return out;
}
function block(b) {
  const t = b.title && !PLAIN.has(b.kind) ? inline(b.title) : '', ls = b.lines;
  switch (b.kind) {
    case 'story': return `<div class="story"><h3>${t || 'Picture this'}</h3>${prose(ls)}</div>`;
    case 'map': return `<div class="tomath"><h3>${t || 'Match the story to the real thing'}</h3>${table(ls, false, 'mapt')}</div>`;
    case 'read': return `<div class="reads">${table(ls, false, 'mapt')}</div>`;
    case 'try': return `<div class="try"><h3>${t || 'Try it with real numbers'}</h3>${tryBody(ls)}</div>`;
    case 'need': return `<div class="need"><h3>${t || 'Basics you need here'}</h3><p>Rusty on one? Click it. It pops up right here and you don’t lose your place.</p>${chips(ls.join(',').split(',').map(x => x.trim()).filter(Boolean), '')}</div>`;
    case 'f': { const [id, nm] = b.title.split('|'); return fcard(id.trim(), nm, ls); }
    case 'idea': return `<div class="idea">${paras(b.title ? [b.title, ...ls] : ls)}</div>`;
    case 'why': return `<div class="why"><h3>${t || 'Why it works'}</h3>${prose(ls)}</div>`;
    case 'formula': return `<div class="formula"${b.fid ? ` id="${b.fid}"` : ''}>${t ? `<h3>${t}</h3>` : ''}${prose(ls)}</div>`;
    case 'recipe': return `<div class="recipe"><h3>${t || 'The steps'}</h3><ol class="moves">${ls.map(l => `<li><div>${inline(l.replace(/^- /, ''))}</div></li>`).join('')}</ol></div>`;
    case 'trap': return `<div class="trap"><h3>${t || 'Careful'}</h3>${prose(ls)}</div>`;
    case 'tip': return `<div class="tip"><h3>${t || 'Shortcut'}</h3>${prose(ls)}</div>`;
    case 'slip': return `<div class="typo"><h3>${t || 'A slip in the original'}</h3>${paras(ls)}</div>`;
    case 'sub': return `<h3>${t}</h3>${prose(ls)}`;
    case 'p': return prose([b.title, ...ls].filter(Boolean));
    case 'table': return table(ls, t !== 'nohead');
    case 'chat': return chat(ls);
    case 'flow': return figure(flow(ls, b.title || 'Diagram', warn), b.title);
    case 'tree': return tree(ls, b.title);
    case 'snip': return snip(b.title) + prose(ls);
    case 'code': { const m = b.title.match(/^(\w+)?(?:\|(.*))?$/), lang = m ? m[1] || '' : ''; return code(ls, m ? m[2] || '' : b.title, lang); }
    case 'ckt': return figure(ckt(ls, b.title || 'Diagram', warn), b.title);
    case 'wave': return figure(wave(ls, 'Timing diagram'), b.title);
    case 'pic': return pic(b.title) + prose(ls);
    case 'svg': { const [f, ...c] = b.title.split('|'), p = path.join(DIR, 'pics', f.trim()); if (!fs.existsSync(p)) { warn('no drawing pics/' + f); return ''; } used.add(f.trim()); return figure(read(p).replace(/<\?xml[^>]*>|<script[\s\S]*?<\/script>/g, ''), c.join('|').trim()); }
    case 'widget': return `<figure class="widget" data-w="${attr(b.title.trim())}"></figure>` + prose(ls);
    default: warn('unknown block @' + b.kind); return '';
  }
}
const slips = [];
function question(q, sid) {
  const out = [], ask = [], ids = [], pre = [], seen = new Set(); let steps = [], tbl = null, ck = null, wv = null, cd = null, begun = false;
  if (FX[sid]) ids.push(sid);
  const total = q.lines.filter(l => l.trim().startsWith('- ')).length;
  const put = h => (begun ? out : pre).push(h);
  const fl = () => {
    if (steps.length) { out.push(`<ol class="steps${total === 1 ? ' one' : ''}">${steps.map(s => `<li><div>${inline(s)}</div></li>`).join('')}</ol>`); steps = []; }
    if (ck) { put(figure(ckt(ck, 'Diagram', warn))); ck = null; } if (wv) { put(figure(wave(wv))); wv = null; }
    if (tbl) { out.push(table(tbl)); tbl = null; }
  };
  let ans = 0;
  for (const rl of q.lines) {
    if (cd) { if (rl.trim() === '@@end') { put(code(cd.ls, '', cd.lang)); cd = null; } else cd.ls.push(rl); continue; }
    let l = rl.trim(); if (!l) continue;
    if (ck && isCk(l)) { ck.push(l); continue; }
    if (wv && /^\S+ [01]+$/.test(l)) { wv.push(l); continue; }
    if (ck || wv) fl();
    if (/^[-~#>?] /.test(l)) { begun = true; l = l.slice(0, 2) + autolink(l.slice(2), seen); }
    if (l.startsWith('? ')) ask.push(`<p><strong>What it wants.</strong> ${inline(l.slice(2))}</p>`);
    else if (l.startsWith('> ')) ask.push(`<p><strong>How to start.</strong> ${inline(l.slice(2))}</p>`);
    else if (l.startsWith('& ')) ids.push(...l.slice(2).split(',').map(x => x.trim()).filter(Boolean));
    else if (l.startsWith('- ')) { if (tbl) fl(); steps.push(l.slice(2)); }
    else if (l.startsWith('= ')) { begun = true; fl(); ans++; out.push(`<div class="ans"><span class="al">Answer</span>${inline(l.slice(2))}</div>`); }
    else if (l.startsWith('# ')) { fl(); out.push(`<p class="chk"><strong>Quick check.</strong> ${inline(l.slice(2))}</p>`); }
    else if (l.startsWith('~! ')) { fl(); out.push(`<p class="note">${inline(l.slice(3))}</p>`); slips.push([page, q.id, q.tag, l.slice(3)]); }
    else if (l.startsWith('~ ')) { fl(); out.push(`<p class="note">${inline(l.slice(2))}</p>`); }
    else if (l.startsWith('@@ckt')) { fl(); ck = []; }
    else if (l.startsWith('@@wave')) { fl(); wv = []; }
    else if (l.startsWith('@@pic')) { fl(); put(pic(l.slice(5).trim())); }
    else if (l.startsWith('@@snip')) { fl(); put(snip(l.slice(6).trim())); }
    else if (l.startsWith('@@code')) { fl(); cd = { ls: [], lang: l.slice(6).trim() }; }
    else if (l.startsWith('@@table')) { fl(); begun = true; tbl = []; }
    else if (tbl) tbl.push(l);
    else warn('question line starts with none of  ? > & - = # ~ @@ : ' + l);
  }
  fl(); if (!ans) warn('no "= answer" line');
  const src = q.src.length ? srcText(q.src) : L.extra;
  return `<details class="q" id="${q.id}"${q.open ? ' open' : ''}><summary><span class="qh"><span class="qt">${inline(q.tag)}</span> <span class="src">${src}</span></span><span class="tg" aria-hidden="true"></span><span class="qx">${inline(q.st)}${pre.join('')}</span></summary><div class="qa">${ask.length ? `<div class="ask">${ask.join('')}</div>` : ''}${chips([...ids, ...seen])}${out.join('')}<label class="tick"><input type="checkbox"><span>${L.tick}</span></label></div></details>`;
}
/* the source, piece by piece: what each piece teaches and where its questions are */
function srcMap(M) {
  const by = {}, at = x => { const f = by[x.k] ??= {}, p = S[x.k].unit === 'file' ? x.p.replace(/:[\d-]+$/, '') : x.p; return f[p] ??= { secs: [], qs: [] }; };
  M.secs.forEach(s => { s.src.forEach(x => { const r = at(x); if (!r.secs.includes(s)) r.secs.push(s); }); s.items.forEach(i => { if (i.kind === 'q') i.src.forEach(x => { const own = S[x.k].unit === 'time' && s.src.find(y => y.k === x.k), r = at(own || x); r.qs.push(i); if (!r.secs.includes(s)) r.secs.push(s); }); }); });
  const keys = Object.keys(by); if (!keys.length) return '';
  const lo = (k, p) => S[k].unit === 'time' ? secs(p.split(/[-,]/)[0]) : S[k].unit === 'file' ? 0 : +p.split(/[-,]/)[0] || 0;
  const body = keys.map(k => `${keys.length > 1 || S[k].unit !== 'time' ? `<h3>${esc(S[k].name)}</h3>` : ''}<div class="tw pdfmap${S[k].unit === 'file' ? ' files' : ''}" tabindex="0"><table><thead><tr><th scope="col">${{ slide: 'Slide', time: 'Time', file: 'File' }[S[k].unit] || 'Page'}</th><th scope="col">Learn it here</th><th scope="col">Questions</th></tr></thead><tbody>${Object.entries(by[k]).sort((a, b) => lo(k, a[0]) - lo(k, b[0]) || (a[0] < b[0] ? -1 : 1)).map(([p, r]) => `<tr><td class="pg">${/time|file/.test(S[k].unit) ? loc({ k, p }) : p.replace(/-/g, ' to ').replace(/,/g, ', ') || 'all'}</td><td>${r.secs.map(s => `<a href="#${s.id}">${inline(brief(s.title))}</a>`).join('<br>')}</td><td><div class="qchips">${r.qs.map(q => `<a class="qchip" href="#${q.id}">${inline(q.tag)}</a>`).join('') || '<span class="dim">–</span>'}</div></td></tr>`).join('')}</tbody></table></div>`).join('');
  return `<section class="s" id="map-${M.id}"><h2>${L.map}</h2><p>${L.mapP}</p><details class="mapfold"${codeMap ? ' open' : ''}><summary>Show the table</summary>${body}</details></section>`;
}

/* ---------- read the pages ---------- */
const pages = [], TOP = new RegExp(`^(=page\\s|==[a-z]|\\?\\?|@(${BLOCKS.join('|')})(?=\\s|$))`);
const files = fs.existsSync(path.join(DIR, 'pages')) ? fs.readdirSync(path.join(DIR, 'pages')).filter(f => f.endsWith('.txt')).sort() : [];
if (!files.length) { console.log('No pages yet. Put .txt files in ' + path.join(DIR, 'pages')); process.exit(1); }
for (const f of files) {
  let sec = null, cur = null, qn = 0, incode = false, M = null;
  read(DIR, 'pages', f).split('\n').forEach((raw, ln) => {
    const l = raw.trim(); where = `${f}:${ln + 1}`;
    if (incode) { cur.lines.push(raw); if (l === '@@end') incode = false; return; }
    const top = TOP.test(raw);
    if (cur && RAW.has(cur.kind) && !top) { cur.lines.push(raw); return; }
    if (!l) return;
    let m;
    if ((m = raw.match(/^=page\s+(\w+)\|(.*)$/))) { // =page 2|Title|one line about it|short=Tab name|src=key
      const bits = m[2].split('|'), o = Object.fromEntries(bits.filter(x => /^(short|src)=/.test(x.trim())).map(x => x.trim().split(/=(.*)/).slice(0, 2)));
      const [title, tag = ''] = bits.filter(x => !/^(short|src)=/.test(x.trim()));
      if (o.src && !S[o.src]) { warn('src=' + o.src + ' is not in notes.json'); delete o.src; }
      M = page = { key: m[1], n: /^\d+$/.test(m[1]) ? +m[1] : null, id: 'p' + m[1], title: title.trim(), tag: tag.trim(), short: o.short || title.trim().split(':')[0], src: o.src, items: [], secs: [] };
      if (pages.some(x => x.id === M.id)) warn('two pages called ' + M.key);
      pages.push(M); cur = { kind: 'intro', lines: [] }; M.items.push(cur); sec = null; return;
    }
    if (!M) { warn('the file should start with =page'); return; }
    if ((m = l.match(/^==([a-z0-9]+)\|(.*)$/))) { const [tt, pg] = m[2].split('|'); sec = { id: m[1], title: tt, src: parseSrc(pg, M.src), items: [], at: where }; M.secs.push(sec); cur = null; }
    else if ((m = l.match(/^\?\?(\+?)\s*(.*)$/))) { const k = m[2].indexOf(' | '); if (k < 0) { warn('a question needs: ?? Name | the question'); return; } if (!sec) { warn('a question needs a ==section above it'); return; } const hd = m[2].slice(0, k), sm = hd.match(/\s@(\S+)\s*$/); cur = { kind: 'q', open: !!m[1], tag: hd.replace(/\s@\S+\s*$/, '').trim(), src: parseSrc(sm ? sm[1] : '', M.src), st: m[2].slice(k + 3), id: `q-${M.key}-${++qn}`, lines: [], at: where }; sec.items.push(cur); }
    else if (top) { m = l.match(/^@([a-z]+)\s*(.*)$/); cur = { kind: m[1], title: m[2], lines: [], at: where }; (sec || M).items.push(cur); }
    else if (cur) { if (/^@[a-z]+\s/.test(l) && !l.startsWith('@@')) warn('unknown block: ' + l.slice(0, 40)); cur.lines.push(l); if (l.startsWith('@@code')) incode = true; }
    else if (sec) { cur = { kind: 'p', title: '', lines: [l], at: where }; sec.items.push(cur); }
    else warn('text with no block above it: ' + l.slice(0, 50));
  });
}
const taken = new Set();
pages.forEach(M => M.secs.forEach(s => {
  if (taken.has(s.id)) { where = s.at; warn('two sections called ' + s.id); } taken.add(s.id);
  s.items.forEach(i => { if (i.kind === 'f') { const [id, nm] = i.title.split('|').map(x => x.trim()); where = i.at; if (!nm) warn('@f needs: @f id|Title'); if (FX[id]) warn('two @f cards called ' + id); FX[id] = nm || id; } });
  const f = M.n !== 0 && s.items.find(i => i.kind === 'formula'); if (f && !FX[s.id]) { f.fid = 'f-' + s.id; FX[s.id] = f.title || s.title.split(':')[0]; }
}));
pages.forEach(M => M.items.forEach(i => { if (i.kind === 'f') { const [id, nm] = i.title.split('|').map(x => x.trim()); FX[id] = nm; } }));

/* ---------- draw the pages ---------- */
const real = pages.filter(M => M.n), colour = M => (((M.n || 1) - 1) % 5) + 1;
const label = M => M.n ? `${L.unit} ${M.n}` : M.short;
const codeMap = mode === 'codebase', brief = t => { const i = t.indexOf(':'); return i > 9 ? t.slice(0, i) : t; };
const trace = '<svg class="trace" viewBox="0 0 1000 26" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8H640L660 18H1000"/></svg>';
let total = 0; const counts = {};
pages.forEach(M => { counts[M.id] = M.secs.reduce((a, s) => a + s.items.filter(i => i.kind === 'q').length, 0); total += counts[M.id]; });
const body = {};
pages.forEach(M => { // pages first, so that every slip is known before the last page is drawn
  page = M; let hinted = false;
  const secsHtml = M.secs.map(s => {
    let h = '', open = false, first = true;
    for (const it of s.items) {
      where = it.at || M.key;
      if (it.kind === 'q') {
        if (first) { h += `<h3 class="qs-h">${L.q}</h3>`; if (!hinted) { h += `<p class="qs-hint">${L.hint}</p>`; hinted = true; } first = false; }
        if (!open) { h += '<div class="ql">'; open = true; }
        h += question(it, s.id);
      } else { if (open) { h += '</div>'; open = false; } if (it.kind === 'slip') slips.push([M, s.id, s.title.split(':')[0], it.lines.join(' ')]); h += block(it); }
    }
    if (open) h += '</div>';
    where = s.at;
    const from = M.n ? (s.src.length ? `${L.src}: ${srcText(s.src)}.` : M.src || Object.keys(S).length ? L.nosrc : '') : '';
    return `<section class="s" id="${s.id}"><h2>${inline(s.title)}</h2>${from ? `<p class="inpdf">${from}</p>` : ''}${h}</section>`;
  }).join('\n');
  const intro = M.items.map(i => { where = i.at || M.key; return i.kind === 'intro' ? (i.lines.length ? `<div class="lede">${prose(i.lines)}</div>` : '') : block(i); }).join('');
  where = M.key; body[M.id] = { secsHtml, intro, map: M.n ? srcMap(M) : '' };
});
const last = pages[pages.length - 1];
const pagesHtml = pages.map((M, i) => {
  page = M; where = M.key; const b = body[M.id], v = M.src && S[M.src].unit === 'time' ? S[M.src] : null;
  let extra = '', extraToc = '';
  if (M === last && slips.length) {
    extra = `<section class="s" id="slips"><h2>${L.slip}</h2><p>${L.slipP}</p><div class="tw" tabindex="0"><table><thead><tr><th scope="col">Where</th><th scope="col">What’s right</th></tr></thead><tbody>${slips.map(([p, id, t, x]) => { page = p; return `<tr><td>${esc(label(p))}<br><a href="#${id}">${inline(t)}</a></td><td>${inline(x)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
    extraToc = `<li><a href="#slips">${L.slip}</a></li>`; page = M;
  }
  const watch = v ? `<a class="watch" href="${attr(v.url)}" target="_blank" rel="noopener">${v.thumb ? `<img src="${imgData(v.thumb)}" alt="">` : ''}<span><b>Watch it on YouTube</b><span>${[v.channel, v.duration].filter(Boolean).map(esc).join(', ')}</span></span></a>` : '';
  const prev = pages[i - 1], next = pages[i + 1], hasQ = counts[M.id] > 0;
  return `<article class="page mod" id="${M.id}"${M.n ? ` data-c="${colour(M)}"` : ''} data-title="${attr(M.title)}" data-label="${attr(label(M))}"><div class="wrap">
<header class="modhead"><div class="title">${M.n ? `<span class="no"><span class="sr">${esc(L.unit)} </span>${M.n}</span>` : ''}<h1>${inline(M.title)}</h1></div>${trace}${M.tag ? `<p class="tag">${inline(M.tag)}</p>` : ''}${watch}<div class="acts">${hasQ ? `<span class="prog" data-count="${M.id}">${counts[M.id]} questions</span><button class="act" type="button" data-act="close">Hide all answers</button><button class="act" type="button" data-act="open">Show all answers</button>` : ''}<button class="act" type="button" data-act="print">Print this page</button></div></header>
<nav class="toc" aria-label="Topics on this page"><ol>${b.map && !codeMap ? `<li><a href="#map-${M.id}">${L.map}</a></li>` : ''}${M.secs.map(s => `<li><a href="#${s.id}">${inline(brief(s.title))}</a></li>`).join('')}${codeMap && b.map ? `<li><a href="#map-${M.id}">${L.map}</a></li>` : ''}${extraToc}</ol></nav>
<div class="body">${b.intro}
${codeMap ? b.secsHtml + b.map : b.map + b.secsHtml}${extra}</div>
<nav class="pager" aria-label="Next and previous">${prev ? `<a href="#${prev.id}">Back to ${esc(prev.title)}</a>` : '<a href="#home">Back to the start</a>'}${next ? `<a href="#${next.id}">Next: ${esc(next.title)}</a>` : '<a href="#home">Back to the start</a>'}</nav>
</div></article>`;
}).join('\n');

/* ---------- home ---------- */
where = 'home'; page = null;
const basics = pages.find(M => M.n === 0), firstReal = real[0] || pages[0];
const rows = real.map(M => { const v = M.src && S[M.src].unit === 'time' ? S[M.src] : null; return `<li><a class="pad" href="#${M.id}" data-c="${colour(M)}"><span class="led" aria-hidden="true"></span>${v && v.thumb ? `<img class="thumb" src="${imgData(v.thumb)}" alt="">` : ''}<span class="num" aria-hidden="true">${M.n}</span><span class="nm"><span class="sr">${esc(L.unit)} ${M.n}: </span>${esc(M.title)}</span><span class="ct"><span data-count="${M.id}">${counts[M.id] ? counts[M.id] + ' questions' : ''}</span>${v && v.duration ? `<span>${esc(v.duration)}</span>` : ''}</span></a></li>`; }).join('');
const HOW = cfg.how || {
  notes: ['**Start with the story.** Every topic begins with something from real life.', '**Look at the picture.** Then read the open example: what the question wants, how to start, then every step.', '**See a gold-edged button?** Click it. The basic you forgot pops up and you keep your place.', '**Try the folded questions on paper.** Tick one when you can do it alone, and that part’s light glows brighter.'],
  youtube: ['**Pick a video.** The notes follow it from start to finish.', '**Click any time** like 4:15 to jump to that moment on YouTube.', '**Answer the questions first,** then open them to check. Every tick makes that video’s light glow brighter.', '**In a hurry?** Read only the gold boxes.'],
  codebase: ['**Read part 1 first.** It tells you what the project does in plain words.', '**Follow the diagrams.** Each box is a real file or service.', '**The code shown is real.** It’s copied from the files, with line numbers, so you can open the same place in your editor.', '**Answer the questions** at the end of each part to see if it stuck.']
}[mode];
const home = `<article class="page home" id="home">
<div class="hero"><div class="hero-in">
<h1>${esc(TITLE)}</h1>
${cfg.subtitle ? `<p class="sub">${inline(cfg.subtitle)}</p>` : ''}
${rows ? `<ol class="chaps">${rows}</ol>` : ''}
<div class="hero-foot"><a class="btn solid" href="#${firstReal.id}">Start ${esc(firstReal.n ? label(firstReal) : 'here')}</a>${total ? '<button class="btn" type="button" data-lucky>Surprise me</button>' : ''}<button class="btn" type="button" data-find>Find something</button>${basics ? `<a class="btn" href="#${basics.id}">${esc(basics.short)}</a>` : ''}</div>
</div></div>
<div class="homebody">
<div><h2>How to use this</h2><ol class="moves">${HOW.map(x => `<li><div>${inline(x)}</div></li>`).join('')}</ol></div>
<div>${cfg.welcome ? chat(cfg.welcome) : ''}<h2>What’s inside</h2><ul class="pdfs">${pages.map(M => `<li><a href="#${M.id}">${M.n ? esc(label(M)) + ': ' : ''}${esc(M.title)}</a><span>${esc(M.secs.map(s => brief(s.title).replace(/[`*$]/g, '')).slice(0, 4).join(', '))}${M.secs.length > 4 ? ' and more' : ''}</span></li>`).join('')}</ul>${cfg.credit ? `<p class="credit">${inline(cfg.credit)}</p>` : ''}</div>
</div></article>`;

/* ---------- put the file together ---------- */
where = 'final';
const font = (fam, w, f) => `@font-face{font-family:'${fam}';font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${b64(path.join(NM, '@fontsource', f, 'files', `${f}-latin-${w}-normal.woff2`))}) format('woff2')}`;
const fonts = [font('Chakra Petch', 600, 'chakra-petch'), font('Chakra Petch', 700, 'chakra-petch'), font('Atkinson Next', 400, 'atkinson-hyperlegible-next'), font('Atkinson Next', 600, 'atkinson-hyperlegible-next'), font('Atkinson Next', 700, 'atkinson-hyperlegible-next'), font('Atkinson Mono', 400, 'atkinson-hyperlegible-mono')].join('\n');
const KD = path.join(NM, 'katex', 'dist'), keepF = /Main-(Regular|Bold|Italic|BoldItalic)|Math-(Italic|BoldItalic)|Size[1-4]|AMS-Regular/;
const kcss = !nMath ? '' : read(KD, 'katex.min.css').replace(/font-display:block/g, 'font-display:swap').replace(/@font-face\{[^}]*\}/g, f => {
  const m = f.match(/fonts\/(KaTeX_[A-Za-z0-9-]+)\.woff2/); if (!m || !keepF.test(m[1])) return '';
  return f.replace(/src:[^;}]*/, `src:url(data:font/woff2;base64,${b64(path.join(KD, 'fonts', m[1] + '.woff2'))}) format("woff2")`);
});
const kjs = !nMath ? '' : read(KD, 'katex.min.js').replace(/<\/script/gi, '<\\/script');
const key = 'notes-' + (cfg.file || TITLE).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const jcfg = { key, title: TITLE, doneWord: L.done, cheers: cfg.cheers || ['Done. Next one?', 'That one belongs to you now.', 'Nice. Keep going.', 'Easy for you.', 'One more brick in the wall.'], full: cfg.full || ['every question done.'], dares: cfg.dares || ['No peeking. Pen and paper first.', 'Two minutes. Go.', 'The question has chosen you.'] };
const safe = x => JSON.stringify(x).replace(/</g, '\\u003c');
const wfile = path.join(DIR, 'widgets.js');
const js = read(SKILL, 'assets', 'app.js').replace('__MACROS__', () => safe(MAC)).replace('__CFG__', () => safe(jcfg)).replace('/*WIDGETS*/', () => fs.existsSync(wfile) ? read(wfile) : '').replace(/<\/script/gi, '<\\/script');
const css = read(SKILL, 'assets', 'style.css') + (cfg.colors ? `\n:root{${Object.entries(cfg.colors).map(([k, v]) => `${k.startsWith('--') ? k : '--' + k}:${v}`).join(';')}}` : '')
  + (fs.existsSync(path.join(DIR, 'style.css')) ? '\n' + read(DIR, 'style.css') : '');
const ic = { find: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>', zap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>', moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>' };
const tabs = pages.map(M => `<a href="#${M.id}"${M.n ? ` data-c="${colour(M)}"` : ''}>${M.n ? `<b>${M.n}</b> ` : ''}${esc(M.short)}</a>`).join('');
const html = `<!DOCTYPE html>
<html lang="${attr(cfg.lang || 'en')}" data-theme="${cfg.start === 'light' ? 'light' : 'dark'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(TITLE)}</title>
<script>try{var s=JSON.parse(localStorage.getItem(${safe(key)})||'{}');if(s.theme)document.documentElement.dataset.theme=s.theme}catch(e){}</script>
<style>
${fonts}
${kcss}
${css}
</style>
</head>
<body>
<a class="skip" href="#main">Skip to the notes</a>
<div class="bar"><a class="brand" href="#home">${esc(cfg.brand || TITLE)}</a><nav class="tabs" aria-label="Pages">${tabs}</nav><div class="tools"><button class="tool" type="button" data-find aria-label="Find something">${ic.find}<span>Find</span></button>${total ? `<button class="tool" type="button" data-lucky aria-label="Surprise me with a question">${ic.zap}<span>Surprise me</span></button>` : ''}<button class="tool" type="button" id="theme" aria-label="Switch theme">${ic.moon}</button></div></div>
<main id="main" tabindex="-1" style="outline:0">
${home}
${pagesHtml}
</main>
<dialog id="finder" aria-labelledby="fh"><div class="fhead"><div class="row"><h2 id="fh">Find something</h2><button class="act" type="button" id="fclose">Close</button></div><div class="frow"><label><span class="sr">Search</span><input id="fq" type="search" placeholder="Type a word" autocomplete="off"></label><label><span class="sr">Where</span><select id="fsel"><option value="">Everywhere</option>${pages.map(M => `<option value="${M.id}">${esc(M.n ? `${M.n}. ${M.short}` : M.short)}</option>`).join('')}</select></label></div></div><ul class="flist" id="flist" tabindex="0"></ul></dialog>
<dialog id="fpop" aria-label="Basics"><div id="fpopb"></div><div class="fpopf"><a href="#home" id="fpopall">Open the full explanation</a><button class="act" type="button" id="fpopx">Close</button></div></dialog>
<dialog id="zoom" aria-label="Picture"><img alt=""><button class="act" type="button" id="zoomx">Close</button></dialog>
<div id="toast" role="status" aria-live="polite"></div>
${kjs ? `<script>${kjs}</script>\n` : ''}<script>${js}</script>
</body>
</html>`;

/* ---------- checks ---------- */
const plain = html.replace(/<script>[\s\S]*?<\/script>/g, '');
const ids = [...plain.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), set = new Set(ids);
ids.filter((x, i) => ids.indexOf(x) !== i).forEach(x => warn('two things share the id ' + x));
[...new Set([...plain.matchAll(/href="#([^"]+)"/g)].map(m => m[1]))].forEach(x => { if (!set.has(x)) warn('dead link #' + x); });
if (fs.existsSync(path.join(DIR, 'pics'))) fs.readdirSync(path.join(DIR, 'pics')).forEach(f => { if (!used.has(f)) console.log('-- picture not used:', f); });
const wj = new Set([...js.matchAll(/^(?:widget|toggler)\('(\w+)'/gm)].map(m => m[1])), wu = new Set([...html.matchAll(/data-w="(\w+)"/g)].map(m => m[1]));
wu.forEach(x => { if (!wj.has(x)) warn('@widget ' + x + ' is not in widgets.js'); });
fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`\n${path.resolve(OUT)}\n${pages.length} pages, ${total} questions, ${nMath} formulas, ${used.size} pictures, ${(html.length / 1e6).toFixed(2)} MB, ${errors} warning${errors === 1 ? '' : 's'}`);
process.exitCode = errors ? 2 : 0;
