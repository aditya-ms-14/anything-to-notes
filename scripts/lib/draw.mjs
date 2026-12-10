// Tiny circuit language -> SVG. Coordinates are grid units (1 unit = 64 px). One element per line:
//   R 0,0 2,0 4 Ω        two-terminal parts: R V I E F B C L D Z K P DV DT S X H Y
//   W 0,0 2,0 2,2        wire     N x,y A  node    O x,y a  terminal    G x,y ground    T x,y text
//   A x,y x,y i          arrow    M x,y i1 mesh loop   U x,y w,h text block   AR x,y x,y ... arrow line
//   OA x,y  Q x,y npn  J x,y n  MS x,y n   AND/OR/NOT/NAND/NOR/XOR/XNOR x,y
// options in braces at the end: {l} label on the other side, {2} contrast colour, {g} gold, {m} middle, {s}/{e} anchors, {ccw}
const U = 64, r = n => Math.round(n * 10) / 10;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const rich = s => esc(s).replace(/~\{([^}]+)\}|~(\w)/g, (_, a, b) => `<tspan text-decoration="overline">${a || b}</tspan>`)
  .replace(/_\{([^}]+)\}|_(\w+)/g, (_, a, b) => `<tspan dy="4" font-size="76%">${a || b}</tspan><tspan dy="-4">​</tspan>`);
const plain = s => s.replace(/[~_{}]/g, '');
const TWO = new Set('R V I E F B C L D Z K P DV DT S X H Y'.split(' '));
const GATES = { AND: 1, OR: 1, NOT: 1, NAND: 1, NOR: 1, XOR: 1, XNOR: 1, BUF: 1 };

