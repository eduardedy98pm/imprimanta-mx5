// Adăugarea elementelor: ajutoare pentru coduri, pictograme, desen, imagini.
import { S, change, select } from './state.js';
import { h, icon, btn, ibtn, text, select as sel, toggle, range, dialog, note, toast } from './ui.js';
import { make, FONTS, sizeOf, autoGen, prepare } from './elements.js';
import { makeVars } from './vars.js';
import { ICON_CATS } from './icons-data.js';
import { dropSpot } from './stage.js';
import { MM } from './elements.js';

export function add(type, o = {}, at = null) {
  const el = make(type, o), pw = Math.round((S.doc.page.land ? (S.doc.page.auto ? 368 / MM : S.doc.page.len) : S.doc.page.across) * MM);
  if (el.w > pw - 8) { const k = (pw - 8) / el.w; el.w = Math.round(el.w * k); if (!['text', 'line'].includes(type)) el.h = Math.round(el.h * k); }
  const ph = Math.round((S.doc.page.land ? S.doc.page.across : S.doc.page.auto ? 1e4 : S.doc.page.len) * MM);
  if (S.doc.multi) el.only = S.idx;
  if (autoGen(el)) { if (!S.doc.page.auto && !S.doc.page.land) { if (!S.doc.els.length) change(d => { d.page = { ...d.page, auto: true }; }); else if (sizeOf(el, makeVars(S.doc)).h > ph) toast('E mai lung decât eticheta. Alege „Rolă continuă” în Pagină.'); } }
  else if (el.h > ph - 8 && type !== 'text' && type !== 'frame') { const k = (ph - 8) / el.h; el.h = Math.round(el.h * k); el.w = Math.round(el.w * k); }
  Object.assign(el, at || (type === 'frame' ? { x: 0, y: 0 } : dropSpot(el))); change(d => { type === 'frame' && el.page ? d.els.unshift(el) : d.els.push(el); }); select(el.id); return el;
}

/** Adaugă deodată mai multe elemente așezate relativ la (0, 0), pe 368 de puncte lățime. */
export async function addGroup(els) {
  await prepare(els); const v = makeVars(S.doc), pw = Math.round((S.doc.page.land ? 48 : S.doc.page.across) * MM), k = Math.min(1, (pw - 16) / 368); let h = 0; for (const e of els) h = Math.max(h, e.y + sizeOf(e, v).h);
  const at = dropSpot({ w: 368 * k, h: h * k }); for (const e of els) { if (k < 1) { for (const p of ['x', 'y', 'w', 'h', 'size']) if (e[p]) e[p] = Math.round(e[p] * k); } e.x += at.x; e.y += at.y; if (S.doc.multi) e.only = S.idx; } change(d => { d.els.push(...els); }); select(null);
}

