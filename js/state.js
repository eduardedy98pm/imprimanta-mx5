// Starea aplicației: documentul curent, selecția, istoricul și setările de tipărire.
import { newDoc } from './doc.js';
import * as store from './store.js';
const bus = new EventTarget();
export const on = (ev, f) => bus.addEventListener(ev, f);
export const emit = ev => bus.dispatchEvent(new Event(ev));

export const PROFILES = {
  paper: { label: 'Hârtie', energy: 25, speed: 36, feed: 12, gap: 3 },
  sticker: { label: 'Autocolant', energy: 40, speed: 42, feed: 12, gap: 3 },
  photo: { label: 'Fotografie', energy: 25, speed: 50, feed: 12, gap: 3 },
};
const BASE = { profile: 'paper', copies: 1, cut: false, flip: false, mirror: false, invert: false, align: 'center', offset: 0, chunk: 180, delay: 20, compress: false, feedMode: 'lines', mode: 1, quality: 0x32 };
export const S = { doc: newDoc(), sel: null, idx: 0, print: { ...BASE, ...store.pref.get('print', {}) }, profiles: { ...structuredClone(PROFILES), ...store.pref.get('profiles', {}) }, undo: [], redo: [] };
S.print.copies = 1; if (!S.profiles[S.print.profile]) S.print.profile = 'paper';
/** Setările de tipărire efective: profilul hârtiei + opțiunile generale. */
export const printSettings = () => ({ ...S.print, ...S.profiles[S.print.profile] });
export function setPrint(o) { for (const [k, v] of Object.entries(o)) (k in PROFILES.paper ? S.profiles[S.print.profile] : S.print)[k] = v; store.pref.set('print', S.print); store.pref.set('profiles', S.profiles); emit('print'); }

const snap = () => ({ ...S.doc, page: { ...S.doc.page }, series: { ...S.doc.series }, els: S.doc.els.map(e => ({ ...e })) });
let lastKey = null, lastT = 0, saveT;
/** Orice modificare trece pe aici. key grupează schimbările continue (glisoare, tras cu degetul) într-un singur pas. */
export function change(fn, key = null) {
  const now = Date.now(); if (!key || key !== lastKey || now - lastT > 900) { S.undo.push(snap()); if (S.undo.length > 80) S.undo.shift(); S.redo = []; }
  lastKey = key; lastT = now; fn(S.doc); S.doc.updated = now; emit('doc'); save();
}
export function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 500); }
export async function saveNow() { clearTimeout(saveT); if (!S.doc.els.length) return; try { await store.put('docs', snap()); store.pref.set('last', S.doc.id); } catch (e) { emit('savefail'); } }
function travel(a, b) { if (!a.length) return; b.push(snap()); S.doc = a.pop(); lastKey = null; if (!S.doc.els.some(e => e.id === S.sel)) S.sel = null; emit('doc'); emit('sel'); save(); }
export const undo = () => travel(S.undo, S.redo), redo = () => travel(S.redo, S.undo);
export function open(doc) { saveNow(); S.doc = doc; S.sel = null; S.idx = 0; S.undo = []; S.redo = []; lastKey = null; emit('open'); emit('doc'); emit('sel'); }
export const selected = () => S.doc.els.find(e => e.id === S.sel) || null;
export function select(id) { if (S.sel === id) return; S.sel = id; emit('sel'); }
/** Modifică elementul selectat. */
export const patch = (o, key) => { const id = S.sel; change(d => Object.assign(d.els.find(e => e.id === id) || {}, o), key === undefined ? id + Object.keys(o).join() : key); };