export function ckt(lines, alt = 'Circuit diagram', warn = () => {}) {
  let body = '', top = '', bb = [1e9, 1e9, -1e9, -1e9];
  const ext = (x, y, p = 0) => { bb = [Math.min(bb[0], x - p), Math.min(bb[1], y - p), Math.max(bb[2], x + p), Math.max(bb[3], y + p)]; };
  const ends = [], segs = [];
  const text = (x, y, s, cls = 't', anchor = 'middle', size) => {
    const rows = s.split(' / '), w = Math.max(...rows.map(q => plain(q).length)) * (size || 15) * .53;
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    ext(x0, y - 14 - (rows.length - 1) * 9); ext(x0 + w, y + 6 + (rows.length - 1) * 9);
    top += rows.map((q, i) => `<text x="${r(x)}" y="${r(y + (i - (rows.length - 1) / 2) * 18)}" class="${cls}" text-anchor="${anchor}"${size ? ` style="font-size:${size}px"` : ''}>${rich(q)}</text>`).join('');
  };
  const line = (a, b, c = 'ck') => { body += `<line x1="${r(a[0])}" y1="${r(a[1])}" x2="${r(b[0])}" y2="${r(b[1])}" class="${c}"/>`; ext(...a, 3); ext(...b, 3); };
  const head = (a, b, c) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 10, w = .45; return `<polygon class="${c}" points="${r(b[0])},${r(b[1])} ${r(b[0] - L * Math.cos(t - w))},${r(b[1] - L * Math.sin(t - w))} ${r(b[0] - L * Math.cos(t + w))},${r(b[1] - L * Math.sin(t + w))}"/>`; };
  for (const raw of lines) {
    let l = raw.trim(); if (!l) continue;
    let opt = ''; l = l.replace(/\s+\{([a-z0-9 ]+)\}\s*$/, (_, o) => { opt = o; return ''; });
    const op = new Set(opt.split(' ').filter(Boolean));
    const m = l.match(/^([A-Z]+\+?)\s+((?:-?[\d.]+,-?[\d.]+\s*)+)(.*)$/); if (!m) { warn('ckt line: ' + raw); continue; }
    const k = m[1], P = m[2].trim().split(/\s+/).map(s => s.split(',').map(v => +v * U)), lab = m[3].trim();
    const tcls = op.has('2') ? 't2' : op.has('g') ? 'tgold' : op.has('m') ? 'tm' : 't', scls = op.has('2') ? 'c2k' : op.has('g') ? 'cgk' : 'cp';
    const anch = op.has('s') ? 'start' : op.has('e') ? 'end' : 'middle';
    if (k === 'W') {
      body += `<path class="${op.has('2') ? 'c2k' : op.has('g') ? 'cgk' : op.has('d') ? 'dash' : 'ck'}" d="M${P.map(p => r(p[0]) + ' ' + r(p[1])).join('L')}"/>`;
      P.forEach(p => ext(...p, 3)); for (let i = 1; i < P.length; i++) segs.push([P[i - 1], P[i]]);
      if (!op.has('d')) { ends.push(P[0], P[P.length - 1]); for (let i = 1; i < P.length - 1; i++) ends.push(P[i], P[i]); }
    } else if (TWO.has(k)) {
      const [a, b] = P; if (!b) { warn('needs two points: ' + raw); continue; }
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), t = Math.atan2(dy, dx), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, c = Math.cos(t), s = Math.sin(t);
      const hb = { R: 22, Y: 22, V: 18, I: 18, E: 20, F: 20, B: 5, C: 5, L: 24, D: 10, Z: 10, K: 10, P: 10, DV: 10, DT: 10, S: 18, X: 24, H: 20 }[k];
      line(a, [mx - hb * c, my - hb * s]); line([mx + hb * c, my + hb * s], b); ends.push(a, b);
      const g = h => { body += `<g transform="translate(${r(mx)} ${r(my)}) rotate(${r(t * 180 / Math.PI)})">${h}</g>`; };
      const at = (u, v = 0) => [mx + u * c - v * s, my + u * s + v * c];
      const pm = () => { const p = at(8.5), n = at(-8.5); top += `<text x="${r(p[0])}" y="${r(p[1] + 5)}" class="tk" text-anchor="middle">+</text><text x="${r(n[0])}" y="${r(n[1] + 5)}" class="tk" text-anchor="middle">−</text>`; };
      const dio = '<path class="cf" d="M-10 -10L10 0L-10 10Z"/>';
      if (k === 'R' || k === 'Y') g(`<path class="${scls}" d="M-22 0L-18 -8L-11 8L-4 -8L4 8L11 -8L18 8L22 0"/>` + (k === 'Y' ? '<path class="c2k" d="M-14 17L14 -17M14 -17L5 -14M14 -17L12 -8"/>' : ''));
      else if (k === 'V') { g(`<circle r="18" class="cs"/>`); pm(); }
      else if (k === 'I') g(`<circle r="18" class="cs"/><path class="ck" d="M-10 0L4 0"/><path class="ckf" d="M12 0L1 -6L1 6Z"/>`);
      else if (k === 'E') { g(`<path class="cs" d="M-20 0L0 -18L20 0L0 18Z"/>`); pm(); }
      else if (k === 'F') g(`<path class="cs" d="M-20 0L0 -18L20 0L0 18Z"/><path class="ck" d="M-9 0L3 0"/><path class="ckf" d="M11 0L0 -6L0 6Z"/>`);
      else if (k === 'B') g('<path class="cp" d="M5 -15L5 15"/><path class="cp" style="stroke-width:5" d="M-5 -8L-5 8"/>');
      else if (k === 'C') g('<path class="cp" d="M-5 -14L-5 14M5 -14L5 14"/>');
      else if (k === 'L') g('<path class="cp" d="M-24 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0a6 7 0 0 1 12 0"/>');
      else if (k === 'D') g(dio + '<path class="cp" d="M10 -11L10 11"/>');
      else if (k === 'Z') g(dio + '<path class="cp" d="M4 -14L10 -11L10 11L16 14"/>');
      else if (k === 'DV') g(dio + '<path class="cp" d="M10 -11L10 11M16 -11L16 11"/>');
      else if (k === 'DT') g(dio + '<path class="cp" d="M4 -11L10 -11L10 11L4 11"/>');
      else if (k === 'K') g(dio + '<path class="cp" d="M10 -11L10 11"/><path class="cgk" d="M2 -14L10 -26M10 -14L18 -26"/><path class="goldf" d="M12 -29L4.500 -24L10 -21ZM20 -29L12.500 -24L18 -21Z"/>');
      else if (k === 'P') g(dio + '<path class="cp" d="M10 -11L10 11"/><path class="cgk" d="M0 -28L-6 -17M9 -28L3 -17"/><path class="goldf" d="M-8 -13L-8 -21L-1 -18ZM1 -13L1 -21L8 -18Z"/>');
      else if (k === 'S') g('<circle cx="-18" r="3.500" class="ckd"/><circle cx="18" r="3.500" class="ckd"/><path class="cp" d="M-18 0L13 -15"/>');
      else if (k === 'X') g('<rect x="-24" y="-12" width="48" height="24" class="cs"/>');
      else if (k === 'H') { g('<circle r="20" class="cs"/>'); text(mx, my + 5, lab, 't'); ext(mx, my, 22); }
      ext(mx, my, 18);
      if (lab && k !== 'H') {
        const d = op.has('l') ? -1 : 1, off = k === 'K' || k === 'P' ? 34 : 24;
        if (Math.abs(dy) < 2) text(mx, d > 0 ? my - off : my + off + 11, lab, tcls);
        else if (Math.abs(dx) < 2) text(mx + d * (off + 2), my + 5, lab, tcls, d > 0 ? 'start' : 'end');
        else { let nx = -s, ny = c; if (ny > 0) { nx = -nx; ny = -ny; } nx *= d; ny *= d; text(mx + nx * 20, my + ny * 20 + 5, lab, tcls, nx > 0 ? 'start' : 'end'); }
      }
    } else if (k === 'N') {
      const [x, y] = P[0]; top += `<circle cx="${r(x)}" cy="${r(y)}" r="5" class="${op.has('2') ? 'd2' : 'nd'}"/>`; ext(x, y, 6);
      if (lab) { const d = op.has('b') ? [0, 24, 'middle'] : op.has('r') ? [10, 5, 'start'] : op.has('l') ? [-10, 5, 'end'] : [0, -13, 'middle']; text(x + d[0], y + d[1], lab, op.has('2') ? 't2' : 'tgold', d[2]); }
    } else if (k === 'O') {
      const [x, y] = P[0]; top += `<circle cx="${r(x)}" cy="${r(y)}" r="4.5" class="op"/>`; ext(x, y, 6);
      if (lab) { const d = op.has('l') ? [-11, 5, 'end'] : op.has('b') ? [0, 22, 'middle'] : op.has('t') ? [0, -12, 'middle'] : [11, 5, 'start']; text(x + d[0], y + d[1], lab, 't', d[2]); }
    } else if (k === 'G') {
      const [x, y] = P[0]; body += `<path class="ck" d="M${x} ${y}v10M${x - 14} ${y + 10}h28M${x - 9} ${y + 16}h18M${x - 4} ${y + 22}h8"/>`; ext(x, y); ext(x, y + 24, 14); ends.push(P[0]);
    } else if (k === 'T') text(P[0][0], P[0][1] + 5, lab, tcls, anch, op.has('b') ? 19 : 0);
    else if (k === 'A' || k === 'AR') {
      const cl = k === 'A' ? 'c2k' : (op.has('2') ? 'c2k' : op.has('g') ? 'cgk' : 'ck'), hf = k === 'A' ? 'c2f' : (op.has('2') ? 'c2f' : op.has('g') ? 'goldf' : 'ckf');
      body += `<path class="${cl}" d="M${P.map(p => r(p[0]) + ' ' + r(p[1])).join('L')}"/>` + head(P[P.length - 2], P[P.length - 1], hf); P.forEach(p => ext(...p, 6));
      if (op.has('w')) body += head(P[1], P[0], hf);
      if (lab) { const a = P[0], b = P[1], d = op.has('l') ? -1 : 1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, tc = k === 'A' ? 't2' : tcls; if (Math.abs(a[1] - b[1]) < 2) text(mx, d > 0 ? my - 10 : my + 22, lab, tc); else text(mx + d * 12, my + 5, lab, tc, d > 0 ? 'start' : 'end'); }
    } else if (k === 'M') {
      const [x, y] = P[0], R = 25, cc = op.has('ccw') ? -1 : 1, p = q => [x + cc * R * Math.cos(q), y + R * Math.sin(q)], a = p(-2.4), b = p(2.1), b0 = p(1.85);
      body += `<path class="c2k" d="M${r(a[0])} ${r(a[1])}A${R} ${R} 0 1 ${cc > 0 ? 1 : 0} ${r(b[0])} ${r(b[1])}"/>` + head(b0, [b[0] - cc * 3, b[1] - 2], 'c2f'); ext(x, y, R + 4); text(x, y + 5, lab, 't2');
    } else if (k === 'U') {
      const [x, y] = P[0], [w, h] = P[1]; body += `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${op.has('o') ? 14 : 4}" class="${op.has('g') ? 'blkg' : op.has('2') ? 'blk2' : 'blk'}"/>`; ext(x, y, 2); ext(x + w, y + h, 2); if (lab) text(x + w / 2, y + h / 2 + 5, lab, op.has('g') ? 'tblkg' : 't');
    } else if (k === 'OA' || k === 'OA+') {
      const [x, y] = P[0], pl = k === 'OA+'; body += `<path class="cs" d="M${x} ${y - .78 * U}L${x} ${y + .78 * U}L${x + 1.3 * U} ${y}Z"/>`; ext(x, y, .8 * U); ext(x + 1.3 * U, y);
      text(x + 13, y - .4 * U + 5, pl ? '+' : '−', 'tk'); text(x + 13, y + .4 * U + 5, pl ? '−' : '+', 'tk'); if (lab) text(x + 34, y + 5, lab, 'tm');
      ends.push([x, y - .4 * U], [x, y + .4 * U], [x + 1.3 * U, y]);
    } else if (k === 'Q') {
      const [x, y] = P[0], pnp = /pnp/.test(lab), f = op.has('flip') ? -1 : 1, q = [x + .35 * U, y], cx = x + .7 * U; ext(x, y, 4); ext(x + .5 * U, y, 34);
      body += `<circle cx="${r(x + .52 * U)}" cy="${y}" r="29" class="cs"/>`; line([x, y], q); body += `<path class="cp" style="stroke-width:4" d="M${r(q[0])} ${y - 16}V${y + 16}"/>`;
      line([q[0], y - 7 * f], [cx, y - 20 * f], 'cp'); line([cx, y - 20 * f], [cx, y - .8 * U * f]); line([q[0], y + 7 * f], [cx, y + 20 * f], 'cp'); line([cx, y + 20 * f], [cx, y + .8 * U * f]);
      body += pnp ? head([cx, y + 20 * f], [q[0] + 5, y + 10 * f], 'ckf') : head([q[0], y + 7 * f], [cx - 1, y + 19.500 * f], 'ckf'); ends.push([x, y], [cx, y - .8 * U], [cx, y + .8 * U]);
    } else if (k === 'J') {
      const [x, y] = P[0], p = /p/.test(lab), cx = x + .55 * U, dx = x + .8 * U; ext(x, y, 4); ext(dx, y, 8);
      body += `<path class="cp" style="stroke-width:4" d="M${cx} ${y - 22}V${y + 22}"/><path class="ck" d="M${cx} ${y - 16}H${dx}V${y - .8 * U}M${cx} ${y + 16}H${dx}V${y + .8 * U}M${x} ${y}H${cx}"/>` + (p ? head([cx, y], [cx - 18, y], 'ckf') : head([x, y], [cx - 3, y], 'ckf')); ext(dx, y - .8 * U); ext(dx, y + .8 * U);
    } else if (k === 'MS') {
      const [x, y] = P[0], p = /p/.test(lab), dep = /d/.test(lab), gx = x + .4 * U, cx = x + .55 * U, dx = x + .85 * U; ext(x, y, 4); ext(dx, y - .8 * U, 4); ext(dx, y + .8 * U, 4);
      body += `<path class="cp" d="M${gx} ${y - 18}V${y + 18}"/><path class="cp" style="stroke-width:4" d="${dep ? `M${cx} ${y - 24}V${y + 24}` : `M${cx} ${y - 24}V${y - 12}M${cx} ${y - 6}V${y + 6}M${cx} ${y + 12}V${y + 24}`}"/><path class="ck" d="M${x} ${y}H${gx}M${cx} ${y - 18}H${dx}V${y - .8 * U}M${cx} ${y + 18}H${dx}V${y + .8 * U}M${cx} ${y}H${dx}V${y + 18}"/>` + (p ? head([cx, y], [dx - 2, y], 'ckf') : head([dx, y], [cx + 4, y], 'ckf'));
    } else if (GATES[k]) {
      const [x, y] = P[0], inv = /^N/.test(k), b = k.replace(/^(N|X)(?=AND|OR|NOR)/, '');
      let h = '';
      const A = k === 'AND' || k === 'NAND', X = k === 'XOR' || k === 'XNOR', O = k === 'OR' || k === 'NOR' || X;
      const bub = k === 'NAND' || k === 'NOR' || k === 'XNOR' || k === 'NOT';
      if (A) h = '<path class="cs" d="M12 -22H30A22 22 0 0 1 30 22H12Z"/>';
      else if (O) h = '<path class="cs" d="M10 -22Q20 0 10 22Q36 22 52 0Q36 -22 10 -22Z"/>' + (X ? '<path class="cp" d="M4 -22Q14 0 4 22"/>' : '');
      else h = '<path class="cs" d="M14 -17L14 17L44 0Z"/>';
      const tip = A ? 52 : O ? 52 : 44;
      if (bub) h += `<circle cx="${tip + 4}" cy="0" r="4" class="cs"/>`;
      h += `<path class="ck" d="M${tip + (bub ? 8 : 0)} 0H64"/>`;
      const n3 = op.has('3'), ins = k === 'NOT' || k === 'BUF' ? [0] : n3 ? [-16, 0, 16] : [-16, 16];
      h += ins.map(v => `<path class="ck" d="M0 ${v}H${A ? 12 : O ? (v ? (X ? 8 : 13) : 15) : 14}"/>`).join('');
      body += `<g transform="translate(${r(x)} ${r(y)})">${h}</g>`; ext(x, y, 24); ext(x + 64, y); if (lab) text(x + 30, y - 30, lab, tcls);
    } else warn('ckt part ' + k);
  }
  // junction dots: three or more wire ends meeting, or an end landing on the middle of a wire
  const cnt = {}; ends.forEach(p => { const key = r(p[0]) + ',' + r(p[1]); cnt[key] = (cnt[key] || 0) + 1; });
  for (const key in cnt) {
    const [x, y] = key.split(',').map(Number); let n = cnt[key];
    segs.forEach(([a, b]) => { const on = (Math.abs(a[0] - b[0]) < .1 && Math.abs(x - a[0]) < .1 && y > Math.min(a[1], b[1]) + 1 && y < Math.max(a[1], b[1]) - 1) || (Math.abs(a[1] - b[1]) < .1 && Math.abs(y - a[1]) < .1 && x > Math.min(a[0], b[0]) + 1 && x < Math.max(a[0], b[0]) - 1); if (on) n += 2; });
    if (n >= 3) top += `<circle cx="${x}" cy="${y}" r="4" class="ckd"/>`;
  }
  const p = 10, w = bb[2] - bb[0] + 2 * p, h = bb[3] - bb[1] + 2 * p;
  return `<svg viewBox="${r(bb[0] - p)} ${r(bb[1] - p)} ${r(w)} ${r(h)}" style="max-width:${Math.min(660, Math.round(w))}px" role="img" aria-label="${esc(alt).replace(/"/g, '')}">${body}${top}</svg>`;
}

