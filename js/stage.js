// Planșa: previzualizare la nivel de punct, selecție, mutare, redimensionare, rotire.
import { S, on, emit, change, select, selected, patch } from './state.js';
import { renderDoc, pageDots, seriesCount } from './doc.js';
import { makeVars } from './vars.js';
import { boundsOf, keepsRatio, titleOf, autoGen, MM } from './elements.js';
import { h } from './ui.js';

const stage = document.getElementById('stage'), paper = h('div', { class: 'paper' }), layer = h('div', { class: 'boxes' }), over = h('div', { class: 'over', hidden: true }), gx = h('i', { class: 'gx' }), gy = h('i', { class: 'gy' }), dims = document.getElementById('dims'), tip = h('div', { class: 'empty' });
let canvas = null, busy = false, dirty = false, z = 1, userZoom = 1; export let last = null;
const handles = { nw: 1, ne: 1, sw: 1, se: 1, e: 1, s: 1, rot: 1 };
over.append(...Object.keys(handles).map(k => h('b', { class: 'h ' + k, 'data-h': k }))); paper.append(layer, gx, gy, over); stage.append(paper, tip);
tip.append(h('strong', {}, 'Foaia e goală'), h('span', {}, 'Adaugă un element sau pornește de la un șablon.'));

export async function draw() {
  if (busy) { dirty = true; return; } busy = true;
  try { do { dirty = false; S.idx = Math.min(S.idx, seriesCount(S.doc) - 1); last = await renderDoc(S.doc, makeVars(S.doc, S.idx)); show(); } while (dirty); } finally { busy = false; }
}
function show() {
  if (canvas) canvas.replaceWith(last.canvas); else paper.prepend(last.canvas); canvas = last.canvas; layout(); emit('drawn');
}
export function layout() {
  if (!last) return; const W = stage.clientWidth - 40, H = stage.clientHeight - 56, land = S.doc.page.land;
  const fit = land ? Math.min(H / last.h, 1.4, Math.max(W / last.w, .5)) : Math.min(W / last.w, 1.4, Math.max(H / last.h, .8)); z = Math.max(.1, fit * userZoom);
  paper.style.width = last.w * z + 'px'; paper.style.height = last.h * z + 'px'; canvas.style.imageRendering = z * devicePixelRatio >= 1.5 ? 'pixelated' : 'auto'; paper.dataset.shape = S.doc.page.shape; paper.toggleAttribute('data-roll', !!S.doc.page.auto && !land && S.doc.page.shape === 'rect'); tip.hidden = S.doc.els.length > 0;
  dims.textContent = `${fmt(last.w)} × ${fmt(last.h)} mm`;
  layer.replaceChildren(...[...last.items].filter(i => !i.el.locked).sort((a, b) => !(a.el.type === 'frame' && a.el.page) - !(b.el.type === 'frame' && b.el.page)).map(({ el, box }) => { const d = h('div', { class: 'box', 'data-id': el.id, title: titleOf(el) }); place(d, box); return d; })); placeOver();
}
const fmt = v => (v / MM).toFixed(1).replace(/\.0$/, '').replace('.', ',');
const place = (d, b) => { d.style.cssText = `left:${b.x * z}px;top:${b.y * z}px;width:${b.w * z}px;height:${b.h * z}px;transform:rotate(${b.rot}deg)`; };
function placeOver() {
  const it = last?.items.find(i => i.el.id === S.sel); over.hidden = !it; if (!it) return; place(over, it.box); const pg = it.el.type === 'frame' && it.el.page;
  over.classList.toggle('fixed', !!(pg || it.el.locked)); over.classList.toggle('auto', (it.el.type === 'text' && it.el.autoH && !it.el.fit && !it.el.arc) || it.el.type === 'table' || autoGen(it.el)); over.classList.toggle('tiny', Math.min(it.box.w, it.box.h) * z < 34);
}
export function zoom(k) { userZoom = k === 0 ? 1 : Math.max(.3, Math.min(5, userZoom * k)); layout(); }

// ---------- gesturi ----------
stage.addEventListener('pointerdown', e => { if (e.target === stage || e.target === paper || e.target === canvas || e.target === layer) select(null); });
layer.addEventListener('click', e => { const id = e.target.dataset.id; if (id) select(id); });
layer.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.target.dataset.id) { select(e.target.dataset.id); placeOver(); start(e, null); } });
over.addEventListener('pointerdown', e => { e.preventDefault(); start(e, e.target.dataset.h); });
over.addEventListener('dblclick', () => emit('edit'));

