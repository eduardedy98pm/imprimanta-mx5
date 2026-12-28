// Tipurile de elemente și desenarea lor în puncte de imprimantă (8 puncte = 1 mm).
import { toGray, adjust, dither } from './raster.js';
import { subst, hasVars } from './vars.js';
import { drawCode, CODES } from './codes.js';
import { GENS } from './generators.js';
import { ICONS } from './icons-data.js';

export const MM = 8;
export const FONTS = ['Onest', 'Oswald', 'Anton', 'Bungee', 'Rubik Mono One', 'Dela Gothic One', 'Roboto Slab', 'Playfair Display', 'Comfortaa', 'Caveat', 'Pacifico', 'Lobster', 'Amatic SC', 'JetBrains Mono', 'VT323'];
export const customFonts = [];
export const newId = () => Math.random().toString(36).slice(2, 10);

export const DEF = {
  text: { name: 'Text', icon: 'type', w: 368, h: 60, text: 'Text nou', font: 'Onest', size: 48, bold: true, italic: false, underline: false, strike: false, upper: false, align: 'center', valign: 'middle', lh: 1.15, ls: 0, autoH: true, fit: false, fx: 'none', tone: 100, arc: 0, pad: 0, border: 0, radius: 0 },
  code: { name: 'Cod', icon: 'qr-code', w: 200, h: 200, kind: 'qrcode', text: 'https://exemplu.ro', ec: 'M', quiet: 1, style: 'square', showText: true },
  image: { name: 'Imagine', icon: 'image', w: 368, h: 276, src: '', dither: 'floyd', threshold: 128, brightness: 10, contrast: 10, gamma: 1.2, sharpen: 20, levels: true, invert: false, effect: 'none', fit: 'contain', cx: 50, cy: 50, zoom: 100, flipX: false, flipY: false, opaque: false, radius: 0 },
  shape: { name: 'Formă', icon: 'shapes', w: 160, h: 120, shape: 'rect', stroke: 4, dash: 'solid', fill: 'none', tone: 30, radius: 0 },
  line: { name: 'Linie', icon: 'minus', w: 368, h: 24, style: 'solid', stroke: 4 },
  icon: { name: 'Pictogramă', icon: 'sticker', w: 120, h: 120, icon: 'heart', stroke: 2, solid: false, white: false },
  emoji: { name: 'Emoji', icon: 'sticker', w: 140, h: 140, text: '🐱', dither: 'floyd', brightness: -35, contrast: 15 },
  table: { name: 'Tabel', icon: 'table', w: 368, h: 120, text: 'Produs | Cant.\nCafea | 2\nLapte | 1', font: 'Onest', size: 26, header: true, lines: 'all', align: 'left', cols: '', pad: 6 },
  frame: { name: 'Chenar', icon: 'frame', w: 368, h: 200, style: 'round', stroke: 4, inset: 1, page: true },
  draw: { name: 'Desen', icon: 'pencil', w: 100, h: 100, strokes: [], sw: 100, sh: 100, stroke: 5 },
  gen: { name: 'Generator', icon: 'wand-sparkles', w: 368, h: 330, gen: 'calendar', params: {} },
};
export function make(type, over = {}) {
  const el = { id: newId(), type, x: 8, y: 8, rot: 0, hidden: false, locked: false, ...structuredClone({ ...DEF[type], name: undefined, icon: DEF[type].icon && type === 'icon' ? 'heart' : undefined }), ...over };
  for (const k in el) if (el[k] === undefined) delete el[k];
  return el;
}
export function titleOf(el) {
  if (el.type === 'text') return el.text.split('\n')[0].slice(0, 28) || 'Text gol';
  if (el.type === 'code') return CODES[el.kind].label;
  if (el.type === 'gen') return GENS[el.gen].label;
  return DEF[el.type].name;
}
/** Se păstrează proporțiile la redimensionarea din colț? */
export const keepsRatio = el => ['image', 'icon', 'emoji', 'draw'].includes(el.type) || (el.type === 'code' && CODES[el.kind].d2) || (el.type === 'gen' && GENS[el.gen].ratio);