/* digital timing diagram: each line is "NAME 0101..." */
export function wave(lines, alt = 'Timing diagram') {
  const n = Math.max(...lines.map(l => l.trim().split(/\s+/)[1].length)), cw = Math.min(40, 560 / n), lw = 58, rh = 46; let o = '';
  for (let i = 0; i <= n; i++) o += `<line x1="${r(lw + i * cw)}" y1="4" x2="${r(lw + i * cw)}" y2="${lines.length * rh + 6}" class="grid"/>`;
  lines.forEach((l, j) => {
    const [nm, bits] = l.trim().split(/\s+/), y = b => j * rh + (b === '1' ? 14 : 40); let d = '';
    [...bits].forEach((b, i) => { const x = lw + i * cw; d += (i ? 'L' : 'M') + `${r(x)} ${y(b)}L${r(x + cw)} ${y(b)}`; });
    o += `<text x="${lw - 10}" y="${j * rh + 33}" class="t" text-anchor="end">${rich(nm)}</text><path d="${d}" class="${j === lines.length - 1 ? 'c2' : 'c1'}"/>`;
  });
  return `<svg viewBox="0 0 ${r(lw + n * cw + 8)} ${lines.length * rh + 10}" style="max-width:${r(lw + n * cw + 8)}px" role="img" aria-label="${alt}">${o}</svg>`;
}

