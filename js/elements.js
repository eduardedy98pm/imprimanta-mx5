// Tipurile de elemente și desenarea lor în puncte de imprimantă (8 puncte = 1 mm).
import { toGray, adjust, dither } from './raster.js';
import { subst, hasVars } from './vars.js';
import { drawCode, CODES } from './codes.js';
import { GENS } from './generators.js';
import { ICONS } from './icons-data.js';
import { wrap } from './kit.js';

export const MM = 8;
export const FONTS = ['Onest', 'Oswald', 'Anton', 'Bungee', 'Rubik Mono One', 'Dela Gothic One', 'Roboto Slab', 'Playfair Display', 'Comfortaa', 'Caveat', 'Pacifico', 'Lobster', 'Amatic SC', 'JetBrains Mono', 'IBM Plex Mono', 'VT323', 'Bebas Neue', 'Archivo Black', 'Abril Fatface', 'Dancing Script', 'Space Grotesk'];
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
  if (el.type === 'gen' && !GENS[el.gen]) return 'Element necunoscut';
  if (el.type === 'text') return el.text.split('\n')[0].slice(0, 28) || 'Text gol';
  if (el.type === 'code') return CODES[el.kind].label;
  if (el.type === 'gen') return GENS[el.gen].label;
  return DEF[el.type].name;
}
/** Se păstrează proporțiile la redimensionarea din colț? */
export const keepsRatio = el => ['image', 'icon', 'emoji', 'draw'].includes(el.type) || (el.type === 'code' && CODES[el.kind].d2) || (el.type === 'gen' && GENS[el.gen]?.ratio);