// ---------- resurse asincrone ----------
const imgs = new Map(), srcIds = new Map();
const srcId = s => { if (!srcIds.has(s)) srcIds.set(s, 'i' + srcIds.size); return srcIds.get(s); };
export async function loadImage(src) {
  if (imgs.has(src)) return imgs.get(src);
  const p = (async () => { const im = new Image(); im.src = src; await im.decode(); return im; })(); imgs.set(src, p);
  try { const im = await p; imgs.set(src, im); return im; } catch { imgs.set(src, null); return null; }
}
const loaded = new Set();
const needFonts = el => el.type === 'text' ? [[el.bold ? 700 : 400, el.font]] : el.type === 'table' ? [[700, el.font], [400, el.font]] : el.type === 'code' ? [[700, 'JetBrains Mono']] : el.type === 'gen' ? [[400, 'Onest'], [700, 'Onest'], [400, 'JetBrains Mono'], [700, 'JetBrains Mono'], [400, 'Anton']] : [];
export async function prepare(els) {
  const jobs = [];
  for (const el of els) {
    if (el.type === 'image' && el.src && !(imgs.get(el.src) instanceof Image)) jobs.push(loadImage(el.src));
    for (const [w, f] of needFonts(el)) { const k = w + f; if (!loaded.has(k)) jobs.push(document.fonts.load(`${w} 20px "${f}"`, 'aășțĂȘȚ').then(() => loaded.add(k), () => loaded.add(k))); }
  }
  if (jobs.length) await Promise.all(jobs);
}

// ---------- text ----------
const mc = document.createElement('canvas').getContext('2d');
const fontOf = (el, size = el.size) => `${el.italic ? 'italic ' : ''}${el.bold ? 700 : 400} ${size}px "${el.font}", "Onest", sans-serif`;
function wrap(c, text, w) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(/(?<= )/)) {
      if (c.measureText((line + word).trimEnd()).width <= w) { line += word; continue; }
      if (line) { out.push(line.trimEnd()); line = ''; }
      while (c.measureText(word.trimEnd()).width > w && word.length > 1) { let n = word.length - 1; while (n > 1 && c.measureText(word.slice(0, n)).width > w) n--; out.push(word.slice(0, n)); word = word.slice(n); }
      line = word;
    }
    out.push(line.trimEnd());
  }
  return out;
}
export function layoutText(el, vars, w = el.w, h = el.h) {
  let text = subst(el.text, vars); if (el.upper) text = text.toLocaleUpperCase('ro');
  const inner = Math.max(8, w - 2 * (el.pad + el.border)), at = size => { mc.font = fontOf(el, size); mc.letterSpacing = el.ls + 'px'; const lines = el.arc ? [text.replace(/\n/g, ' ')] : wrap(mc, text, inner); return { size, lines, height: Math.ceil(lines.length * size * el.lh) + 2 * (el.pad + el.border) }; };
  if (!el.fit) return at(el.size);
  let a = 6, b = 800; // mărimea cea mai mare care încape fără să rupă cuvinte
  const ok = s => { const l = at(s); if (l.height > h) return false; mc.font = fontOf(el, s); return text.split(/\s+/).every(x => mc.measureText(x).width <= inner); };
  while (b - a > 1) { const m = (a + b) >> 1; if (ok(m)) a = m; else b = m; }
  return at(a);
}
const grayOf = t => { const v = Math.round(255 * (1 - t / 100)); return `rgb(${v},${v},${v})`; };
function drawText(c, el, vars, w, h) {
  const L = layoutText(el, vars, w, h), p = el.pad + el.border; let ink = grayOf(el.tone);
  if (el.fx === 'invert' || el.border) {
    c.beginPath(); c.roundRect(0, 0, w, h, el.radius); if (el.fx === 'invert') { c.fillStyle = ink; c.fill(); ink = '#fff'; }
    if (el.border) { c.beginPath(); c.lineWidth = el.border; c.strokeStyle = '#000'; c.roundRect(el.border / 2, el.border / 2, w - el.border, h - el.border, Math.max(0, el.radius - el.border / 2)); c.stroke(); }
  }
  c.font = fontOf(el, L.size); c.letterSpacing = el.ls + 'px'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const put = (s, x, y) => {
    if (el.fx === 'outline') { c.lineWidth = Math.max(3, L.size * .09); c.strokeStyle = ink; c.strokeText(s, x, y); c.fillStyle = '#fff'; c.fillText(s, x, y); return; }
    if (el.fx === 'shadow') { const d = Math.max(2, Math.round(L.size * .07)); c.fillStyle = ink; for (let i = 1; i <= d; i++) c.fillText(s, x + i, y + i); c.lineWidth = 3; c.strokeStyle = ink; c.strokeText(s, x, y); c.fillStyle = '#fff'; c.fillText(s, x, y); return; }
    c.fillStyle = ink; c.fillText(s, x, y);
  };
  if (el.arc) { // text pe arc: unghiul total în grade
    const s = L.lines[0], tot = c.measureText(s).width, ang = el.arc * Math.PI / 180, R = tot / ang, chord = 2 * Math.abs(R) * Math.sin(Math.min(Math.PI, Math.abs(ang)) / 2), k = Math.min(1, (w - 2 * p) / (chord + L.size)), sag = Math.abs(R) * (1 - Math.cos(Math.min(Math.PI, Math.abs(ang) / 2)));
    c.save(); c.translate(w / 2, h / 2); c.scale(k, k); c.translate(0, Math.sign(R) * (Math.abs(R) - sag / 2)); c.textAlign = 'center'; let acc = 0;
    for (const ch of s) { const cw = c.measureText(ch).width, a = (acc + cw / 2 - tot / 2) / R; c.save(); c.rotate(a); put(ch, 0, -R); c.restore(); acc += cw; }
    c.restore(); return;
  }
  const lh = L.size * el.lh, tH = L.lines.length * lh, free = h - 2 * p - tH, y0 = p + (el.autoH && !el.fit ? 0 : el.valign === 'top' ? 0 : el.valign === 'bottom' ? free : free / 2);
  c.textAlign = 'left';
  L.lines.forEach((s, i) => {
    const tw = c.measureText(s).width, x = Math.round(el.align === 'left' ? p : el.align === 'right' ? w - p - tw : (w - tw) / 2), y = Math.round(y0 + lh * (i + .5) + L.size * .04); put(s, x, y);
    const t = Math.max(2, Math.round(L.size / 14)); c.fillStyle = ink; if (el.underline && s) c.fillRect(x, Math.round(y + L.size * .42), tw, t); if (el.strike && s) c.fillRect(x, Math.round(y), tw, t);
  });
}

