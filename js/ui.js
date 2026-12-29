// Mici ajutoare de interfață.
import { ICONS } from './icons-data.js';
export function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) if (v == null || v === false) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && typeof v !== 'string') e[k] = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); return e;
}
export function icon(name, size = 20, sw = 1.9) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  p.setAttribute('d', ICONS[name] || ''); s.append(p); return s;
}
let uid = 0;
const wrap = (label, ctl, extra) => { const id = ctl.id || (ctl.id = 'c' + ++uid); return h('div', { class: 'field' }, h('label', { for: id }, label), extra, ctl); };
export const btn = (label, ic, onclick, cls = '', o = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...o }, ic && icon(ic, 19), label && h('span', {}, label));
export const ibtn = (label, ic, onclick, cls = '', o = {}) => h('button', { type: 'button', class: 'ibtn ' + cls, onclick, title: label, 'aria-label': label, ...o }, icon(ic));
export function range(label, value, min, max, step, on, fmt = '') {
  const r = h('input', { type: 'range', min: String(min), max: String(max), step: String(step) }), n = h('input', { type: 'number', step: String(step), 'aria-label': label, class: 'num' }); r.value = value; n.value = value;
  const fill = () => r.style.setProperty('--v', (r.value - min) / (max - min) * 100 + '%'); fill();
  r.addEventListener('input', () => { n.value = r.value; fill(); on(+r.value); }); n.addEventListener('input', () => { if (n.value !== '' && isFinite(n.value)) { r.value = n.value; fill(); on(+n.value); } }); n.addEventListener('blur', () => { if (n.value === '') n.value = r.value; });
  const f = wrap(label, r, h('span', { class: 'numwrap' }, n, fmt && h('small', {}, fmt))); f.classList.add('range'); return f;
}
export const text = (label, value, on, o = {}) => wrap(label, h('input', { type: 'text', value: String(value ?? ''), oninput: e => on(e.target.value), ...o }));
export const area = (label, value, on, o = {}) => wrap(label, h('textarea', { rows: String(o.rows || 3), value: String(value ?? ''), oninput: e => on(e.target.value), placeholder: o.placeholder }));
export function select(label, value, options, on) { const s = h('select', { onchange: e => on(e.target.value) }, Object.entries(options).map(([k, v]) => h('option', { value: k }, v))); s.value = value; return wrap(label, s); }
export function toggle(label, value, on) { const id = 'c' + ++uid; return h('label', { class: 'toggle', for: id }, h('span', {}, label), h('input', { type: 'checkbox', id, role: 'switch', checked: !!value, onchange: e => on(e.target.checked) })); }
export function seg(label, value, options, on) {
  const g = h('div', { class: 'seg', role: 'group', 'aria-label': label }), draw = v => [...g.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  g.append(...Object.entries(options).map(([k, v]) => h('button', { type: 'button', 'data-v': k, title: v.t || null, 'aria-label': v.t || null, onclick: () => { draw(k); on(k); } }, v.i ? icon(v.i, 18) : v.l ?? v))); draw(value);
  return label ? h('div', { class: 'field' }, h('span', { class: 'lab' }, label), g) : g;
}
/** Imprimanta-pisică, desenată pentru cardul de conectare. */
export function printerArt() {
  const t = document.createElement('template'); t.innerHTML = '<svg class="art" viewBox="0 0 96 104" aria-hidden="true"><ellipse cx="49" cy="97" rx="38" ry="5" fill="#0002"/><path d="M27 48V9l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3v39z" fill="#fff"/><path d="M34 19h28M34 27h20M34 35h24" stroke="#17171a" stroke-width="3" stroke-linecap="round"/><path d="M14 57c-3-10-3-18-1-22 7 0 13 4 17 9h36c4-5 10-9 17-9 2 4 2 12-1 22 3 5 4 10 4 16 0 15-10 23-23 23H33c-13 0-23-8-23-23 0-6 1-11 4-16Z" fill="#26262b"/><path d="M82 57c3 5 4 10 4 16 0 15-10 23-23 23H50c17-4 29-16 32-39Z" fill="#17171a"/><path d="M27 48h42" stroke="#000" stroke-width="4" stroke-linecap="round"/><circle cx="34" cy="68" r="4.500" fill="#fff"/><circle cx="62" cy="68" r="4.500" fill="#fff"/><path d="m42 77 6 4 6-4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'; return t.content.firstChild;
}
export const row = (...k) => h('div', { class: 'row' }, ...k);
export const group = (title, ...k) => h('section', { class: 'group' }, title && h('h3', {}, title), ...k);
export const more = (title, ...k) => h('details', { class: 'more' }, h('summary', {}, title), ...k);
export const note = (t, cls = '') => h('p', { class: 'note ' + cls }, t);
export function toast(msg, kind = '') { const t = h('div', { class: 'toast ' + kind, role: 'status' }, msg), box = document.getElementById('toasts'); [...box.children].filter(x => x.textContent === msg).forEach(x => x.remove()); box.append(t); setTimeout(() => t.remove(), kind === 'bad' ? 7000 : 3200); }
export function dialog(title, body, actions = []) {
  return new Promise(ok => { const d = h('dialog', {}, h('header', {}, h('h2', {}, title), ibtn('Închide', 'x', () => d.close())), h('div', { class: 'dbody' }, body), actions.length > 0 && h('footer', {}, actions.map(a => btn(a.label, a.icon, async () => { if (a.run && await a.run() === false) return; d.returnValue = a.value || a.label; d.close(d.returnValue); }, a.cls)))); d.addEventListener('close', () => { d.remove(); ok(d.returnValue); }); document.body.append(d); d.showModal(); });
}
export function pickFile(accept, { multiple = false, capture } = {}) { return new Promise(ok => { const i = h('input', { type: 'file', accept, multiple, capture }); i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; i.click(); }); }
export function saveBlob(blob, name) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