/* boxes and arrows, laid out automatically. One line per arrow:
     Browser -> Server : sends the question
     Server -> Database -> Server
     Server {g}            a box on its own line sets its colour: {g} gold, {2} outline
     {lr}                  left to right instead of top to bottom                                  */
export function flow(lines, alt = 'Diagram', warn = () => {}) {
  const N = new Map(), E = []; let lr = false;
  const node = s => {
    let g = ''; s = s.trim().replace(/\s*\{([g2])\}$/, (_, o) => { g = o; return ''; });
    if (!N.has(s)) {
      const rows = []; s.split(' / ').forEach(p => { let b = ''; p.split(' ').forEach(w => { if (b && (b + ' ' + w).length > 20) { rows.push(b); b = w; } else b = b ? b + ' ' + w : w; }); rows.push(b); });
      N.set(s, { id: s, rows, w: Math.max(96, Math.max(...rows.map(q => q.length)) * 8.4 + 34), h: rows.length * 20 + 26, g: '' });
    }
    if (g) N.get(s).g = g; return s;
  };
  for (const raw of lines) {
    const l = raw.trim(); if (!l) continue;
    if (l === '{lr}') { lr = true; continue; }
    const ps = l.split(/\s*->\s*/); if (ps.length === 1) { node(l); continue; }
    let lab = ''; const z = ps.length - 1; ps[z] = ps[z].replace(/\s+:\s+(.+)$/, (_, x) => { lab = x; return ''; });
    for (let i = 0; i < z; i++) E.push({ a: node(ps[i]), b: node(ps[i + 1]), lab: i === z - 1 ? lab : '' });
  }
  if (!N.size) { warn('empty flow'); return ''; }
  // turn loops around so the layout has a direction, and remember to draw them backwards
  const out = {}; E.forEach(e => (out[e.a] ||= []).push(e));
  const st = {}; const dfs = u => { st[u] = 1; (out[u] || []).forEach(e => { if (st[e.b] === 1) e.rev = true; else if (!st[e.b]) dfs(e.b); }); st[u] = 2; };
  [...N.keys()].forEach(u => { if (!st[u]) dfs(u); });
  E.forEach(e => { if (e.rev) [e.a, e.b] = [e.b, e.a]; });
  const D = E.filter(e => e.a !== e.b), rk = {}; [...N.keys()].forEach(u => { rk[u] = 0; });
  for (let i = 0; i < N.size; i++) { let ch = false; D.forEach(e => { if (rk[e.b] < rk[e.a] + 1) { rk[e.b] = rk[e.a] + 1; ch = true; } }); if (!ch) break; }
  const R = []; [...N.values()].forEach(n => { n.r = rk[n.id]; (R[n.r] ||= []).push(n); n.nb = []; });
  let dn = 0; const same = {};
  D.forEach(e => {
    const A = N.get(e.a), B = N.get(e.b); e.pts = [A]; let p = A;
    for (let q = A.r + 1; q < B.r; q++) { const d = { id: '#' + dn++, dummy: true, w: 30, h: 30, r: q, nb: [] }; R[q].push(d); p.nb.push(d); d.nb.push(p); e.pts.push(d); p = d; }
    p.nb.push(B); B.nb.push(p); e.pts.push(B);
    const k = e.a + '>' + e.b; e.k = same[k] = (same[k] ?? -1) + 1;
  });
  const most = Math.max(0, ...E.map(e => e.lab.length)), cs = n => lr ? n.h : n.w, ms = n => lr ? n.w : n.h, GAP = lr ? 34 : Math.min(110, 34 + most * 2.6);
  R.forEach(row => row.forEach((n, i) => { n.o = i; }));
  for (let t = 0; t < 8; t++) (t % 2 ? [...R].reverse() : R).forEach(row => {
    const dir = t % 2 ? 1 : -1, b = n => { const v = n.nb.filter(m => m.r === n.r + dir); return v.length ? v.reduce((a, m) => a + m.o, 0) / v.length : n.o; };
    row.map(n => [b(n), n.o, n]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).forEach(([, , n], i) => { n.o = i; }); row.sort((x, y) => x.o - y.o);
  });
  R.forEach(row => { let x = 0; row.forEach(n => { n.c = x + cs(n) / 2; x += cs(n) + GAP; }); const w = (x - GAP) / 2; row.forEach(n => { n.c -= w; }); });
  for (let t = 0; t < 12; t++) (t % 2 ? [...R].reverse() : R).forEach(row => {
    row.forEach(n => { n.d = n.nb.length ? n.nb.reduce((a, m) => a + m.c, 0) / n.nb.length : n.c; });
    for (let i = 0; i < row.length; i++) { const p = row[i - 1], n = row[i]; n.x = p ? Math.max(n.d, p.x + cs(p) / 2 + GAP + cs(n) / 2) : n.d; }
    const off = row.reduce((a, n) => a + n.x - n.d, 0) / row.length; row.forEach(n => { n.c = n.x - off; });
  });
  const gap = lr ? (E.some(e => e.lab) ? Math.max(70, ...E.map(e => e.lab.length * 7.4 + 30)) : 56) : most ? 84 : 46;
  let m = 0; R.forEach(row => { const t = Math.max(...row.map(ms)); row.forEach(n => { n.m = m + t / 2; }); m += t + gap; });
  const pt = (c, mm) => lr ? [mm, c] : [c, mm]; let bb = [1e9, 1e9, -1e9, -1e9], o = '', top = ''; const labs = [];
  const ext = (x, y) => { bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)]; };
  D.forEach(e => {
    const sh = e.k ? (e.k % 2 ? 1 : -1) * Math.ceil(e.k / 2) * 30 : 0, L = e.pts.length - 1; let d = '', mid;
    for (let i = 0; i < L; i++) {
      const a = e.pts[i], b = e.pts[i + 1], s = pt(a.c + sh, a.m + (a.dummy ? 0 : ms(a) / 2 + (e.rev && !i ? 9 : 0))), t = pt(b.c + sh, b.m - (b.dummy ? 0 : ms(b) / 2 + (e.rev || i < L - 1 ? 0 : 9)));
      const h = (lr ? t[0] - s[0] : t[1] - s[1]) / 2, c1 = lr ? [s[0] + h, s[1]] : [s[0], s[1] + h], c2 = lr ? [t[0] - h, t[1]] : [t[0], t[1] - h];
      d += (i ? 'L' : 'M') + `${r(s[0])} ${r(s[1])}C${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(t[0])} ${r(t[1])}`;
      if (i === Math.floor((L - 1) / 2)) mid = [s, c1, c2, t];
      [s, t].forEach(q => ext(...q));
      if ((e.rev && !i) || (!e.rev && i === L - 1)) { const q = e.rev ? s : t, f = e.rev ? -1 : 1; top += `<polygon class="${e.rev ? 'c2f' : 'ckf'}" points="${lr ? `${r(q[0] + 9 * f)},${r(q[1])} ${r(q[0])},${r(q[1] - 5)} ${r(q[0])},${r(q[1] + 5)}` : `${r(q[0])},${r(q[1] + 9 * f)} ${r(q[0] - 5)},${r(q[1])} ${r(q[0] + 5)},${r(q[1])}`}"/>`; }
    }
    o += `<path class="${e.rev ? 'c2k' : 'ck'}" d="${d}"/>`;
    if (e.lab) labs.push({ t: e.lab, w: e.lab.length * 3.9 + 5, c: mid });
  });
  // slide each label along its arrow to wherever it overlaps the others least
  const at = (c, u) => [0, 1].map(k => (1 - u) ** 3 * c[0][k] + 3 * (1 - u) ** 2 * u * c[1][k] + 3 * (1 - u) * u * u * c[2][k] + u ** 3 * c[3][k]), put = [];
  labs.forEach(l => {
    let best = null;
    for (const u of lr ? [.5] : [.5, .36, .64, .25, .75]) {
      const [x, y] = at(l.c, u), hit = put.reduce((a, q) => a + Math.max(0, l.w + q.w - Math.abs(x - q.x)) * Math.max(0, 19 - Math.abs(y - q.y)), 0);
      if (!best || hit < best.hit) best = { x, y, w: l.w, hit };
    }
    put.push(best); ext(best.x - l.w, best.y); ext(best.x + l.w, best.y);
    top += `<text x="${r(best.x)}" y="${r(best.y + 5 + (lr ? -12 : 0))}" class="halo" text-anchor="middle">${rich(l.t)}</text>`;
  });
  N.forEach(n => {
    const [x, y] = pt(n.c, n.m); ext(x - n.w / 2, y - n.h / 2); ext(x + n.w / 2, y + n.h / 2);
    o += `<rect x="${r(x - n.w / 2)}" y="${r(y - n.h / 2)}" width="${r(n.w)}" height="${n.h}" rx="8" class="${n.g === 'g' ? 'blkg' : n.g === '2' ? 'blk2' : 'blk'}"/>`;
    top += n.rows.map((q, i) => `<text x="${r(x)}" y="${r(y + 5 + (i - (n.rows.length - 1) / 2) * 20)}" class="${n.g === 'g' ? 'tblkg' : 't'}" text-anchor="middle">${esc(q)}</text>`).join('');
  });
  const w = bb[2] - bb[0] + 20, h = bb[3] - bb[1] + 20;
  return `<svg viewBox="${r(bb[0] - 10)} ${r(bb[1] - 10)} ${r(w)} ${r(h)}" style="max-width:${Math.round(w)}px" role="img" aria-label="${esc(alt).replace(/"/g, '')}">${o}${top}</svg>`;
}