// ---------- resurse asincrone ----------
const imgs = new Map(), srcIds = new Map();
const srcId = s => { if (!srcIds.has(s)) srcIds.set(s, 'i' + srcIds.size); return srcIds.get(s); };
export async function loadImage(src) {
  if (imgs.has(src)) return imgs.get(src);
  const p = (async () => { const im = new Image(); im.src = src; await im.decode(); return im; })(); imgs.set(src, p);
  try { const im = await p; imgs.set(src, im); return im; } catch { imgs.set(src, null); return null; }
}
const loaded = new Set();
const needFonts = el => el.type === 'text' ? [[el.bold ? 700 : 400, el.font]] : el.type === 'table' ? [[700, el.font], [400, el.font]] : el.type === 'code' ? [[700, 'JetBrains Mono']] : el.type === 'gen' ? [[400, 'Onest'], [700, 'Onest'], [400, 'JetBrains Mono'], [700, 'JetBrains Mono'], [400, 'Anton'], ...(GENS[el.gen]?.fonts || [])] : [];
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
export const SHAPES = { rect: 'Dreptunghi', ellipse: 'Elipsă', triangle: 'Triunghi', diamond: 'Romb', pentagon: 'Pentagon', hexagon: 'Hexagon', star: 'Stea', heart: 'Inimă', arrow: 'Săgeată', bubble: 'Bulă de dialog', burst: 'Explozie', tag: 'Etichetă', ribbon: 'Panglică', cat: 'Pisică', octagon: 'Octogon (stop)', trapezoid: 'Trapez', para: 'Paralelogram', plus: 'Plus / cruce', cross: 'X', star4: 'Sclipire', star6: 'Stea în 6 colțuri', star8: 'Rozetă', seal: 'Sigiliu', gear: 'Roată dințată', flower: 'Floare', cloud: 'Nor', drop: 'Picătură', bolt: 'Fulger', moon: 'Semilună', shield: 'Scut', half: 'Semicerc', arch: 'Arcadă', pin: 'Ac de hartă', chevron: 'Pas (chevron)', arrow2: 'Săgeată dublă', banner: 'Fanion', thought: 'Gând', puzzle: 'Bilet cu ureche', folder: 'Dosar', callout: 'Casetă cu vârf', ring: 'Inel', frameh: 'Ramă', check: 'Bifă', house: 'Casă', egg: 'Ou', bone: 'Os', fish: 'Pește', tree: 'Brad', bell: 'Clopoțel' };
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
  else if (s === 'octagon') ring(8, 1, Math.PI / 8); else if (s === 'trapezoid') poly([[.2, 0], [.8, 0], [1, 1], [0, 1]]); else if (s === 'para') poly([[.22, 0], [1, 0], [.78, 1], [0, 1]]);
  else if (s === 'plus') poly([[.34, 0], [.66, 0], [.66, .34], [1, .34], [1, .66], [.66, .66], [.66, 1], [.34, 1], [.34, .66], [0, .66], [0, .34], [.34, .34]]); else if (s === 'cross') poly([[.2, 0], [.5, .3], [.8, 0], [1, .2], [.7, .5], [1, .8], [.8, 1], [.5, .7], [.2, 1], [0, .8], [.3, .5], [0, .2]]);
  else if (s === 'star4') { p.moveTo(X(.5), Y(0)); for (const [u, v] of [[1, .5], [.5, 1], [0, .5], [.5, 0]]) p.quadraticCurveTo(X(.5), Y(.5), X(u), Y(v)); p.closePath(); } else if (s === 'star6') ring(6, .58); else if (s === 'star8') ring(8, .72); else if (s === 'seal') ring(24, .9);
  else if (s === 'gear') { const n = 8, q = []; for (let i = 0; i < n; i++) for (const [d, k] of [[-.32, .38], [-.2, .5], [.2, .5], [.32, .38]]) { const a = (i + d) * 2 * Math.PI / n; q.push([.5 + k * Math.sin(a), .5 - k * Math.cos(a)]); } poly(q); p.moveTo(X(.66), Y(.5)); p.ellipse(X(.5), Y(.5), .16 * w, .16 * h, 0, 0, 2 * Math.PI); }
  else if (s === 'flower') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2, b = a + Math.PI / 3, f = k => [X(.5 + .29 * Math.cos(k)), Y(.5 + .29 * Math.sin(k))]; if (!i) p.moveTo(...f(a - 0)); p.bezierCurveTo(X(.5 + .62 * Math.cos(a + .1)), Y(.5 + .62 * Math.sin(a + .1)), X(.5 + .62 * Math.cos(b - .1)), Y(.5 + .62 * Math.sin(b - .1)), ...f(b)); } p.closePath(); }
  else if (s === 'cloud' || s === 'thought') { const k = s === 'cloud' ? 1 : .78, V = v => Y(v * k); p.moveTo(X(.22), V(1)); p.bezierCurveTo(X(-.06), V(1), X(-.06), V(.52), X(.16), V(.5)); p.bezierCurveTo(X(.14), V(.16), X(.42), V(.1), X(.5), V(.2)); p.bezierCurveTo(X(.62), V(-.1), X(.9), V(.1), X(.84), V(.44)); p.bezierCurveTo(X(1.06), V(.5), X(1.04), V(1), X(.78), V(1)); p.closePath(); if (k < 1) for (const [u, v, q] of [[.26, .87, .055], [.14, .96, .032]]) { p.moveTo(X(u + q), Y(v)); p.ellipse(X(u), Y(v), q * w, q * h, 0, 0, 2 * Math.PI); } }
  else if (s === 'drop') { p.moveTo(X(.5), Y(0)); p.bezierCurveTo(X(.6), Y(.22), X(1), Y(.42), X(1), Y(.68)); p.bezierCurveTo(X(1), Y(.88), X(.78), Y(1), X(.5), Y(1)); p.bezierCurveTo(X(.22), Y(1), X(0), Y(.88), X(0), Y(.68)); p.bezierCurveTo(X(0), Y(.42), X(.4), Y(.22), X(.5), Y(0)); p.closePath(); }
  else if (s === 'bolt') poly([[.6, 0], [.1, .58], [.46, .58], [.36, 1], [.9, .38], [.54, .38]]); else if (s === 'moon') { p.moveTo(X(.72), Y(.02)); p.bezierCurveTo(X(.2), Y(-.08), X(0), Y(.24), X(0), Y(.5)); p.bezierCurveTo(X(0), Y(.94), X(.6), Y(1.16), X(1), Y(.74)); p.bezierCurveTo(X(.44), Y(.86), X(.28), Y(.3), X(.72), Y(.02)); p.closePath(); }
  else if (s === 'shield') { p.moveTo(X(.5), Y(0)); p.quadraticCurveTo(X(.75), Y(.14), X(1), Y(.14)); p.bezierCurveTo(X(1.02), Y(.6), X(.86), Y(.86), X(.5), Y(1)); p.bezierCurveTo(X(.14), Y(.86), X(-.02), Y(.6), X(0), Y(.14)); p.quadraticCurveTo(X(.25), Y(.14), X(.5), Y(0)); p.closePath(); }
  else if (s === 'half') { p.ellipse(X(.5), Y(1), w / 2, h, 0, Math.PI, 2 * Math.PI); p.closePath(); } else if (s === 'arch') { p.moveTo(x, Y(1)); p.lineTo(x, Y(.5)); p.ellipse(X(.5), Y(.5), w / 2, h / 2, 0, Math.PI, 2 * Math.PI); p.lineTo(X(1), Y(1)); p.closePath(); }
  else if (s === 'pin') { p.moveTo(X(.5), Y(1)); p.bezierCurveTo(X(.3), Y(.7), X(0), Y(.58), X(0), Y(.36)); p.bezierCurveTo(X(0), Y(.14), X(.22), Y(0), X(.5), Y(0)); p.bezierCurveTo(X(.78), Y(0), X(1), Y(.14), X(1), Y(.36)); p.bezierCurveTo(X(1), Y(.58), X(.7), Y(.7), X(.5), Y(1)); p.closePath(); p.moveTo(X(.68), Y(.36)); p.ellipse(X(.5), Y(.36), .18 * w, .13 * h, 0, 0, 2 * Math.PI); }
  else if (s === 'chevron') poly([[0, 0], [.75, 0], [1, .5], [.75, 1], [0, 1], [.25, .5]]); else if (s === 'arrow2') poly([[0, .5], [.25, 0], [.25, .3], [.75, .3], [.75, 0], [1, .5], [.75, 1], [.75, .7], [.25, .7], [.25, 1]]); else if (s === 'banner') poly([[0, 0], [1, 0], [1, 1], [.5, .8], [0, 1]]);
  else if (s === 'puzzle') { const q = Math.min(w, h) * .14; p.moveTo(x, y); p.lineTo(x + w - q, y); p.lineTo(x + w - q, y + h / 2 - q); p.arc(x + w - q, y + h / 2, q, -Math.PI / 2, Math.PI / 2); p.lineTo(x + w - q, y + h); p.lineTo(x, y + h); p.lineTo(x, y + h / 2 + q); p.arc(x, y + h / 2, q, Math.PI / 2, -Math.PI / 2, true); p.closePath(); }
  else if (s === 'folder') poly([[0, .06], [.05, 0], [.36, 0], [.44, .14], [.96, .14], [1, .2], [1, 1], [0, 1]]); else if (s === 'callout') poly([[0, 0], [1, 0], [1, .78], [.6, .78], [.5, 1], [.4, .78], [0, .78]]);
  else if (s === 'ring') { p.ellipse(X(.5), Y(.5), w / 2, h / 2, 0, 0, 2 * Math.PI); p.closePath(); p.moveTo(X(.8), Y(.5)); p.ellipse(X(.5), Y(.5), w * .3, h * .3, 0, 0, 2 * Math.PI); } else if (s === 'frameh') { const q = Math.min(w, h) * .16; p.rect(x, y, w, h); p.rect(x + q, y + q, w - 2 * q, h - 2 * q); }
  else if (s === 'check') poly([[0, .56], [.16, .38], [.38, .62], [.84, .08], [1, .24], [.38, .94]]); else if (s === 'house') poly([[.5, 0], [1, .42], [.88, .42], [.88, 1], [.12, 1], [.12, .42], [0, .42]]); else if (s === 'tree') poly([[.5, 0], [.8, .32], [.66, .32], [.92, .62], [.74, .62], [1, .88], [.58, .88], [.58, 1], [.42, 1], [.42, .88], [0, .88], [.26, .62], [.08, .62], [.34, .32], [.2, .32]]);
  else if (s === 'egg') { p.moveTo(X(.5), Y(0)); p.bezierCurveTo(X(.8), Y(0), X(1), Y(.4), X(1), Y(.62)); p.bezierCurveTo(X(1), Y(.86), X(.78), Y(1), X(.5), Y(1)); p.bezierCurveTo(X(.22), Y(1), X(0), Y(.86), X(0), Y(.62)); p.bezierCurveTo(X(0), Y(.4), X(.2), Y(0), X(.5), Y(0)); p.closePath(); }
  else if (s === 'bone') { p.moveTo(X(.2), Y(.32)); p.lineTo(X(.8), Y(.32)); p.bezierCurveTo(X(.76), Y(-.1), X(.98), Y(-.06), X(.95), Y(.26)); p.bezierCurveTo(X(1.05), Y(.36), X(1.02), Y(.48), X(.95), Y(.5)); p.bezierCurveTo(X(1.02), Y(.52), X(1.05), Y(.64), X(.95), Y(.74)); p.bezierCurveTo(X(.98), Y(1.06), X(.76), Y(1.1), X(.8), Y(.68)); p.lineTo(X(.2), Y(.68)); p.bezierCurveTo(X(.24), Y(1.1), X(.02), Y(1.06), X(.05), Y(.74)); p.bezierCurveTo(X(-.05), Y(.64), X(-.02), Y(.52), X(.05), Y(.5)); p.bezierCurveTo(X(-.02), Y(.48), X(-.05), Y(.36), X(.05), Y(.26)); p.bezierCurveTo(X(.02), Y(-.06), X(.24), Y(-.1), X(.2), Y(.32)); p.closePath(); }
  else if (s === 'fish') { p.moveTo(X(0), Y(.5)); p.bezierCurveTo(X(.2), Y(-.08), X(.6), Y(.04), X(.76), Y(.4)); p.lineTo(X(1), Y(.1)); p.lineTo(X(.92), Y(.5)); p.lineTo(X(1), Y(.9)); p.lineTo(X(.76), Y(.6)); p.bezierCurveTo(X(.6), Y(.96), X(.2), Y(1.08), X(0), Y(.5)); p.closePath(); p.moveTo(X(.23), Y(.4)); p.ellipse(X(.2), Y(.4), .03 * w, .05 * h, 0, 0, 2 * Math.PI); }
  else if (s === 'bell') { p.moveTo(X(.5), Y(0)); p.bezierCurveTo(X(.78), Y(.04), X(.82), Y(.24), X(.82), Y(.44)); p.bezierCurveTo(X(.82), Y(.66), X(.94), Y(.7), X(1), Y(.82)); p.lineTo(X(.62), Y(.82)); p.bezierCurveTo(X(.62), Y(1.06), X(.38), Y(1.06), X(.38), Y(.82)); p.lineTo(X(0), Y(.82)); p.bezierCurveTo(X(.06), Y(.7), X(.18), Y(.66), X(.18), Y(.44)); p.bezierCurveTo(X(.18), Y(.24), X(.22), Y(.04), X(.5), Y(0)); p.closePath(); }
  return p;
}
export const FILLS = { none: 'Gol', solid: 'Plin', gray: 'Gri (tramă)', diag: 'Diagonale', cross: 'Hașură', dots: 'Puncte', check: 'Tablă de șah', horiz: 'Dungi orizontale', vert: 'Dungi verticale', wide: 'Diagonale late', grid: 'Caroiaj', brick: 'Cărămizi', zig: 'Zigzag', plusp: 'Plusuri', tiny: 'Puncte fine', white: 'Alb (acoperă)' };
function patternFill(c, kind) {
  const t = document.createElement('canvas'), n = 16, F = { diag: (x, y) => (x + y) % 8 < 2, cross: (x, y) => (x + y) % 8 < 1 || (x - y + 16) % 8 < 1, dots: (x, y) => (x % 8 - 3.5) ** 2 + (y % 8 - 3.5) ** 2 < 4, check: (x, y) => (x % 8 < 4) === (y % 8 < 4), horiz: (x, y) => y % 8 < 3, vert: x => x % 8 < 3, wide: (x, y) => (x + y) % 16 < 8, grid: (x, y) => x % 8 < 1 || y % 8 < 1, brick: (x, y) => y % 8 < 1 || x === (y < 8 ? 0 : 8), zig: (x, y) => (y + Math.abs(x % 16 - 8)) % 8 < 2, plusp: (x, y) => { const X = x % 8, Y = y % 8; return X === 3 && Y > 0 && Y < 6 || Y === 3 && X > 0 && X < 6; }, tiny: (x, y) => x % 4 === 0 && y % 4 === 0 }[kind];
  t.width = t.height = n; const g = t.getContext('2d'); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (F?.(x, y)) g.fillRect(x, y, 1, 1);
  return c.createPattern(t, 'repeat');
}
const setDash = (c, d, s) => c.setLineDash(d === 'dash' ? [s * 3, s * 2] : d === 'dot' ? [0.01, s * 2] : []);
function drawShape(c, el, w, h) {
  const s = el.stroke, p = shapePath(el.shape, s / 2, s / 2, w - s, h - s, el.radius);
  if (el.fill !== 'none') { c.fillStyle = el.fill === 'solid' ? '#000' : el.fill === 'white' ? '#fff' : el.fill === 'gray' ? grayOf(el.tone) : patternFill(c, el.fill); c.fill(p, 'evenodd'); }
  if (s) { c.lineWidth = s; c.lineJoin = 'round'; c.lineCap = el.dash === 'dot' ? 'round' : 'butt'; setDash(c, el.dash, s); c.stroke(p); }
}
export const LINES = { solid: 'Simplă', double: 'Dublă', dash: 'Întreruptă', dot: 'Puncte', wave: 'Val', zigzag: 'Zigzag', cut: 'Taie aici', hearts: 'Inimioare', stars: 'Steluțe', paws: 'Lăbuțe', thick: 'Groasă + subțire', dashdot: 'Linie-punct', fade: 'Ascuțită la capete', center: 'Cu romb la mijloc', arrow: 'Săgeată', arrows: 'Săgeată dublă', ticks: 'Riglă', check: 'Tablă de șah', hazard: 'Dungi de avertizare', loops: 'Bucle', leaves: 'Frunze', steps: 'Trepte', chain: 'Lanț', perf: 'Perforație' };
function drawLine(c, el, w, h) {
  const m = h / 2, s = el.stroke; c.lineWidth = s; c.fillStyle = '#000'; c.strokeStyle = '#000'; const seg = (y, a = 0, b = w) => { c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); };
  if (el.style === 'solid') c.fillRect(0, Math.round(m - s / 2), w, s); else if (el.style === 'double') { c.fillRect(0, Math.round(m - s * 1.5), w, s); c.fillRect(0, Math.round(m + s / 2), w, s); }
  else if (el.style === 'dash') { setDash(c, 'dash', s); seg(m); } else if (el.style === 'dot') { c.lineCap = 'round'; setDash(c, 'dot', s); seg(m, s / 2); }
  else if (el.style === 'wave' || el.style === 'zigzag') { const n = Math.max(2, Math.round(w / Math.max(16, h))), k = w / n, a = Math.max(1, m - s); c.beginPath(); c.lineJoin = 'round'; c.moveTo(0, m); for (let i = 0; i < n; i++) { const x = i * k; if (el.style === 'wave') { c.quadraticCurveTo(x + k / 4, m - a * 2, x + k / 2, m); c.quadraticCurveTo(x + k * .75, m + a * 2, x + k, m); } else { c.lineTo(x + k / 4, m - a); c.lineTo(x + k * .75, m + a); c.lineTo(x + k, m); } } c.stroke(); }
  else if (el.style === 'thick') { c.fillRect(0, Math.round(m - s), w, s); c.fillRect(0, Math.round(m + s), w, Math.max(1, Math.round(s / 3))); } else if (el.style === 'dashdot') { c.lineCap = 'round'; c.setLineDash([s * 4, s * 2.5, .01, s * 2.5]); seg(m, s / 2); } else if (el.style === 'fade') { c.fillRect(0, Math.round(m) - 1, w, 2); c.beginPath(); c.moveTo(0, m); c.lineTo(w / 2, m - s); c.lineTo(w, m); c.lineTo(w / 2, m + s); c.fill(); }
  else if (el.style === 'center') { const k = Math.min(m, 14); seg(m, 0, w / 2 - k * 1.8); seg(m, w / 2 + k * 1.8); c.fill(shapePath('diamond', w / 2 - k, m - k, 2 * k, 2 * k)); } else if (el.style === 'arrow' || el.style === 'arrows') { const k = Math.min(m, s * 3 + 6), d = el.style === 'arrows'; seg(m, d ? k : 0, w - k); c.beginPath(); c.moveTo(w, m); c.lineTo(w - k * 1.3, m - k); c.lineTo(w - k * 1.3, m + k); c.fill(); if (d) { c.beginPath(); c.moveTo(0, m); c.lineTo(k * 1.3, m - k); c.lineTo(k * 1.3, m + k); c.fill(); } }
  else if (el.style === 'ticks') { c.fillRect(0, h - s, w, s); for (let i = 0; i * MM < w; i++) { const k = i % 10 ? i % 5 ? .35 : .6 : 1; c.fillRect(i * MM, h - h * k, 2, h * k); } } else if (el.style === 'check') { const k = Math.max(3, h / 3); for (let y = 0; y < 3; y++) for (let x = y % 2; x * k < w; x += 2) c.fillRect(x * k, y * k, k, k); }
  else if (el.style === 'hazard') { c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); const k = Math.max(8, h * .8); c.beginPath(); for (let x = -h; x < w + h; x += k * 2) { c.moveTo(x, h); c.lineTo(x + h, 0); c.lineTo(x + h + k, 0); c.lineTo(x + k, h); } c.fill(); c.restore(); } else if (el.style === 'loops') { const k = h * .8; c.beginPath(); for (let x = 0; x < w; x += 2) { const a = x / k * 2 * Math.PI; c.lineTo(x + Math.sin(a) * h * .3, m - Math.cos(a) * (m - s)); } c.stroke(); }
  else if (el.style === 'leaves') { seg(m); const k = h * .9; for (let x = k / 2, i = 0; x < w - k / 2; x += k * .8, i++) { c.beginPath(); c.ellipse(x + k * .2, m + (i % 2 ? 1 : -1) * h * .22, k * .32, h * .13, (i % 2 ? 1 : -1) * .7, 0, 7); c.fill(); } } else if (el.style === 'steps') { const n = Math.max(2, Math.round(w / h / 2)) * 2, k = w / n; c.beginPath(); for (let i = 0; i < n; i++) { const y = i % 2 ? h - s : s; c.lineTo(i * k, y); c.lineTo((i + 1) * k, y); } c.stroke(); }
  else if (el.style === 'chain') { const n = Math.max(2, Math.round(w / h / 1.1)), k = w / n; for (let i = 0; i < n; i++) if (i % 2) seg(m, i * k - k * .1, (i + 1) * k + k * .1); else { c.beginPath(); c.roundRect(i * k + s / 2, s / 2 + h * .15, k - s, h * .7 - s, h); c.stroke(); } } else if (el.style === 'perf') { const r = Math.min(m, s + 1), k = r * 3.4; for (let x = r; x < w; x += k) { c.beginPath(); c.arc(x, m, r, 0, 7); c.fill(); } }
  else if (el.style === 'cut') { const k = Math.min(h, 40); stroke24(c, 'scissors', 0, m - k / 2, k, 2); c.lineWidth = s; setDash(c, 'dash', Math.max(3, s)); seg(m, k + 8); }
  else { const n = Math.max(1, Math.round(w / (h * 1.5))), k = w / n; for (let i = 0; i < n; i++) { const x = k * (i + .5) - m; if (el.style === 'paws') paw(c, x, 0, h); else c.fill(shapePath(el.style === 'hearts' ? 'heart' : 'star', x, 0, h, h)); } }
}
function paw(c, x, y, s) { const e = (a, b, r, q) => { c.beginPath(); c.ellipse(x + a * s, y + b * s, r * s, q * s, 0, 0, 7); c.fill(); }; e(.5, .68, .27, .22); e(.14, .42, .1, .14); e(.36, .2, .1, .15); e(.64, .2, .1, .15); e(.86, .42, .1, .14); }
function stroke24(c, name, x, y, s, sw, solid) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.lineWidth = sw; c.lineCap = c.lineJoin = 'round'; const p = new Path2D(ICONS[name] || ICONS.heart); if (solid) c.fill(p); c.stroke(p); c.restore(); }
export const FRAMES = { single: 'Simplu', round: 'Rotunjit', double: 'Dublu', dash: 'Întrerupt', ticket: 'Bilet', corners: 'Colțuri', notch: 'Colțuri tăiate', deco: 'Art deco', stamp: 'Timbru', scallop: 'Dantelă', hazard: 'Avertizare', cat: 'Urechi de pisică', thickthin: 'Gros și subțire', triple: 'Triplu', brackets: 'Paranteze', crop: 'Semne de tăiere', tape: 'Colțuri lipite', film: 'Peliculă', dots: 'Buline', plaque: 'Plachetă', polaroid: 'Polaroid', tab: 'Dosar', window: 'Fereastră', note: 'Colț îndoit', wavy: 'Ondulat', side: 'Bară în stânga', topbar: 'Bară sus', beads: 'Mărgele', checker: 'Tablă de șah' };
function drawFrame(c, el, w, h) {
  const s = el.stroke, a = el.inset * MM + s / 2, W = w - 2 * a, H = h - 2 * a, st = el.style; c.lineWidth = s; c.strokeStyle = c.fillStyle = '#000'; const rr = (o, r) => { c.beginPath(); c.roundRect(a + o, a + o, W - 2 * o, H - 2 * o, r); c.stroke(); };
  if (W < 8 || H < 8) return;
  if (st === 'single') rr(0, 0); else if (st === 'round') rr(0, 24); else if (st === 'double') { rr(0, 0); c.lineWidth = Math.max(1, s / 2); rr(s * 2, 0); }
  else if (st === 'dash') { setDash(c, 'dash', s); rr(0, 16); } else if (st === 'corners') { const k = Math.min(W, H) * .25; c.beginPath(); for (const [x, y, dx, dy] of [[a, a, 1, 1], [a + W, a, -1, 1], [a, a + H, 1, -1], [a + W, a + H, -1, -1]]) { c.moveTo(x + dx * k, y); c.lineTo(x, y); c.lineTo(x, y + dy * k); } c.stroke(); }
  else if (st === 'ticket' || st === 'notch') { const r = Math.min(W, H) * .12, x = a, y = a, R = a + W, B = a + H, cut = st === 'ticket' ? (cx, cy, s0, e0) => c.arc(cx, cy, r, s0, e0, true) : () => {}; c.beginPath(); const P = Math.PI; c.moveTo(x + r, y); c.lineTo(R - r, y); cut(R, y, P, P / 2); c.lineTo(R, y + r); c.lineTo(R, B - r); cut(R, B, -P / 2, -P); c.lineTo(R - r, B); c.lineTo(x + r, B); cut(x, B, 0, -P / 2); c.lineTo(x, B - r); c.lineTo(x, y + r); cut(x, y, P / 2, 0); c.closePath(); c.stroke(); }
  else if (st === 'deco') { rr(0, 0); c.lineWidth = Math.max(1, s / 2); const k = 18 + s; c.beginPath(); const x = a + s * 2, y = a + s * 2, R = a + W - s * 2, B = a + H - s * 2; c.moveTo(x + k, y); for (const [u, v] of [[R - k, y], [R - k, y + k], [R, y + k], [R, B - k], [R - k, B - k], [R - k, B], [x + k, B], [x + k, B - k], [x, B - k], [x, y + k], [x + k, y + k]]) c.lineTo(u, v); c.closePath(); c.stroke(); }
  else if (st === 'stamp' || st === 'scallop') { const n = Math.max(3, Math.round(W / 24)), m = Math.max(3, Math.round(H / 24)), kx = W / n, ky = H / m, d = st === 'stamp'; c.beginPath(); c.moveTo(a, a); for (let i = 0; i < n; i++) c.arc(a + kx * (i + .5), a, kx / 2.6, Math.PI, 0, d); c.lineTo(a + W, a); for (let i = 0; i < m; i++) c.arc(a + W, a + ky * (i + .5), ky / 2.6, -Math.PI / 2, Math.PI / 2, d); c.lineTo(a + W, a + H); for (let i = n - 1; i >= 0; i--) c.arc(a + kx * (i + .5), a + H, kx / 2.6, 0, Math.PI, d); c.lineTo(a, a + H); for (let i = m - 1; i >= 0; i--) c.arc(a, a + ky * (i + .5), ky / 2.6, Math.PI / 2, -Math.PI / 2, d); c.closePath(); c.stroke(); }
  else if (st === 'hazard') { const t = Math.max(12, s * 3); c.save(); c.beginPath(); c.rect(a, a, W, H); c.rect(a + t, a + t, W - 2 * t, H - 2 * t); c.clip('evenodd'); c.beginPath(); for (let x = -h; x < w + h; x += t * 2) { c.moveTo(x, 0); c.lineTo(x + t, 0); c.lineTo(x + t + h, h); c.lineTo(x + h, h); } c.fill(); c.restore(); c.lineWidth = 2; c.strokeRect(a, a, W, H); c.strokeRect(a + t, a + t, W - 2 * t, H - 2 * t); }
  else if (st === 'thickthin') { rr(0, 0); c.lineWidth = 1.5; rr(s + 3, 0); } else if (st === 'triple') { c.lineWidth = Math.max(2, s / 2); for (const k of [0, 1, 2]) rr(k * s * 1.8, 0); }
  else if (st === 'brackets') { const k = Math.min(W * .12, 40); c.beginPath(); for (const [x, d] of [[a, 1], [a + W, -1]]) { c.moveTo(x + d * k, a); c.lineTo(x, a); c.lineTo(x, a + H); c.lineTo(x + d * k, a + H); } c.stroke(); } else if (st === 'crop') { const k = Math.min(W, H) * .12, g = k * .5; c.lineWidth = Math.min(s, 3); c.beginPath(); for (const [x, y, dx, dy] of [[a, a, 1, 1], [a + W, a, -1, 1], [a, a + H, 1, -1], [a + W, a + H, -1, -1]]) { c.moveTo(x + dx * (k + g), y + dy * k); c.lineTo(x + dx * (k + g) - dx * k, y + dy * k); c.moveTo(x + dx * k, y + dy * (k + g)); c.lineTo(x + dx * k, y + dy * g); } c.stroke(); }
  else if (st === 'tape') { c.lineWidth = Math.max(2, s / 2); rr(8, 0); const k = Math.min(W, H) * .16; for (const [x, y, d] of [[a, a, -1], [a + W, a, 1], [a, a + H, 1], [a + W, a + H, -1]]) { c.save(); c.translate(x + (x < w / 2 ? k * .42 : -k * .42), y + (y < h / 2 ? k * .42 : -k * .42)); c.rotate(d * Math.PI / 4); c.fillStyle = patternFill(c, 'diag'); c.clearRect(-k * .8, -k * .28, k * 1.6, k * .56); c.fillRect(-k * .8, -k * .28, k * 1.6, k * .56); c.fillStyle = '#000'; c.strokeRect(-k * .8, -k * .28, k * 1.6, k * .56); c.restore(); } }
  else if (st === 'film') { const t = Math.max(24, s * 5), n = Math.round(W / 32), k = W / n; c.fillRect(a, a, W, t); c.fillRect(a, a + H - t, W, t); for (let i = 0; i < n; i++) for (const y of [a + t * .28, a + H - t * .72]) c.clearRect(a + k * (i + .25), y, k * .5, t * .44); } else if (st === 'dots' || st === 'beads') { const q = st === 'beads', r = s + (q ? 3 : 0), n = Math.round(W / r / (q ? 2.1 : 3.2)), m = Math.round(H / r / (q ? 2.1 : 3.2)), dot = (x, y, i) => { c.beginPath(); c.arc(x, y, q ? r * (i % 2 ? .6 : .95) : r, 0, 7); q && !(i % 2) ? (c.lineWidth = 2, c.stroke()) : c.fill(); }, o = r; for (let i = 0; i <= n; i++) { const x = a + o + (W - 2 * o) * i / n; dot(x, a + o, i); dot(x, a + H - o, i); } for (let i = 1; i < m; i++) { const y = a + o + (H - 2 * o) * i / m; dot(a + o, y, i); dot(a + W - o, y, i); } }
  else if (st === 'plaque') { const f = o => { const r = Math.min(W, H) * .14, x = a + o, y = a + o, R = a + W - o, B = a + H - o, P = Math.PI; c.beginPath(); c.arc(x, y, r, P / 2, 0, true); c.arc(R, y, r, P, P / 2, true); c.arc(R, B, r, -P / 2, P, true); c.arc(x, B, r, 0, -P / 2, true); c.closePath(); c.stroke(); }; f(0); c.lineWidth = Math.max(1.5, s / 3); f(s * 2); } else if (st === 'polaroid') { rr(0, 6); c.lineWidth = 2; const k = Math.max(12, W * .05); c.strokeRect(a + k, a + k, W - 2 * k, H * .8 - k); }
  else if (st === 'tab') { const t = Math.min(H * .18, 60), k = W * .45; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a, a + H); c.lineTo(a, a + 8); c.arcTo(a, a, a + 8, a, 8); c.lineTo(a + k, a); c.lineTo(a + k + t * .7, a + t); c.lineTo(a + W, a + t); c.lineTo(a + W, a + H); c.closePath(); c.stroke(); } else if (st === 'window' || st === 'topbar') { const t = Math.max(26, Math.min(H * .16, 56)); if (st === 'window') { rr(0, 10); c.fillRect(a, a + t, W, Math.max(2, s / 2)); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(a + t * (.55 + i * .62), a + t / 2 + 1, t * .18, 0, 7); c.fill(); } } else { rr(0, 0); c.fillRect(a, a, W, t); } }
  else if (st === 'note') { const k = Math.min(W, H) * .2; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a, a); c.lineTo(a + W, a); c.lineTo(a + W, a + H - k); c.lineTo(a + W - k, a + H); c.lineTo(a, a + H); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(a + W, a + H - k); c.lineTo(a + W - k, a + H - k); c.lineTo(a + W - k, a + H); c.stroke(); } else if (st === 'side') c.fillRect(a, a, Math.max(10, s * 3), H);
  else if (st === 'wavy') { const n = Math.round(W / 28), m = Math.max(2, Math.round(H / 28)), q = 5, go = (x0, y0, x1, y1, k) => { const dx = (x1 - x0) / k, dy = (y1 - y0) / k, L = Math.hypot(dx, dy), nx = -dy / L * q * 2, ny = dx / L * q * 2; for (let i = 0; i < k; i++) { const x = x0 + dx * i, y = y0 + dy * i, g = i % 2 ? 1 : -1; c.quadraticCurveTo(x + dx / 2 + nx * g, y + dy / 2 + ny * g, x + dx, y + dy); } }, x = a + q, y = a + q, R = a + W - q, B = a + H - q; c.beginPath(); c.moveTo(x, y); go(x, y, R, y, n); go(R, y, R, B, m); go(R, B, x, B, n); go(x, B, x, y, m); c.stroke(); }
  else if (st === 'checker') { const k0 = Math.max(6, s * 2), n = Math.round(W / k0), kx = W / n, m = Math.round(H / k0), ky = H / m; for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) if ((x < 2 || y < 2 || x >= n - 2 || y >= m - 2) && (x + y) % 2 === 0) c.fillRect(Math.round(a + x * kx), Math.round(a + y * ky), Math.ceil(kx), Math.ceil(ky)); }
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