// ---------- tabel ----------
function layoutTable(el, vars) {
  const rows = subst(el.text, vars).split('\n').map(r => r.split('|').map(s => s.trim())), n = Math.max(...rows.map(r => r.length)), c = mc; c.letterSpacing = '0px';
  let ws = el.cols.split(/[,; ]+/).map(Number).filter(x => x > 0); if (ws.length !== n) ws = Array.from({ length: n }, (_, i) => Math.max(...rows.map((r, k) => { c.font = `${el.header && !k ? 700 : 400} ${el.size}px "${el.font}"`; return c.measureText(r[i] || '').width; }), 16) + 2 * el.pad);
  const s = ws.reduce((a, b) => a + b, 0); ws = ws.map(x => x / s * el.w);
  const cells = rows.map((r, k) => { c.font = `${el.header && !k ? 700 : 400} ${el.size}px "${el.font}"`; return ws.map((w, i) => wrap(c, r[i] || '', Math.max(8, w - 2 * el.pad))); });
  const hs = cells.map(r => Math.ceil(Math.max(...r.map(x => x.length)) * el.size * 1.2 + 2 * el.pad));
  return { ws, hs, cells, height: hs.reduce((a, b) => a + b, 0) + 2 };
}
function drawTable(c, el, vars) {
  const L = layoutTable(el, vars), W = el.w; let y = 0; c.fillStyle = '#000'; c.textBaseline = 'middle';
  L.cells.forEach((r, k) => {
    const hd = el.header && !k; if (hd && el.lines !== 'none') { c.fillRect(0, 0, W, L.hs[0]); c.fillStyle = '#fff'; } c.font = `${hd ? 700 : 400} ${el.size}px "${el.font}"`; let x = 0;
    r.forEach((ls, i) => { c.textAlign = el.align; const tx = el.align === 'left' ? x + el.pad : el.align === 'right' ? x + L.ws[i] - el.pad : x + L.ws[i] / 2, top = y + (L.hs[k] - ls.length * el.size * 1.2) / 2; ls.forEach((s, j) => c.fillText(s, Math.round(tx), Math.round(top + el.size * 1.2 * (j + .53)))); x += L.ws[i]; });
    c.fillStyle = '#000'; y += L.hs[k]; if (el.lines === 'rows' || el.lines === 'all') c.fillRect(0, Math.round(y) - (k === L.cells.length - 1 && el.lines === 'all' ? 0 : 1), W, 2);
  });
  if (el.lines === 'all') { let x = 0; c.fillRect(0, 0, W, 2); c.fillRect(0, 0, 2, y); L.ws.forEach(w => { x += w; c.fillRect(Math.round(x) - 2, el.header ? L.hs[0] : 0, 2, y - (el.header ? L.hs[0] : 0)); }); }
}

