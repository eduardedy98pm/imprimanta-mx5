// Panoul cu proprietățile elementului selectat și lista de straturi.
import { S, change, patch, select, selected, emit } from './state.js';
import { h, icon, btn, ibtn, range, text, area, select as sel, toggle, seg, row, group, more, note, dialog, pickFile, toast } from './ui.js';
import { FONTS, customFonts, SHAPES, FILLS, LINES, FRAMES, DEF, MM, newId, titleOf, sizeOf } from './elements.js';
import { DITHERS } from './raster.js';
import { CODES } from './codes.js';
import { GENS } from './generators.js';
import { makeVars } from './vars.js';
import { seriesCount } from './doc.js';
import * as stage from './stage.js';
import { readImage, iconPicker, drawDialog, codeWizard } from './add.js';

const elOp = f => change(d => { const i = d.els.findIndex(e => e.id === S.sel); if (i >= 0) f(d.els, i); });
export const removeSel = () => { if (!selected()) return; elOp((a, i) => a.splice(i, 1)); select(null); };
export const duplicate = () => { const el = selected(); if (!el) return; const c = { ...el, id: newId(), x: el.x + 16, y: el.y + 16 }; change(d => d.els.push(c)); select(c.id); };
export const order = k => elOp((a, i) => { const [e] = a.splice(i, 1); a.splice(k === 'top' ? a.length : k === 'bottom' ? 0 : Math.max(0, Math.min(a.length, i + k)), 0, e); });
const mm = v => +(v / MM).toFixed(2), P = (k, f = v => v) => v => patch({ [k]: f(v) }), again = f => v => { f(v); emit('sel'); };

/** Butoane care inserează câmpuri automate în textul din casetă. */
function fields(get, key) {
  const F = [['{data}', 'Data'], ['{data+30}', 'Peste 30 zile'], ['{ora}', 'Ora'], ['{nr}', 'Nr. serie'], ['{zi}', 'Ziua'], ['{luna}', 'Luna'], ...(S.doc.data?.cols || []).filter(Boolean).map(c => [`{${c.trim()}}`, c])];
  return h('div', { class: 'chips', 'aria-label': 'Inserează un câmp automat' }, F.map(([v, l]) => h('button', { type: 'button', class: 'chip', title: v, onpointerdown: e => e.preventDefault(), onclick: () => { const t = get(), a = t.selectionStart ?? t.value.length; t.setRangeText(v, a, t.selectionEnd ?? a, 'end'); patch({ [key]: t.value }); } }, l)));
}
const content = (label, el, rows = 3) => { const a = area(label, el.text, P('text'), { rows }), t = a.querySelector('textarea'); t.dataset.main = '1'; return [a, fields(() => t, 'text')]; };
const fontPick = el => { const s = sel('Font', el.font, Object.fromEntries([...FONTS, ...customFonts].map(f => [f, f])), P('font')); s.querySelectorAll('option').forEach(o => { o.style.fontFamily = `"${o.value}"`; }); return s; };