/** Generatoarele cu auto: true își află înălțimea desenând o dată „în gol”. */
export const autoGen = el => el.type === 'gen' && !!GENS[el.gen]?.auto;
const heights = new Map();
function genHeight(el, vars) {
  const k = JSON.stringify([el.gen, el.w, el.params, vars.nr, vars.row, Math.floor(vars.now / 6e4), vars.i, needFonts(el).every(([w, f]) => loaded.has(w + f))]); if (heights.has(k)) return heights.get(k);
  mc.save(); mc.letterSpacing = '0px'; let h = 40; try { h = Math.ceil(GENS[el.gen].draw(mc, el.w, 0, { ...GENS[el.gen].def(), ...el.params }, vars)) || 40; } catch {} mc.restore(); if (heights.size > 300) heights.clear(); heights.set(k, h); return h;
}
/** Dimensiunea reală (unele elemente își calculează singure înălțimea). */
export function sizeOf(el, vars, page) {
  if (el.type === 'frame' && el.page && page) return { x: 0, y: 0, w: page.w, h: page.h, rot: 0 };
  let h = el.h; if (el.type === 'text' && el.autoH && !el.fit && !el.arc) h = layoutText(el, vars).height; else if (el.type === 'table') h = layoutTable(el, vars).height; else if (autoGen(el)) h = genHeight(el, vars);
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
    const ov = el.type === 'text' && el.fx !== 'invert' && !el.border ? Math.ceil(Math.min(120, el.size * .3)) : 0, cv = document.createElement('canvas'); cv.width = Math.max(1, B.w) + 2 * ov; cv.height = Math.max(1, B.h) + 2 * ov; const c = cv.getContext('2d', { willReadFrequently: true });
    c.translate(B.w / 2 + ov, B.h / 2 + ov); c.rotate(b.rot * Math.PI / 180); c.translate(-b.w / 2, -b.h / 2); c.fillStyle = c.strokeStyle = '#000'; c.save();
    let res = {}; const { w, h } = b;
    try {
      if (el.type === 'text') drawText(c, el, vars, w, h); else if (el.type === 'code') res = drawCode(c, el, subst(el.text, vars), w, h) || {}; else if (el.type === 'image') drawImage(c, el, w, h); else if (el.type === 'shape') drawShape(c, el, w, h); else if (el.type === 'line') drawLine(c, el, w, h);
      else if (el.type === 'icon') { const s = Math.min(w, h); if (el.white) c.strokeStyle = c.fillStyle = '#fff'; stroke24(c, el.icon, (w - s) / 2, (h - s) / 2, s, el.stroke, el.solid); } else if (el.type === 'emoji') { const s = Math.min(w, h); c.font = `${s * .8}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(el.text, w / 2, h / 2 + s * .05); }
      else if (el.type === 'table') drawTable(c, el, vars); else if (el.type === 'frame') drawFrame(c, el, w, h); else if (el.type === 'draw') drawDraw(c, el, w, h); else if (el.type === 'gen' && !GENS[el.gen]) res = { error: 'Generator necunoscut.' }; else if (el.type === 'gen') GENS[el.gen].draw(c, w, h, { ...GENS[el.gen].def(), ...el.params }, vars);
    } catch (e) { res = { error: e.message }; }
    c.restore();
    if (res.error) { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#000'; c.lineWidth = 2; c.setLineDash([6, 6]); c.strokeRect(1, 1, w - 2, h - 2); const s = Math.min(48, w, h); stroke24(c, 'triangle-exclamation-point', w / 2 - s / 2, h / 2 - s / 2, s, 2); }
    binarize(c, cv.width, cv.height, el); r = { canvas: cv, ov, error: res.error, module: res.module };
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