// ---------- forme ----------
export const SHAPES = { rect: 'Dreptunghi', ellipse: 'Elipsă', triangle: 'Triunghi', diamond: 'Romb', pentagon: 'Pentagon', hexagon: 'Hexagon', star: 'Stea', heart: 'Inimă', arrow: 'Săgeată', bubble: 'Bulă de dialog', burst: 'Explozie', tag: 'Etichetă', ribbon: 'Panglică', cat: 'Pisică' };
export function shapePath(s, x, y, w, h, r = 0) {
  const p = new Path2D(), X = a => x + a * w, Y = a => y + a * h, poly = a => { a.forEach(([u, v], i) => p[i ? 'lineTo' : 'moveTo'](X(u), Y(v))); p.closePath(); }, ring = (n, k = 1, o = -Math.PI / 2) => poly(Array.from({ length: k === 1 ? n : 2 * n }, (_, i) => { const a = o + i * Math.PI * (k === 1 ? 2 : 1) / n, q = i & 1 && k !== 1 ? k / 2 : .5; return [.5 + q * Math.cos(a), .5 + q * Math.sin(a)]; }));
  if (s === 'rect') p.roundRect(x, y, w, h, r); else if (s === 'ellipse') p.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
  else if (s === 'triangle') poly([[.5, 0], [1, 1], [0, 1]]); else if (s === 'diamond') poly([[.5, 0], [1, .5], [.5, 1], [0, .5]]);
  else if (s === 'pentagon') ring(5); else if (s === 'hexagon') ring(6, 1, 0); else if (s === 'star') ring(5, .42); else if (s === 'burst') ring(14, .76);
  else if (s === 'arrow') poly([[0, .3], [.6, .3], [.6, 0], [1, .5], [.6, 1], [.6, .7], [0, .7]]); else if (s === 'ribbon') poly([[0, 0], [1, 0], [.9, .5], [1, 1], [0, 1], [.1, .5]]);
  else if (s === 'heart') { p.moveTo(X(.5), Y(1)); p.bezierCurveTo(X(-.15), Y(.55), X(-.02), Y(0), X(.27), Y(0)); p.bezierCurveTo(X(.4), Y(0), X(.48), Y(.1), X(.5), Y(.2)); p.bezierCurveTo(X(.52), Y(.1), X(.6), Y(0), X(.73), Y(0)); p.bezierCurveTo(X(1.02), Y(0), X(1.15), Y(.55), X(.5), Y(1)); p.closePath(); }
  else if (s === 'bubble') { const q = Math.min(w, h) * .18, b = y + h * .8; p.moveTo(x + q, y); p.arcTo(x + w, y, x + w, b, q); p.arcTo(x + w, b, x, b, q); p.lineTo(X(.42), b); p.lineTo(X(.22), y + h); p.lineTo(X(.24), b); p.arcTo(x, b, x, y, q); p.arcTo(x, y, x + w, y, q); p.closePath(); }
  else if (s === 'tag') { poly([[.2, 0], [1, 0], [1, 1], [.2, 1], [0, .5]]); const q = Math.min(w, h) * .06; p.moveTo(X(.2) + q, Y(.5)); p.arc(X(.2), Y(.5), q, 0, 2 * Math.PI); }
  else if (s === 'cat') { p.moveTo(X(.1), Y(.02)); p.lineTo(X(.34), Y(.2)); p.quadraticCurveTo(X(.5), Y(.16), X(.66), Y(.2)); p.lineTo(X(.9), Y(.02)); p.bezierCurveTo(X(.96), Y(.3), X(1), Y(.4), X(1), Y(.58)); p.bezierCurveTo(X(1), Y(.86), X(.78), Y(1), X(.5), Y(1)); p.bezierCurveTo(X(.22), Y(1), X(0), Y(.86), X(0), Y(.58)); p.bezierCurveTo(X(0), Y(.4), X(.04), Y(.3), X(.1), Y(.02)); p.closePath(); }
  return p;
}
export const FILLS = { none: 'Gol', solid: 'Plin', gray: 'Gri (tramă)', diag: 'Diagonale', cross: 'Hașură', dots: 'Puncte', check: 'Tablă de șah', white: 'Alb (acoperă)' };
function patternFill(c, kind) {
  const t = document.createElement('canvas'); t.width = t.height = 8; const g = t.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (kind === 'diag' ? (x + y) % 8 < 2 : kind === 'cross' ? (x + y) % 8 < 1 || (x - y + 8) % 8 < 1 : kind === 'dots' ? (x % 8 - 3.5) ** 2 + (y % 8 - 3.5) ** 2 < 4 : (x < 4) === (y < 4)) g.fillRect(x, y, 1, 1);
  return c.createPattern(t, 'repeat');
}
const setDash = (c, d, s) => c.setLineDash(d === 'dash' ? [s * 3, s * 2] : d === 'dot' ? [0.01, s * 2] : []);
function drawShape(c, el, w, h) {
  const s = el.stroke, p = shapePath(el.shape, s / 2, s / 2, w - s, h - s, el.radius);
  if (el.fill !== 'none') { c.fillStyle = el.fill === 'solid' ? '#000' : el.fill === 'white' ? '#fff' : el.fill === 'gray' ? grayOf(el.tone) : patternFill(c, el.fill); c.fill(p, 'evenodd'); }
  if (s) { c.lineWidth = s; c.lineJoin = 'round'; c.lineCap = el.dash === 'dot' ? 'round' : 'butt'; setDash(c, el.dash, s); c.stroke(p); }
}
export const LINES = { solid: 'Simplă', double: 'Dublă', dash: 'Întreruptă', dot: 'Puncte', wave: 'Val', zigzag: 'Zigzag', cut: 'Taie aici', hearts: 'Inimioare', stars: 'Steluțe', paws: 'Lăbuțe' };
function drawLine(c, el, w, h) {
  const m = h / 2, s = el.stroke; c.lineWidth = s; c.fillStyle = '#000'; c.strokeStyle = '#000'; const seg = (y, a = 0, b = w) => { c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); };
  if (el.style === 'solid') c.fillRect(0, Math.round(m - s / 2), w, s); else if (el.style === 'double') { c.fillRect(0, Math.round(m - s * 1.5), w, s); c.fillRect(0, Math.round(m + s / 2), w, s); }
  else if (el.style === 'dash') { setDash(c, 'dash', s); seg(m); } else if (el.style === 'dot') { c.lineCap = 'round'; setDash(c, 'dot', s); seg(m, s / 2); }
  else if (el.style === 'wave' || el.style === 'zigzag') { const n = Math.max(2, Math.round(w / Math.max(16, h))), k = w / n, a = Math.max(1, m - s); c.beginPath(); c.lineJoin = 'round'; c.moveTo(0, m); for (let i = 0; i < n; i++) { const x = i * k; if (el.style === 'wave') { c.quadraticCurveTo(x + k / 4, m - a * 2, x + k / 2, m); c.quadraticCurveTo(x + k * .75, m + a * 2, x + k, m); } else { c.lineTo(x + k / 4, m - a); c.lineTo(x + k * .75, m + a); c.lineTo(x + k, m); } } c.stroke(); }
  else if (el.style === 'cut') { const k = Math.min(h, 40); stroke24(c, 'scissors', 0, m - k / 2, k, 2); c.lineWidth = s; setDash(c, 'dash', Math.max(3, s)); seg(m, k + 8); }
  else { const n = Math.max(1, Math.round(w / (h * 1.5))), k = w / n; for (let i = 0; i < n; i++) { const x = k * (i + .5) - m; if (el.style === 'paws') paw(c, x, 0, h); else c.fill(shapePath(el.style === 'hearts' ? 'heart' : 'star', x, 0, h, h)); } }
}
function paw(c, x, y, s) { const e = (a, b, r, q) => { c.beginPath(); c.ellipse(x + a * s, y + b * s, r * s, q * s, 0, 0, 7); c.fill(); }; e(.5, .68, .27, .22); e(.14, .42, .1, .14); e(.36, .2, .1, .15); e(.64, .2, .1, .15); e(.86, .42, .1, .14); }
function stroke24(c, name, x, y, s, sw, solid) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.lineWidth = sw; c.lineCap = c.lineJoin = 'round'; const p = new Path2D(ICONS[name] || ICONS.heart); if (solid) c.fill(p); c.stroke(p); c.restore(); }
export const FRAMES = { single: 'Simplu', round: 'Rotunjit', double: 'Dublu', dash: 'Întrerupt', ticket: 'Bilet', corners: 'Colțuri', notch: 'Colțuri tăiate', deco: 'Art deco', stamp: 'Timbru', scallop: 'Dantelă', hazard: 'Avertizare', cat: 'Urechi de pisică' };
function drawFrame(c, el, w, h) {
  const s = el.stroke, a = el.inset * MM + s / 2, W = w - 2 * a, H = h - 2 * a, st = el.style; c.lineWidth = s; c.strokeStyle = c.fillStyle = '#000'; const rr = (o, r) => { c.beginPath(); c.roundRect(a + o, a + o, W - 2 * o, H - 2 * o, r); c.stroke(); };
  if (W < 8 || H < 8) return;
  if (st === 'single') rr(0, 0); else if (st === 'round') rr(0, 24); else if (st === 'double') { rr(0, 0); c.lineWidth = Math.max(1, s / 2); rr(s * 2, 0); }
  else if (st === 'dash') { setDash(c, 'dash', s); rr(0, 16); } else if (st === 'corners') { const k = Math.min(W, H) * .25; c.beginPath(); for (const [x, y, dx, dy] of [[a, a, 1, 1], [a + W, a, -1, 1], [a, a + H, 1, -1], [a + W, a + H, -1, -1]]) { c.moveTo(x + dx * k, y); c.lineTo(x, y); c.lineTo(x, y + dy * k); } c.stroke(); }
  else if (st === 'ticket' || st === 'notch') { const r = Math.min(W, H) * .12, x = a, y = a, R = a + W, B = a + H, cut = st === 'ticket' ? (cx, cy, s0, e0) => c.arc(cx, cy, r, s0, e0, true) : () => {}; c.beginPath(); const P = Math.PI; c.moveTo(x + r, y); c.lineTo(R - r, y); cut(R, y, P, P / 2); c.lineTo(R, y + r); c.lineTo(R, B - r); cut(R, B, -P / 2, -P); c.lineTo(R - r, B); c.lineTo(x + r, B); cut(x, B, 0, -P / 2); c.lineTo(x, B - r); c.lineTo(x, y + r); cut(x, y, P / 2, 0); c.closePath(); c.stroke(); }
  else if (st === 'deco') { rr(0, 0); c.lineWidth = Math.max(1, s / 2); const k = 18 + s; c.beginPath(); const x = a + s * 2, y = a + s * 2, R = a + W - s * 2, B = a + H - s * 2; c.moveTo(x + k, y); for (const [u, v] of [[R - k, y], [R - k, y + k], [R, y + k], [R, B - k], [R - k, B - k], [R - k, B], [x + k, B], [x + k, B - k], [x, B - k], [x, y + k], [x + k, y + k]]) c.lineTo(u, v); c.closePath(); c.stroke(); }
  else if (st === 'stamp' || st === 'scallop') { const n = Math.max(3, Math.round(W / 24)), m = Math.max(3, Math.round(H / 24)), kx = W / n, ky = H / m, d = st === 'stamp'; c.beginPath(); c.moveTo(a, a); for (let i = 0; i < n; i++) c.arc(a + kx * (i + .5), a, kx / 2.6, Math.PI, 0, d); c.lineTo(a + W, a); for (let i = 0; i < m; i++) c.arc(a + W, a + ky * (i + .5), ky / 2.6, -Math.PI / 2, Math.PI / 2, d); c.lineTo(a + W, a + H); for (let i = n - 1; i >= 0; i--) c.arc(a + kx * (i + .5), a + H, kx / 2.6, 0, Math.PI, d); c.lineTo(a, a + H); for (let i = m - 1; i >= 0; i--) c.arc(a, a + ky * (i + .5), ky / 2.6, Math.PI / 2, -Math.PI / 2, d); c.closePath(); c.stroke(); }
  else if (st === 'hazard') { const t = Math.max(12, s * 3); c.save(); c.beginPath(); c.rect(a, a, W, H); c.rect(a + t, a + t, W - 2 * t, H - 2 * t); c.clip('evenodd'); c.beginPath(); for (let x = -h; x < w + h; x += t * 2) { c.moveTo(x, 0); c.lineTo(x + t, 0); c.lineTo(x + t + h, h); c.lineTo(x + h, h); } c.fill(); c.restore(); c.lineWidth = 2; c.strokeRect(a, a, W, H); c.strokeRect(a + t, a + t, W - 2 * t, H - 2 * t); }
  else if (st === 'cat') { const e = Math.min(W * .2, H * .22), y = a + e * .7, r = 24; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a, y + r); c.lineTo(a + e * .15, a); c.lineTo(a + e * 1.1, y); c.lineTo(a + W - e * 1.1, y); c.lineTo(a + W - e * .15, a); c.lineTo(a + W, y + r); c.lineTo(a + W, a + H - r); c.arcTo(a + W, a + H, a + W - r, a + H, r); c.lineTo(a + r, a + H); c.arcTo(a, a + H, a, a + H - r, r); c.closePath(); c.stroke(); }
}