function start(e, hd) {
  const el = selected(), it = last?.items.find(i => i.el.id === S.sel); if (!el || !it || el.locked) return; over.setPointerCapture?.(e.pointerId);
  const o = { ...el, h: it.box.h }, sx = e.clientX, sy = e.clientY, key = 'g' + Date.now(), a = o.rot * Math.PI / 180, rc = paper.getBoundingClientRect(); let moved = false;
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return; const dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z; if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return; moved = true;
    if (!hd) { const p = snapMove(o, o.x + dx, o.y + dy, ev.altKey); patch(p, key); return; }
    if (hd === 'rot') { const cx = rc.left + (o.x + o.w / 2) * z, cy = rc.top + (o.y + o.h / 2) * z; let d = Math.round(Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90); const q = Math.round(d / 45) * 45; if (Math.abs(d - q) < 5) d = q; const hh = o.h - el.h; patch({ rot: ((d % 360) + 360) % 360, ...(hh ? { h: o.h } : {}) }, key); return; }
    const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a), sX = hd.includes('w') ? -1 : 1, sY = hd.includes('n') ? -1 : 1;
    let w = hd === 's' ? o.w : Math.max(8, o.w + u * sX), H = hd === 'e' ? o.h : Math.max(4, o.h + v * sY); const corner = hd.length === 2, out = {};
    if (corner && (keepsRatio(el) || el.type === 'text' && !el.fit || el.type === 'table' || autoGen(el))) { const k = Math.max(.05, (w / o.w + H / o.h) / 2); w = o.w * k; H = o.h * k; if (el.type === 'text' || el.type === 'table') { out.size = Math.max(6, Math.round(o.size * k)); if (el.pad) out.pad = Math.round(o.pad * k); } else if (autoGen(el) && o.params.fs) out.params = { ...o.params, fs: Math.max(10, Math.round(o.params.fs * k)) }; }
    w = Math.round(w); H = Math.round(H); const ox = (w - o.w) / 2 * sX, oy = (H - o.h) / 2 * sY, cx = o.x + o.w / 2 + ox * Math.cos(a) - oy * Math.sin(a), cy = o.y + o.h / 2 + ox * Math.sin(a) + oy * Math.cos(a);
    patch({ ...out, w, h: H, x: Math.round(cx - w / 2), y: Math.round(cy - H / 2) }, key);
  };
  const end = ev => {
    if (ev.pointerId !== e.pointerId) return; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); gx.style.display = gy.style.display = '';
    if (moved) emit('sel'); else if (!hd && ev.type === 'pointerup') { const t = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.classList?.contains('box')); if (t && t.dataset.id !== S.sel) select(t.dataset.id); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
function snapMove(o, x, y, free) {
  const b0 = boundsOf(o), B = { x: x + b0.x - o.x, y: y + b0.y - o.y, w: b0.w, h: b0.h }, m = S.doc.page.margin * MM, tol = 6 / z, X = [0, m, last.w / 2, last.w - m, last.w], Y = [0, m, ...(S.doc.page.auto && !S.doc.page.land ? [] : [last.h / 2, last.h - m, last.h])];
  for (const i of last.items) if (i.el.id !== o.id && !(i.el.type === 'frame' && i.el.page)) { X.push(i.x, i.x + i.w / 2, i.x + i.w); Y.push(i.y, i.y + i.h / 2, i.y + i.h); }
  const near = (c, p, s) => { let best = null; for (const t of c) for (const k of [0, .5, 1]) { const d = t - (p + s * k); if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t }; } return best; }, sx = free ? null : near(X, B.x, B.w), sy = free ? null : near(Y, B.y, B.h);
  gx.style.display = sx ? 'block' : ''; if (sx) gx.style.left = sx.t * z + 'px'; gy.style.display = sy ? 'block' : ''; if (sy) gy.style.top = sy.t * z + 'px';
  return { x: Math.round(x + (sx?.d || 0)), y: Math.round(y + (sy?.d || 0)) };
}
/** Alinierea la pagină. */
export function alignSel(k) {
  const it = last?.items.find(i => i.el.id === S.sel); if (!it) return; const m = S.doc.page.margin * MM, W = last.w, H = last.h, dx = { left: m - it.x, cx: (W - it.w) / 2 - it.x, right: W - m - it.w - it.x }[k] || 0, dy = { top: m - it.y, cy: (H - it.h) / 2 - it.y, bottom: H - m - it.h - it.y }[k] || 0;
  patch({ x: Math.round(it.el.x + dx), y: Math.round(it.el.y + dy) }, null); emit('sel');
}
on('doc', draw); on('sel', () => { if (last) placeOver(); }); new ResizeObserver(layout).observe(stage);
stage.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
document.fonts.addEventListener('loadingdone', () => { if (!busy) draw(); });
/** Punctul în care apar elementele noi: sub ultimul (pagină automată) sau pe centru. */
export function dropSpot(el) {
  const p = pageDots(S.doc.page), m = Math.round(S.doc.page.margin * MM), its = (last?.items || []).filter(i => !(i.el.type === 'frame' && i.el.page));
  if (S.doc.page.auto) { const end = its.reduce((a, i) => Math.max(a, S.doc.page.land ? i.x + i.w : i.y + i.h), 0); return S.doc.page.land ? { x: end ? end + 16 : m, y: Math.max(0, Math.round((p.h - el.h) / 2)) } : { x: Math.round((p.w - el.w) / 2), y: end ? end + 12 : m }; }
  const n = its.length % 5 * 8; return { x: Math.round((p.w - el.w) / 2) + n, y: Math.max(0, Math.round((p.h - el.h) / 2) + n) };
}