const forms = {
  text: el => [
    ...content('Text', el),
    fontPick(el), el.fit ? null : range('Mărime', el.size, 10, 300, 1, P('size'), 'pt'),
    row(seg('', el.align, { left: { i: 'text-align-start', t: 'Stânga' }, center: { i: 'text-align-center', t: 'Centru' }, right: { i: 'text-align-end', t: 'Dreapta' } }, P('align')),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Stil' }, [['bold', 'B', 'Aldin'], ['italic', 'I', 'Cursiv'], ['underline', 'U', 'Subliniat'], ['strike', 'S', 'Tăiat'], ['upper', 'AA', 'Majuscule']].map(([k, l, t]) => h('button', { type: 'button', class: 's-' + k, title: t, 'aria-label': t, 'aria-pressed': String(!!el[k]), onclick: e => { const v = !selected()[k]; patch({ [k]: v }); e.currentTarget.setAttribute('aria-pressed', String(v)); } }, l)))),
    seg('Efect', el.fx, { none: 'Normal', invert: 'Negativ', outline: 'Contur', shadow: 'Umbră' }, P('fx')),
    toggle('Potrivește mărimea în casetă', el.fit, again(v => patch(v ? { fit: true, autoH: false, h: Math.max(40, Math.round(sizeOf(el, makeVars(S.doc)).h)) } : { fit: false, autoH: true }))),
    more('Text: spațiere, chenar, arc', range('Distanța între rânduri', el.lh, .7, 2.5, .05, P('lh')), range('Distanța între litere', el.ls, -10, 40, 1, P('ls')), range('Arc (grade)', el.arc, -330, 330, 5, v => patch(v ? { arc: v, autoH: false, fit: false, h: selected().arc ? selected().h : Math.max(selected().h, Math.round(selected().w * .5)) } : { arc: 0, autoH: true }), '°'), range('Negru', el.tone, 0, 100, 5, P('tone'), '%'), range('Chenar', el.border, 0, 20, 1, P('border')), range('Colțuri', el.radius, 0, 80, 1, P('radius')), range('Spațiu interior', el.pad, 0, 60, 1, P('pad')), el.autoH ? null : seg('Pe verticală', el.valign, { top: 'Sus', middle: 'Mijloc', bottom: 'Jos' }, P('valign'))),
  ],
  code: el => {
    const it = stage.last?.items.find(i => i.el.id === el.id), d2 = CODES[el.kind].d2;
    return [
      sel('Tip de cod', el.kind, Object.fromEntries(Object.entries(CODES).map(([k, v]) => [k, v.label])), again(k => { const was = CODES[selected().kind], now = CODES[k], e = selected(); patch({ kind: k, ...(e.text === was.ex || k === 'aruco' && !/^\d+$/.test(e.text) ? { text: now.ex } : {}), ...(!!was.d2 !== !!now.d2 || k === 'pdf417' ? now.d2 && k !== 'pdf417' ? { w: 200, h: 200 } : { w: 368, h: 140, x: 8 } : {}) }); })),
      ...content('Conținut', el, 2), h('div', { id: 'codeinfo' }, codeInfo(it)), note(CODES[el.kind].hint),
      el.kind === 'qrcode' ? btn('Completează pentru Wi-Fi, contact, link…', 'wand-sparkles', () => codeWizard(t => { patch({ text: t }); emit('sel'); }), 'wide') : null,
      el.kind === 'qrcode' ? seg('Aspect', el.style, { square: 'Pătrate', soft: 'Rotunjit', dots: 'Puncte' }, P('style')) : null,
      el.kind === 'qrcode' ? seg('Corecție erori', el.ec, { L: '7%', M: '15%', Q: '25%', H: '30%' }, P('ec')) : null,
      d2 ? null : toggle('Arată textul sub cod', el.showText, P('showText')), range('Margine albă (module)', el.quiet, 0, 10, 1, P('quiet')),
    ];
  },
  image: el => [
    row(btn('Schimbă imaginea', 'image', async () => { const [f] = await pickFile('image/*'); if (f) { const r = await readImage(f); patch({ src: r.src }); } }), btn('Pe toată lățimea', 'move-horizontal', () => { const e = selected(), pw = Math.round((S.doc.page.land ? S.doc.page.len : S.doc.page.across) * MM); patch({ x: 0, w: pw, h: Math.round(e.h * pw / e.w) }); emit('sel'); })),
    sel('Tramă (cum devine alb-negru)', el.dither, DITHERS, P('dither')),
    range('Luminozitate', el.brightness, -100, 100, 1, P('brightness')), range('Contrast', el.contrast, -100, 100, 1, P('contrast')), range('Prag de negru', el.threshold, 10, 245, 1, P('threshold')),
    seg('Efect', el.effect, { none: 'Fără', edges: 'Contur', poster: 'Poster' }, P('effect')), toggle('Negativ', el.invert, P('invert')), toggle('Contrast automat', el.levels, P('levels')),
    more('Imagine: claritate, decupare, oglindire', range('Gamma', el.gamma, .3, 3, .05, P('gamma')), range('Claritate', el.sharpen, 0, 100, 1, P('sharpen')), seg('Încadrare', el.fit, { contain: 'Întreagă', cover: 'Umple', stretch: 'Întinde' }, P('fit')), range('Zoom', el.zoom, 20, 500, 1, P('zoom'), '%'), range('Decupare pe orizontală', el.cx, 0, 100, 1, P('cx'), '%'), range('Decupare pe verticală', el.cy, 0, 100, 1, P('cy'), '%'), range('Colțuri rotunjite', el.radius, 0, 50, 1, P('radius'), '%'), toggle('Oglindește orizontal', el.flipX, P('flipX')), toggle('Oglindește vertical', el.flipY, P('flipY')), toggle('Fundalul alb acoperă ce e dedesubt', el.opaque, P('opaque'))),
  ],
  shape: el => [sel('Formă', el.shape, SHAPES, again(P('shape'))), range('Contur', el.stroke, 0, 40, 1, P('stroke')), seg('Linie', el.dash, { solid: 'Continuă', dash: 'Întreruptă', dot: 'Puncte' }, P('dash')), sel('Umplere', el.fill, FILLS, again(P('fill'))), el.fill === 'gray' ? range('Cât de închis', el.tone, 5, 95, 5, P('tone'), '%') : null, el.shape === 'rect' ? range('Colțuri', el.radius, 0, 100, 1, P('radius')) : null],
  line: el => [sel('Model', el.style, LINES, P('style')), range('Grosime', el.stroke, 1, 30, 1, P('stroke'))],
  icon: el => [btn('Alege altă pictogramă', 'search', () => iconPicker(k => patch({ icon: k })), 'wide'), range('Grosime', el.stroke, .5, 4, .25, P('stroke')), toggle('Umplută', el.solid, P('solid')), toggle('Albă (pe fond negru)', el.white, P('white'))],
  emoji: el => [text('Emoji sau simbol', el.text, P('text'), { 'data-main': '1' }), sel('Tramă', el.dither, DITHERS, P('dither')), range('Luminozitate', el.brightness, -100, 100, 1, P('brightness')), range('Contrast', el.contrast, -100, 100, 1, P('contrast'))],
  table: el => [...content('Celule: coloane despărțite prin |', el, 5), fontPick(el), range('Mărime', el.size, 10, 80, 1, P('size'), 'pt'), seg('Linii', el.lines, { all: 'Toate', rows: 'Rânduri', none: 'Fără' }, P('lines')), seg('Aliniere', el.align, { left: 'Stânga', center: 'Centru', right: 'Dreapta' }, P('align')), toggle('Primul rând e antet', el.header, P('header')), text('Lățimi coloane (ex. 60 20 20, gol = automat)', el.cols, P('cols'), { inputmode: 'numeric' }), range('Spațiu în celule', el.pad, 0, 24, 1, P('pad'))],
  frame: el => [sel('Model', el.style, FRAMES, P('style')), range('Grosime', el.stroke, 1, 20, 1, P('stroke')), range('Distanța de la margine', el.inset, 0, 10, .5, P('inset'), 'mm'), toggle('Urmează marginea paginii', el.page, again(P('page')))],
  draw: el => [btn('Continuă desenul', 'pencil', () => drawDialog(el), 'wide'), range('Grosime', el.stroke, 1, 40, 1, P('stroke'))],
  gen: el => {
    const g = GENS[el.gen]; if (!g) return [note('Elementul vine dintr-o versiune mai nouă a aplicației.')]; const set = k => v => { const q = { ...g.def(), ...selected().params, [k]: v }; if (g.regen?.includes(k)) for (const [n, x] of Object.entries(g.params)) if (x.type === 'regen') { q[n] = x.make(q); const t = document.querySelector('#props .regen textarea'); if (t) t.value = q[n]; } patch({ params: q }, el.id + k); }, val = { ...g.def(), ...el.params };
    return Object.entries(g.params).map(([k, p]) => p.type === 'range' ? range(p.label, val[k], p.min, p.max, p.step, g.fixW ? v => { set(k)(v); patch({ w: g.fixW({ ...g.def(), ...selected().params }) }, el.id + k); } : set(k)) : p.type === 'toggle' ? toggle(p.label, val[k], set(k)) : p.type === 'select' ? sel(p.label, val[k], p.options, set(k)) : p.type === 'textarea' ? area(p.label, val[k], set(k), { rows: 5 }) : p.type === 'date' || p.type === 'time' ? text(p.label, val[k], set(k), { type: p.type }) : p.type === 'regen' ? [btn('Generează', 'refresh-cw', () => { const q = { ...g.def(), ...selected().params }; patch({ params: { ...q, [k]: p.make(q) } }); emit('sel'); }, 'wide primary'), h('div', { class: 'regen' }, area(p.label, val[k], set(k), { rows: 4 }))] : p.type === 'month' ? text(p.label + ' (gol = luna curentă)', val[k], set(k), { type: 'month' }) : p.type === 'seed' ? row(btn('Altă variantă', 'dices', () => { patch({ params: { ...g.def(), ...selected().params, seed: 1 + Math.floor(Math.random() * 99999) } }); }, 'wide')) : text(p.label, val[k], set(k)));
  },
};
export function codeInfo(it) {
  if (!it) return ''; if (it.error) return note(it.error, 'bad');
  return it.module < 3 ? note('Modulele codului sunt foarte mici. Mărește caseta ca să fie citit sigur de telefon.', 'warn') : '';
}

export function props() {
  const el = selected(); if (!el) return null; const b = sizeOf(el, makeVars(S.doc)), pg = el.type === 'frame' && el.page, num = (l, v, f, o = {}) => { const i = h('input', { type: 'number', step: String(o.step || .5), inputmode: 'decimal', value: String(v), onchange: e => { if (e.target.value !== '' && isFinite(e.target.value)) { f(+e.target.value); emit('sel'); } } }); return h('label', { class: 'mini' }, h('span', {}, l), i); };
  return h('div', { class: 'panel', id: 'propsbody' },
    h('header', { class: 'phead' }, h('span', { class: 'badge' }, icon(el.type === 'gen' ? GENS[el.gen]?.icon || 'blocks' : DEF[el.type].icon, 18)), h('h2', {}, titleOf(el)), ibtn(el.locked ? 'Deblochează' : 'Blochează', el.locked ? 'lock' : 'lock-open', () => { patch({ locked: !el.locked }); emit('sel'); }), ibtn('Dublează', 'copy', duplicate), ibtn('Șterge', 'trash', removeSel), ibtn('Gata', 'check', () => select(null), 'done')),
    forms[el.type](el),
    pg ? null : group('Așezare', h('div', { class: 'alignrow' }, [['left', 'align-start-vertical', 'Lipește la stânga'], ['cx', 'align-center-vertical', 'Centrează pe orizontală'], ['right', 'align-end-vertical', 'Lipește la dreapta'], ['top', 'align-start-horizontal', 'Lipește sus'], ['cy', 'align-center-horizontal', 'Centrează pe verticală'], ['bottom', 'align-end-horizontal', 'Lipește jos']].map(([k, i, t]) => ibtn(t, i, () => stage.alignSel(k)))),
      h('div', { class: 'minis' }, num('X mm', mm(b.x), v => patch({ x: Math.round(v * MM) })), num('Y mm', mm(b.y), v => patch({ y: Math.round(v * MM) })), num('Lățime', mm(b.w), v => patch({ w: Math.max(8, Math.round(v * MM)) })), num('Înălțime', mm(b.h), v => patch({ h: Math.max(4, Math.round(v * MM)) })), num('Rotire °', el.rot, v => patch({ rot: ((v % 360) + 360) % 360 }), { step: 1 }), btn('90°', 'rotate-cw', () => { patch({ rot: (el.rot + 90) % 360 }); emit('sel'); }))),
    seriesCount(S.doc) > 1 ? toggle(`Doar pe bucata ${S.idx + 1}`, el.only != null, v => { patch({ only: v ? S.idx : null }); emit('sel'); }) : null,
    group('Ordine', row(btn('În față', 'bring-to-front', () => order('top')), btn('În spate', 'send-to-back', () => order('bottom')))));
}
export function layers() {
  if (!S.doc.els.length) return note('Elementele adăugate apar aici, de sus în jos.');
  return h('ul', { class: 'layers' }, S.doc.els.filter(e => e.only == null || e.only === S.idx).reverse().map(el => h('li', { class: el.id === S.sel ? 'on' : '' }, h('button', { type: 'button', class: 'lname', onclick: () => select(el.id) }, icon(el.type === 'gen' ? GENS[el.gen]?.icon || 'blocks' : DEF[el.type].icon, 17), h('span', {}, titleOf(el))),
    ibtn('Mai sus', 'chevron-up', () => { S.sel = el.id; order(1); emit('sel'); }), ibtn('Mai jos', 'chevron-down', () => { S.sel = el.id; order(-1); emit('sel'); }), ibtn(el.hidden ? 'Arată' : 'Ascunde', el.hidden ? 'eye-off' : 'eye', () => { change(d => { d.els.find(x => x.id === el.id).hidden = !el.hidden; }); emit('sel'); }), ibtn(el.locked ? 'Deblochează' : 'Blochează', el.locked ? 'lock' : 'lock-open', () => { change(d => { d.els.find(x => x.id === el.id).locked = !el.locked; }); emit('sel'); }))));
}