// ---------- imagine ----------
function drawImage(c, el, w, h) {
  const im = imgs.get(el.src);
  if (!(im instanceof Image)) { c.strokeStyle = '#000'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); stroke24(c, 'image', w / 2 - 24, h / 2 - 24, 48, 1.5); return; }
  if (el.radius) { c.beginPath(); c.roundRect(0, 0, w, h, Math.min(w, h) * el.radius / 100); c.clip(); }
  c.translate(w / 2, h / 2); c.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1); c.imageSmoothingQuality = 'high';
  const iw = im.naturalWidth || 300, ih = im.naturalHeight || 300, z = el.zoom / 100; let dw = w, dh = h;
  if (el.fit !== 'stretch') { const k = Math[el.fit === 'cover' ? 'max' : 'min'](w / iw, h / ih) * z; dw = iw * k; dh = ih * k; } else { dw *= z; dh *= z; }
  c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); c.drawImage(im, -w / 2 + (w - dw) * el.cx / 100, -h / 2 + (h - dh) * el.cy / 100, dw, dh);
}

function drawDraw(c, el, w, h) { c.lineCap = c.lineJoin = 'round'; c.lineWidth = el.stroke; const kx = w / el.sw, ky = h / el.sh; for (const s of el.strokes) { c.beginPath(); c.moveTo(s[0] * kx, s[1] * ky); if (s.length === 2) c.lineTo(s[0] * kx + .01, s[1] * ky); for (let i = 2; i < s.length; i += 2) c.lineTo(s[i] * kx, s[i + 1] * ky); c.stroke(); } }