/** Citește o imagine și o micșorează la ce are rost pentru 8 puncte/mm. */
export async function readImage(file, max = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode().catch(() => { throw new Error('Fișierul nu poate fi citit ca imagine.'); });
    const svg = /svg/.test(file.type), iw = im.naturalWidth || 800, ih = im.naturalHeight || 800, k = svg ? 1200 / Math.max(iw, ih) : Math.min(1, max / Math.max(iw, ih)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return { src: /png|svg|gif/.test(file.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .92), w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}
export async function addImage(file, over = {}) { try { const r = await readImage(file); return add('image', { src: r.src, w: 368, h: Math.round(368 * r.h / r.w), ...over }); } catch (e) { toast(e.message, 'bad'); } }

export function iconPicker(cb, start = '') {
  const grid = h('div', { class: 'iconscroll' }), norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const fill = q => { q = norm(q.trim()); const out = []; for (const [c, list] of Object.entries(ICON_CATS)) { const m = list.filter(([k, t]) => !q || k.includes(q) || t.includes(q) || norm(c).includes(q)); if (m.length) out.push(h('h3', {}, c), h('div', { class: 'icongrid' }, m.map(([k, t]) => h('button', { type: 'button', title: t, 'aria-label': t, onclick: () => { cb(k); grid.closest('dialog').close(); } }, icon(k, 28, 1.7))))); } grid.replaceChildren(...(out.length ? out : [note('Nicio pictogramă pentru căutarea asta. Încearcă „casă”, „mâncare”, „atenție”.')])); };
  fill(start); return dialog('Pictograme', [h('input', { type: 'search', value: start, placeholder: 'Caută: cafea, cheie, atenție…', 'aria-label': 'Caută pictograme', oninput: e => fill(e.target.value) }), grid]);
}

// ---------- asistent pentru coduri QR ----------
const esc = s => String(s).replace(/([\\;,:"])/g, '\\$1'), vesc = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), enc = encodeURIComponent, tel = s => s.replace(/[^\d+]/g, ''), wa = s => tel(s).replace(/^\+|^00/, '').replace(/^0(?=\d{9}$)/, '40'), dt = s => s.replace(/[-:]/g, '') + '00';
export const QR_KINDS = {
  link: { l: 'Link', i: 'link', f: { u: ['Adresă web', 'url'] }, make: v => /^[a-z][a-z0-9+.-]*:/i.test(v.u) ? v.u : 'https://' + v.u, need: 'u' },
  wifi: { l: 'Wi-Fi', i: 'wifi', f: { s: ['Numele rețelei'], p: ['Parola'], t: ['Securitate', { WPA: 'WPA / WPA2 / WPA3', WEP: 'WEP', nopass: 'Fără parolă' }], h: ['Rețea ascunsă', 'toggle'] }, make: v => `WIFI:T:${v.t || 'WPA'};S:${esc(v.s)};${v.t === 'nopass' ? '' : `P:${esc(v.p || '')};`}${v.h ? 'H:true;' : ''};`, need: 's' },
  contact: { l: 'Contact', i: 'contact', f: { fn: ['Prenume'], ln: ['Nume'], o: ['Firmă'], t: ['Telefon', 'tel'], e: ['Email', 'email'], u: ['Site', 'url'], a: ['Adresă'] }, make: v => ['BEGIN:VCARD', 'VERSION:3.0', `N:${vesc(v.ln || '')};${vesc(v.fn || '')}`, `FN:${vesc([v.fn, v.ln].filter(Boolean).join(' '))}`, v.o && 'ORG:' + vesc(v.o), v.t && 'TEL:' + tel(v.t), v.e && 'EMAIL:' + v.e, v.u && 'URL:' + v.u, v.a && `ADR:;;${vesc(v.a)};;;;`, 'END:VCARD'].filter(Boolean).join('\n'), need: 'fn' },
  phone: { l: 'Telefon', i: 'phone', f: { t: ['Număr', 'tel'] }, make: v => 'tel:' + tel(v.t), need: 't' },
  whatsapp: { l: 'WhatsApp', i: 'message-circle', f: { t: ['Număr (cu prefix de țară)', 'tel'], m: ['Mesaj'] }, make: v => `https://wa.me/${wa(v.t)}${v.m ? '?text=' + enc(v.m) : ''}`, need: 't' },
  sms: { l: 'SMS', i: 'message-square', f: { t: ['Număr', 'tel'], m: ['Mesaj'] }, make: v => `SMSTO:${tel(v.t)}:${v.m || ''}`, need: 't' },
  email: { l: 'Email', i: 'mail', f: { t: ['Adresă', 'email'], s: ['Subiect'], m: ['Mesaj'] }, make: v => `mailto:${v.t}${v.s || v.m ? '?' + [v.s && 'subject=' + enc(v.s), v.m && 'body=' + enc(v.m)].filter(Boolean).join('&') : ''}`, need: 't' },
  geo: { l: 'Locație', i: 'map-pin', f: { a: ['Latitudine (ex. 44.4268)'], o: ['Longitudine (ex. 26.1025)'] }, make: v => `geo:${v.a.replace(',', '.').trim()},${(v.o || '0').replace(',', '.').trim()}`, need: 'a' },
  event: { l: 'Eveniment', i: 'calendar-plus', f: { s: ['Titlu'], l: ['Loc'], a: ['Începe', 'datetime-local'], b: ['Se termină', 'datetime-local'] }, make: v => ['BEGIN:VEVENT', 'SUMMARY:' + vesc(v.s), v.l && 'LOCATION:' + vesc(v.l), v.a && 'DTSTART:' + dt(v.a), v.b && 'DTEND:' + dt(v.b), 'END:VEVENT'].filter(Boolean).join('\n'), need: 's' },
};
export function codeWizard(cb, kind = 'link') {
  const body = h('div', { class: 'wiz' }); let cur = kind, v = {};
  const fill = () => { const K = QR_KINDS[cur]; v = {}; body.replaceChildren(h('div', { class: 'chips' }, Object.entries(QR_KINDS).map(([k, x]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === cur), onclick: () => { cur = k; fill(); } }, icon(x.i, 16), x.l))), ...Object.entries(K.f).map(([k, [l, t]]) => t === 'toggle' ? toggle(l, false, x => { v[k] = x; }) : typeof t === 'object' ? sel(l, Object.keys(t)[0], t, x => { v[k] = x; }) : text(l, '', x => { v[k] = x; }, { type: t || 'text', autocomplete: 'off', autocapitalize: ['url', 'email'].includes(t) ? 'off' : null }))); };
  fill(); return dialog('Cod QR pentru…', body, [{ label: 'Folosește', icon: 'check', cls: 'primary', run: () => { const K = QR_KINDS[cur]; if (!v[K.need]?.trim()) { toast(`Completează „${K.f[K.need][0]}”.`, 'bad'); return false; } cb(K.make(v), cur, v); } }]);
}

// ---------- desen liber ----------
export function drawDialog(el = null) {
  const W = 384, H = 384, cv = h('canvas', { width: W, height: H, class: 'sketch', 'aria-label': 'Suprafață de desen' }), c = cv.getContext('2d'); let st = el ? el.strokes.map(s => [...s]) : [], size = el?.stroke || 6, cur = null, ox = 0, oy = 0;
  if (el) { ox = Math.max(0, (W - el.sw) / 2); oy = Math.max(0, (H - el.sh) / 2); st = st.map(s => s.map((v, i) => v + (i & 1 ? oy : ox))); }
  const paint = () => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round'; c.lineWidth = size; c.strokeStyle = '#000'; for (const s of st) { c.beginPath(); c.moveTo(s[0], s[1]); if (s.length === 2) c.lineTo(s[0] + .01, s[1]); for (let i = 2; i < s.length; i += 2) c.lineTo(s[i], s[i + 1]); c.stroke(); } };
  const pt = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); cur = pt(e); st.push(cur); paint(); }); cv.addEventListener('pointermove', e => { if (!cur) return; for (const q of e.getCoalescedEvents?.() || [e]) cur.push(...pt(q)); paint(); }); cv.addEventListener('pointerup', () => { cur = null; }); cv.addEventListener('pointercancel', () => { cur = null; }); paint();
  return dialog('Desen liber', [cv, range('Grosime', size, 1, 40, 1, v => { size = v; paint(); }), h('div', { class: 'row' }, btn('Înapoi', 'undo-2', () => { st.pop(); paint(); }), btn('Șterge tot', 'eraser', () => { st = []; paint(); }))], [{ label: el ? 'Salvează desenul' : 'Adaugă pe foaie', icon: 'check', cls: 'primary', run: () => {
    if (!st.length) { toast('Desenează ceva mai întâi.', 'bad'); return false; }
    const xs = st.flatMap(s => s.filter((_, i) => !(i & 1))), ys = st.flatMap(s => s.filter((_, i) => i & 1)), m = size / 2 + 1, x0 = Math.min(...xs) - m, y0 = Math.min(...ys) - m, sw = Math.ceil(Math.max(...xs) + m - x0), sh = Math.ceil(Math.max(...ys) + m - y0), strokes = st.map(s => s.map((v, i) => v - (i & 1 ? y0 : x0)));
    if (el) change(d => Object.assign(d.els.find(e => e.id === el.id), { strokes, sw, sh, stroke: size, w: Math.round(sw * el.w / el.sw), h: Math.round(sh * el.h / el.sh) })); else add('draw', { strokes, sw, sh, w: sw, h: sh, stroke: size });
  } }]);
}
