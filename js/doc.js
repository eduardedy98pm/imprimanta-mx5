// Documentul: pagină, compunerea elementelor și construirea lucrării de tipărit.
import { MM, make, newId, prepare, renderElement } from './elements.js';
import { makeVars } from './vars.js';
import { WIDTH } from './protocol.js';
import { bitmap, rotate, mirror, invert, crop, stack } from './raster.js';

export const HEAD_MM = WIDTH / MM; // 48 mm
/** page: across = lățimea pe rolă (mm), len = lungimea (mm), auto = lungime după conținut, land = culcat */
export const newPage = (o = {}) => ({ across: 48, len: 60, auto: true, land: false, margin: 1, shape: 'rect', bg: 'white', ...o });
export const newDoc = (name = 'Fără titlu', page = {}, els = []) => ({ id: newId(), name, updated: Date.now(), page: newPage(page), els, series: { start: 1, step: 1, count: 1, pad: 3 }, data: null, multi: false });
export const pageDots = p => { const a = Math.round(p.across * MM), l = Math.round(p.len * MM); return p.land ? { w: l, h: a } : { w: a, h: l }; };

/** Desenează o pagină. {canvas, w, h, items:[{el, ...}]} */
export async function renderDoc(doc, vars = makeVars(doc)) {
  const els = doc.els.filter(e => !e.hidden && (e.only == null || e.only === vars.i)); await prepare(els);
  const page = pageDots(doc.page), P = doc.page, free = els.filter(e => !(e.type === 'frame' && e.page));
  const items = new Map(free.map(e => [e, renderElement(e, vars)]));
  if (P.auto) { let m = 0; for (const r of items.values()) m = Math.max(m, P.land ? r.x + r.w : r.y + r.h); const len = Math.min(16000, Math.max(5 * MM, m + Math.round(P.margin * MM))); if (P.land) page.w = len; else page.h = len; }
  for (const e of els) if (!items.has(e)) items.set(e, renderElement(e, vars, page));
  const canvas = document.createElement('canvas'); canvas.width = page.w; canvas.height = page.h; const c = canvas.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, page.w, page.h); c.imageSmoothingEnabled = false;
  for (const e of els) { const r = items.get(e); if (r.canvas) c.drawImage(r.canvas, r.x - (r.ov || 0), r.y - (r.ov || 0)); }
  return { canvas, w: page.w, h: page.h, items: els.map(el => ({ el, ...items.get(el) })) };
}
export function toBitmap(canvas) { const { width: w, height: h } = canvas, d = canvas.getContext('2d').getImageData(0, 0, w, h).data, b = bitmap(w, h); for (let i = 0; i < b.d.length; i++) b.d[i] = d[i * 4] < 128 ? 1 : 0; return b; }
export function toCanvas(b) { const cv = document.createElement('canvas'); cv.width = b.w; cv.height = b.h; const c = cv.getContext('2d'), id = c.createImageData(b.w, b.h); for (let i = 0; i < b.d.length; i++) { const p = i * 4; id.data[p] = id.data[p + 1] = id.data[p + 2] = b.d[i] ? 0 : 255; id.data[p + 3] = 255; } c.putImageData(id, 0, 0); return cv; }

/** Câte bucăți diferite sunt: rânduri CSV, numărătoare sau foi separate (el.only). */
export const seriesCount = doc => Math.max(doc.data?.rows.length || Math.max(1, Math.round(+doc.series?.count) || 1), ...doc.els.map(e => (e.only ?? 0) + 1));

/** Așază o pagină pe capul de 384 de puncte; dacă e mai lată, o taie în fâșii. */
export function layPage(b, doc, s) {
  let r = doc.page.land ? rotate(b, 90) : b; if (s.flip) r = rotate(r, 180); if (s.mirror) r = mirror(r); if (s.invert) r = invert(r);
  if (r.w > WIDTH) return Array.from({ length: Math.ceil(r.w / WIDTH) }, (_, i) => crop(r, i * WIDTH, 0, WIDTH, r.h));
  const x = (s.align === 'left' ? 0 : s.align === 'right' ? WIDTH - r.w : Math.round((WIDTH - r.w) / 2)) + Math.round((s.offset || 0) * MM);
  return [crop(r, -x, 0, WIDTH, r.h)];
}
export async function buildJob(doc, s, { from = 0, to = seriesCount(doc) } = {}) {
  const parts = [], errors = new Set(), now = new Date(), gap = Math.round(s.gap * MM); let pages = 0;
  for (let i = from; i < to; i++) {
    const r = await renderDoc(doc, makeVars(doc, i, now)); r.items.forEach(x => x.error && errors.add(x.error));
    const strips = layPage(toBitmap(r.canvas), doc, s);
    for (let k = 0; k < s.copies; k++) for (const p of strips) {
      if (pages++) { const g = bitmap(WIDTH, Math.max(gap, s.cut ? 9 : 0)), y = g.h >> 1; if (s.cut) for (let x = 0; x < WIDTH; x++) if (x % 16 < 9) g.d[y * WIDTH + x] = g.d[(y + 1) * WIDTH + x] = 1; if (g.h) parts.push(g); }
      parts.push(p); if (parts.reduce((a, b) => a + b.h, 0) > 160000) throw new Error('Lucrarea depășește 20 de metri. Tipărește seria pe bucăți.');
    }
    if (i % 5 === 4) await new Promise(r => setTimeout(r));
  }
  return { bitmap: stack(parts, WIDTH), pages, errors: [...errors] };
}
export { make };
