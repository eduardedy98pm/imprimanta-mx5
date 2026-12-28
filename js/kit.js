// Trusă comună de desen pentru elemente și generatoare.
import { subst } from './vars.js';
import { ICONS } from './icons-data.js';
export const rng = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const font = (px, w = 700, f = 'Onest') => `${w} ${px}px "${f}", sans-serif`;
export const MONO = 'JetBrains Mono';
export const center = (c, t, x, y, max) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y, max); };
export const rect = (c, x, y, w, h) => c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
export const box = (c, x, y, w, h, t = 2) => { rect(c, x, y, w, t); rect(c, x, y + h - t, w, t); rect(c, x, y, t, h); rect(c, x + w - t, y, t, h); };
export const lines = s => String(s).split('\n').map(x => x.trim()).filter(Boolean);
export const cells = s => lines(s).map(l => l.split('|').map(x => x.trim()));
export const num = v => parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')) || 0;
export const ro = (n, d = 2) => n.toFixed(d).replace('.', ',');
export function glyph(c, name, x, y, s, sw = 2) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.lineWidth = sw; c.lineCap = c.lineJoin = 'round'; c.setLineDash([]); c.stroke(new Path2D(ICONS[name] || '')); c.restore(); }
export function tick(c, x, y, s, kind = 'square') { if (kind === 'square') box(c, x, y, s, s, Math.max(2, s / 11)); else if (kind === 'circle') { c.lineWidth = Math.max(2, s / 11); c.beginPath(); c.arc(x + s / 2, y + s / 2, s / 2 - 1.5, 0, 7); c.stroke(); } }
/** Rupe textul pe rânduri; cuvintele mai late decât caseta se taie. */
export function wrap(c, text, w) {
  const out = [];
  for (const para of String(text).split('\n')) {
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
/** Așază conținut de sus în jos; y final devine înălțimea elementului. */
export class Flow {
  constructor(c, w, fs = 26, v = null) { Object.assign(this, { c, w, fs, v, y: 0 }); }
  s(t) { return this.v ? subst(t, this.v) : String(t ?? ''); }
  gap(n) { this.y += n; return this; }
  rule(t = 2, x = 0, w = this.w - x) { rect(this.c, x, this.y, w, t); this.y += t; return this; }
  dash(t = 2) { for (let x = 0; x < this.w; x += 14) rect(this.c, x, this.y, 8, t); this.y += t; return this; }
  /** Text cu rupere pe rânduri. Întoarce înălțimea folosită. */
  text(t, { size = this.fs, bold = false, align = 'left', x = 0, w = this.w - x, lh = 1.25, f = 'Onest', keep = false } = {}) {
    const c = this.c, y0 = this.y; c.font = font(size, bold ? 700 : 400, f); c.textBaseline = 'middle'; const L = wrap(c, this.s(t), w);
    c.textAlign = align; L.forEach((l, i) => c.fillText(l, align === 'left' ? x : align === 'right' ? x + w : x + w / 2, Math.round(this.y + size * lh * (i + .52)))); const h = Math.ceil(L.length * size * lh); if (!keep) this.y = y0 + h; return h;
  }
  title(t, size = this.fs * 1.45, o = {}) { if (this.s(t).trim()) { this.text(t, { size, bold: true, lh: 1.15, ...o }); this.gap(size * .18).rule(4).gap(size * .22); } return this; }
  /** Bandă neagră cu text alb. */
  band(t, { size = this.fs, align = 'left', pad = 6, x = 0, w = this.w - x } = {}) { const c = this.c; c.font = font(size, 700); const L = wrap(c, this.s(t), w - 2 * pad - 4), h = Math.ceil(L.length * size * 1.2 + 2 * pad); rect(c, x, this.y, w, h); c.fillStyle = '#fff'; const y = this.y; this.y += pad; this.text(t, { size, bold: true, align, x: x + pad + 2, w: w - 2 * pad - 4, lh: 1.2 }); c.fillStyle = '#000'; this.y = y + h; return this; }
  /** Rând cu mai multe coloane [{t, w, align, bold, f}], w = pondere. */
  row(cols, { size = this.fs, pad = 6, grid = 0, min = 0 } = {}) {
    const tot = cols.reduce((a, k) => a + k.w, 0), y = this.y; let x = 0, h = min; const pos = cols.map(k => { const w = k.w / tot * this.w, p = [x, w]; x += w; return p; });
    cols.forEach((k, i) => { this.y = y + pad / 2; h = Math.max(h, this.text(k.t ?? '', { size, x: pos[i][0] + (grid || i ? pad : 0), w: pos[i][1] - (grid ? 2 * pad : i ? pad : 0), align: k.align, bold: k.bold, f: k.f, lh: 1.2 }) + pad); });
    if (grid) { cols.forEach((_, i) => i && rect(this.c, pos[i][0], y, grid, h)); rect(this.c, 0, y, grid, h); rect(this.c, this.w - grid, y, grid, h); rect(this.c, 0, y + h - grid, this.w, grid); } this.y = y + h; return this;
  }
  write(n, step = this.fs * 1.7, x = 0) { for (let i = 0; i < n; i++) { this.y += step; rect(this.c, x, this.y - 2, this.w - x, 1); } return this; }
}
// descrieri de parametri
export const P = {
  range: (label, min, max, step = 1) => ({ label, type: 'range', min, max, step }), text: (label) => ({ label, type: 'text' }), area: (label) => ({ label, type: 'textarea' }), toggle: label => ({ label, type: 'toggle' }), sel: (label, options) => ({ label, type: 'select', options }),
  fs: { label: 'Mărimea textului', type: 'range', min: 14, max: 60, step: 1 }, seed: { label: 'Variantă', type: 'seed' }, date: label => ({ label, type: 'date' }), time: label => ({ label, type: 'time' }),
};