/** Dimensiunea reală (unele elemente își calculează singure înălțimea). */
export function sizeOf(el, vars, page) {
  if (el.type === 'frame' && el.page && page) return { x: 0, y: 0, w: page.w, h: page.h, rot: 0 };
  let h = el.h; if (el.type === 'text' && el.autoH && !el.fit && !el.arc) h = layoutText(el, vars).height; else if (el.type === 'table') h = layoutTable(el, vars).height;
  return { x: el.x, y: el.y, w: el.w, h: Math.max(1, h), rot: el.rot };
}
export function boundsOf(b) { const a = b.rot * Math.PI / 180, s = Math.abs(Math.sin(a)), k = Math.abs(Math.cos(a)), W = Math.ceil(b.w * k + b.h * s - 1e-6), H = Math.ceil(b.w * s + b.h * k - 1e-6); return { x: Math.round(b.x + (b.w - W) / 2), y: Math.round(b.y + (b.h - H) / 2), w: W, h: H }; }

const cache = new Map(), MAXPX = 24e6;
/** Desenează elementul în alb-negru pur: {canvas, x, y, w, h, error, module}. */
export function renderElement(el, vars, page) {
  const b = sizeOf(el, vars, page), B = boundsOf(b), dyn = el.type === 'gen' || hasVars(el.text);
  const ready = el.type === 'image' ? imgs.get(el.src) instanceof Image : true;
  const key = JSON.stringify([el, b.w, b.h, ready, dyn ? [vars.nr, vars.row, Math.floor(vars.now / 6e4)] : 0], (k, v) => k === 'src' ? srcId(v) : k === 'x' || k === 'y' || k === 'id' || k === 'locked' || k === 'hidden' ? undefined : v);
  let r = cache.get(key);
  if (!r) {
    if (B.w * B.h > MAXPX) return { ...B, box: b, error: 'Element prea mare.' };
    const cv = document.createElement('canvas'); cv.width = Math.max(1, B.w); cv.height = Math.max(1, B.h); const c = cv.getContext('2d', { willReadFrequently: true });
    c.translate(B.w / 2, B.h / 2); c.rotate(b.rot * Math.PI / 180); c.translate(-b.w / 2, -b.h / 2); c.fillStyle = c.strokeStyle = '#000'; c.save();
    let res = {}; const { w, h } = b;
    try {
      if (el.type === 'text') drawText(c, el, vars, w, h); else if (el.type === 'code') res = drawCode(c, el, subst(el.text, vars), w, h) || {}; else if (el.type === 'image') drawImage(c, el, w, h); else if (el.type === 'shape') drawShape(c, el, w, h); else if (el.type === 'line') drawLine(c, el, w, h);
      else if (el.type === 'icon') { const s = Math.min(w, h); if (el.white) c.strokeStyle = c.fillStyle = '#fff'; stroke24(c, el.icon, (w - s) / 2, (h - s) / 2, s, el.stroke, el.solid); } else if (el.type === 'emoji') { const s = Math.min(w, h); c.font = `${s * .8}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text, w / 2, h / 2 + s * .05); }
      else if (el.type === 'table') drawTable(c, el, vars); else if (el.type === 'frame') drawFrame(c, el, w, h); else if (el.type === 'draw') drawDraw(c, el, w, h); else if (el.type === 'gen') GENS[el.gen].draw(c, w, h, { ...GENS[el.gen].def(), ...el.params }, vars);
    } catch (e) { res = { error: e.message }; }
    c.restore();
    if (res.error) { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#000'; c.lineWidth = 2; c.setLineDash([6, 6]); c.strokeRect(1, 1, w - 2, h - 2); const s = Math.min(48, w, h); stroke24(c, 'triangle-exclamation-point', w / 2 - s / 2, h / 2 - s / 2, s, 2); }
    binarize(c, cv.width, cv.height, el); r = { canvas: cv, error: res.error, module: res.module };
    if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(key, r);
  }
  return { ...r, ...B, box: b };
}
function binarize(c, w, h, el) {
  const id = c.getImageData(0, 0, w, h), d = id.data, photo = el.type === 'image' || el.type === 'emoji';
  let g = toGray(d); if (photo) g = adjust(g, w, h, { ...el, levels: el.levels && el.type === 'image' });
  const gray = el.fill === 'gray' && el.tone < 100 || el.type === 'text' && el.tone < 100, bits = dither(gray ? g.map((v, i) => d[i * 4 + 3] < 128 ? 255 : v) : g, w, h, photo ? el.dither : gray ? 'bayer4' : 'threshold', el.threshold ?? 128);
  for (let i = 0; i < bits.length; i++) { const p = i * 4, a = d[p + 3], on = bits[i]; const keep = photo ? on || (el.opaque && a > 127) : a > 127; d[p] = d[p + 1] = d[p + 2] = on ? 0 : 255; d[p + 3] = keep ? 255 : 0; }
  c.putImageData(id, 0, 0);
}
