import { S, on, emit, change, open, undo, redo, select, selected, patch, setPrint, printSettings, PROFILES, saveNow } from './state.js';
import { newDoc, newPage, renderDoc, buildJob, toCanvas, seriesCount } from './doc.js';
import { make, SHAPES, LINES, FRAMES, shapePath, newId, MM } from './elements.js';
import { h, icon, btn, ibtn, range, text, area, select as sel, toggle, seg, row, group, more, note, toast, dialog, pickFile, saveBlob, printerArt } from './ui.js';
import { TEMPLATES } from './templates.js';
import { BLOCKS, STYLES, elsOf } from './blocks.js';
import { CAR_BLOCKS } from './templates-car.js';
import { ICON_CATS } from './icons-data.js';
import { quickNote, ideas } from './quick.js';
import { GENS, fresh } from './generators.js';
import { pdfDialog, docToPdf } from './pdf.js';
import { CODES } from './codes.js';
import { parseCSV, makeVars } from './vars.js';
import { pack, bitmap, stack } from './raster.js';
import { encodeJob, startPackets, endPackets, feedPackets, cmd, WIDTH, frame, modelOf } from './protocol.js';
import { Printer, Cancelled } from './ble.js';
import * as stage from './stage.js';
import { props, layers, removeSel, duplicate, codeInfo } from './props.js';
import { add, addGroup, addImage, iconPicker, codeWizard, drawDialog, QR_KINDS } from './add.js';
import * as conv from './convert.js';
import * as store from './store.js';

const $ = id => document.getElementById(id), printer = new Printer(); let tab = store.pref.get('tab', 'add');
const guard = f => async (...a) => { try { return await f(...a); } catch (e) { if (e.quiet) return; console.error(e); toast(e.message || String(e), e instanceof Cancelled ? '' : 'bad'); } };
const tile = (label, ic, f, o = {}) => h('button', { type: 'button', class: 'tile', onclick: guard(f), ...o }, typeof ic === 'string' ? icon(ic, 26, 1.7) : ic, h('span', {}, label));
const tiles = (...t) => h('div', { class: 'tiles' }, ...t);

// ---------- Elemente ----------
const shapeIcon = s => { const c = h('canvas', { width: 64, height: 64 }), g = c.getContext('2d'); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = getComputedStyle(document.body).color; g.stroke(shapePath(s, 6, 10, 52, 44, 4)); return c; };

// ---------- Galerii (șabloane, generatoare, elemente) ----------
const view = { add: 'De bază', tpl: 'Toate', gen: 'Toate' }, query = {}, norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** „Toate”: câteva din fiecare categorie, cu trimitere la restul. */
const sections = (list, key, fill) => [...new Set(list.map(t => t.cat))].flatMap(c => { const l = list.filter(t => t.cat === c); let free = 4; const few = l.filter(t => { const k = t.page?.land ? 2 : 1; return k <= free && (free -= k, true); }); return [h('div', { class: 'sect' }, h('h3', {}, c), l.length > few.length && h('button', { type: 'button', 'aria-label': `Vezi toate din ${c}`, onclick: () => { view[key] = c; fill(); $('panel').scrollTop = 0; } }, `Vezi toate ${l.length}`)), cards(few)]; });
async function thumb(box, t) { try { const d = newDoc(t.name, t.page, await elsOf(t)); if (t.series) d.series = t.series; const r = await renderDoc(d); r.canvas.setAttribute('aria-hidden', 'true'); if (d.page.shape === 'circle') r.canvas.style.borderRadius = '50%'; box.replaceChildren(r.canvas); } catch (e) { console.error(t.name, e); } }
/** Fiecare categorie are „hârtia” ei colorată. */
const tint = cat => { if (!cat || cat === 'widget') return null; const all = [...new Set([...TEMPLATES, ...Object.values(GENS)].map(t => t.cat))]; return String(all.indexOf(cat) % 6); };
function cards(list) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); thumb(e.target.querySelector('.th'), e.target.tpl); } }), { rootMargin: '200px' });
  return h('div', { class: 'tpls' }, list.map(t => { const c = h('div', { class: 'tpl' + (t.page?.land ? ' land' : ''), 'data-t': tint(t.cat) }, h('button', { type: 'button', onclick: guard(() => t.go(t)) }, h('div', { class: 'th' }), h('span', {}, t.name)), t.del && ibtn('Șterge șablonul', 'trash', t.del, 'del')); c.tpl = t; io.observe(c); return c; }));
}
/** Categorii + căutare + conținut. render(cat, q) întoarce nodurile de afișat. */
function browse(key, cats, hint, render) {
  const chips = h('div', { class: 'chips scroll' }), box = h('div', { class: 'gallery' }), fill = async () => { if (!cats.includes(view[key])) view[key] = cats[0]; chips.replaceChildren(...cats.map(c => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(c === view[key]), onclick: () => { view[key] = c; query[key] = ''; inp.value = ''; fill(); } }, c))); box.replaceChildren(...[await render(view[key], norm((query[key] || '').trim()), fill)].flat(Infinity).filter(Boolean)); };
  const inp = h('input', { type: 'search', placeholder: hint, 'aria-label': hint, value: query[key] || '', oninput: e => { query[key] = e.target.value; fill(); } }); fill(); return [inp, chips, box];
}
/** Potrivire fără diacritice și fără terminația cuvântului (parolă ~ parole). */
const hit = (s, q) => { s = norm(s); return q.split(/\s+/).every(x => s.includes(x.length > 4 ? x.slice(0, -1) : x)); };
const found = (list, cat, q) => list.filter(t => q ? hit(`${t.name} ${t.cat}`, q) : cat === 'Toate' || t.cat === cat);
const none = note('Nu am găsit nimic. Încearcă alt cuvânt.');
const addGen = k => { const g = GENS[k]; if (g.wide && !S.doc.els.length) change(d => { d.page = { ...d.page, land: true, auto: true, across: g.h < 100 ? Math.ceil(g.h / MM) : 48 }; }); add('gen', { gen: k, w: g.w, h: g.h, params: fresh(k) }, g.wide && S.doc.page.land && !S.doc.els.length ? { x: 8, y: g.h < 100 ? 0 : 8 } : null); };
const genCard = ([k, g]) => ({ name: g.label, cat: g.cat, page: { auto: true, land: !!g.wide, across: g.wide && g.h < 100 ? Math.ceil(g.h / MM) : 48 }, els: () => [make('gen', { gen: k, x: 8, y: g.wide ? 0 : 8, w: g.w, h: g.h, params: g.regen ? fresh(k) : {} })], go: () => addGen(k) });
const demo = (name, type, o, go) => ({ name, page: { auto: true }, els: () => [make(type, o)], go: go || (() => add(type, structuredClone(o))) });
function panelAdd() {
  const cats = ['De bază', 'Inteligente', 'Mașină', 'Ansambluri', 'Text', 'Forme', 'Linii', 'Chenare', 'Straturi'], W = Object.entries(GENS).filter(([, g]) => g.cat === 'widget').map(genCard), blk = ([name, els]) => ({ name, page: { auto: true }, flow: true, els: () => [els().map(e => ({ ...e, x: e.x + 8 }))], go: () => addGroup(els()) }), B = BLOCKS.map(blk), K = CAR_BLOCKS.map(blk), A = Object.entries(GENS).filter(([, g]) => g.car).map(genCard), X = Object.entries(STYLES).map(([n, o]) => demo(n, 'text', { ...o, x: 8, y: 8 })), Q = Object.entries(FRAMES).map(([k, l]) => ({ name: l, page: { auto: false, len: 34 }, els: () => [make('frame', { style: k })], go: () => add('frame', { style: k }) })), N = Object.entries(LINES).map(([k, l]) => demo(l, 'line', { style: k, x: 8, y: 8, ...(/dot|dash|solid|double|thick|fade/.test(k) ? {} : { h: 32, stroke: 3 }) }));
  const shapes = q => h('div', { class: 'shapes' }, Object.entries(SHAPES).filter(([, l]) => hit(l, q)).map(([k, l]) => h('button', { type: 'button', title: l, 'aria-label': l, onclick: () => add('shape', { shape: k, ...(/rect|ellipse|arrow|bubble|tag|ribbon|triangle|trapezoid|para|cloud|thought|puzzle|folder|callout|fish|frameh|chevron/.test(k) ? {} : k === 'bone' ? { w: 200, h: 90 } : { w: 140, h: 140 }) }) }, shapeIcon(k))));
  return browse('add', cats, 'Caută un element: listă, semnătură, stea…', (c, q) => {
    if (q) { const r = [...W, ...B, ...K, ...X, ...Q, ...N].filter(t => hit(t.name, q)), s = shapes(q); return r.length || s.childElementCount ? [s.childElementCount ? s : null, r.length ? cards(r) : null, btn('Caută și în pictograme', 'search', () => iconPicker(k => add('icon', { icon: k }), query.add), 'wide')] : [none, btn('Caută în pictograme', 'search', () => iconPicker(k => add('icon', { icon: k }), query.add), 'wide')]; }
    if (c === 'Inteligente') return cards(W); if (c === 'Mașină') return [cards([...A, ...K]), group('Pictograme auto', h('div', { class: 'shapes' }, ICON_CATS['Mașină'].map(([k, t]) => h('button', { type: 'button', title: t, 'aria-label': t, onclick: () => add('icon', { icon: k }) }, icon(k))))), note('Calculele, etichetele și listele auto sunt la Generatoare și Șabloane → Mașină.')]; if (c === 'Ansambluri') return cards(B); if (c === 'Text') return cards(X); if (c === 'Forme') return shapes(''); if (c === 'Linii') return cards(N); if (c === 'Chenare') return cards(Q); if (c === 'Straturi') return h('div', { id: 'layers' }, layers());
    return [btn(`Idei: ce poți face cu ${model()}`, 'sparkles', showIdeas, 'wide feature'), tiles(
      tile('Notiță rapidă', 'pencil', () => note1()), tile('Text', 'type', () => { add('text'); emit('edit'); }), tile('Cod QR', 'qr-code', () => add('code')), tile('Cod de bare', 'barcode', () => add('code', { kind: 'code128', text: CODES.code128.ex, w: 368, h: 130 })), tile('Marker AR', 'scan-line', () => add('code', { kind: 'aruco', text: '7' })),
      tile('Listă', 'list', () => addGen('list')), tile('Tabel', 'table', () => add('table')), tile('Pictogramă', 'heart', () => iconPicker(k => add('icon', { icon: k }))), tile('Chenar', 'frame', () => { add('frame'); }), tile('Linie', 'minus', () => add('line')), tile('Titlu negru', 'type-outline', () => add('text', { text: 'TITLU', fx: 'invert', pad: 8, radius: 12, size: 56 })),
      tile('Emoji', 'sticker', () => { add('emoji'); emit('edit'); }), tile('Desen liber', 'pencil', () => drawDialog()), tile('Imagine', 'image', async () => { for (const f of await pickFile('image/*', { multiple: true })) await addImage(f); }), tile('PDF', 'file-text', async () => { const [f] = await pickFile('application/pdf,.pdf'); if (f) await importPdf(f); })),
    group('Forme', shapes('')), group('Straturi', h('div', { id: 'layers' }, layers()))];
  });
}
// ---------- Șabloane ----------
const fromTpl = async t => { const els = (await elsOf(t)).map(e => ({ ...e, id: newId(), ...(e.type === 'gen' && GENS[e.gen] ? { params: fresh(e.gen, e.params) } : {}) })), d = newDoc(t.name, t.page, els); if (t.series) d.series = { ...t.series }; if (t.multi) d.multi = true; open(d); if (!wide()) collapse(false); toast(`Șablon deschis: ${t.name}`); };
function panelTpl() {
  let fill; return [...browse('tpl', ['Toate', ...new Set(TEMPLATES.map(t => t.cat)), 'Ale mele'], `Caută în ${TEMPLATES.length} de șabloane`, async (c, q, f) => {
    fill = f; const mine = c === 'Ale mele' || q ? (await store.all('templates').catch(() => [])).map(t => ({ ...t, cat: 'Ale mele', go: fromTpl, del: async () => { await store.del('templates', t.id); f(); } })) : [], list = found([...TEMPLATES.map(t => ({ ...t, go: fromTpl })), ...mine], c, q);
    return list.length ? c === 'Toate' && !q ? sections(list, 'tpl', f) : cards(list) : c === 'Ale mele' && !q ? note('Nu ai încă șabloane proprii. Deschide un proiect și apasă „Salvează ca șablon”.') : none;
  }), btn('Salvează foaia curentă ca șablon', 'save', guard(async () => { if (!S.doc.els.length) throw new Error('Foaia e goală.'); let n = S.doc.name; if (await dialog('Salvează ca șablon', text('Numele șablonului', n, v => { n = v; }), [{ label: 'Salvează', icon: 'check', cls: 'primary', value: 'ok' }]) === 'ok') { await store.put('templates', { id: newId(), name: n || 'Șablon', page: S.doc.page, series: S.doc.series, multi: S.doc.multi, els: S.doc.els }); view.tpl = 'Ale mele'; fill(); } }), 'wide')];
}
// ---------- Generatoare ----------
function panelGen() {
  const G = Object.entries(GENS).filter(([, g]) => g.cat !== 'widget').map(genCard), order = ['Liste', 'Organizare', 'Casă', 'Etichete', 'Mașină', 'Programator', 'Manager', 'Birou', 'Sănătate', 'Călătorii', 'Copii', 'Joacă', 'Cadouri', 'Imprimantă'], all = [...G].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
  const qr = q => Object.entries(QR_KINDS).filter(([, v]) => hit('QR ' + v.l, q)).map(([k, v]) => tile(v.l, v.i, () => codeWizard(t => { add('code', { text: t, w: 240, h: 240 }); }, k))), codes = () => [group('Coduri QR gata formatate', tiles(qr(''))), group('Coduri de bare și 2D', h('div', { class: 'chips' }, Object.entries(CODES).filter(([k]) => k !== 'qrcode').map(([k, v]) => h('button', { type: 'button', class: 'chip', title: v.hint, onclick: () => add('code', { kind: k, text: v.ex, ...(v.d2 && k !== 'pdf417' ? {} : { w: 368, h: 130 }) }) }, v.label)))),
    group('Serii', note('Numerotează automat etichete sau tipărește câte una pentru fiecare rând dintr-un tabel.'), btn('Deschide seria', 'hash', () => { go('print'); setTimeout(() => $('series')?.scrollIntoView({ block: 'start' }), 50); }, 'wide'))];
  return browse('gen', ['Toate', 'Coduri', ...order], 'Caută: parolă, meniu, Gantt…', (c, q, f) => { if (c === 'Coduri' && !q) return codes(); const l = found(all, c, q), t = q ? qr(q) : []; return l.length || t.length ? [t.length ? tiles(t) : null, l.length ? c === 'Toate' && !q ? sections(l, 'gen', f) : cards(l) : null] : none; });
}
// ---------- Convertoare ----------
const importPdf = f => pdfDialog(f, d => { open(d); if (!wide()) collapse(false); });
async function importText(src, name) {
  const items = conv.markdown(src).slice(0, 200); if (!items.length) throw new Error('Fișierul e gol.'); const d = newDoc(name, { auto: true }); const vars = await import('./vars.js'), E = await import('./elements.js'); let y = 8; await E.prepare(items.map(o => make(o.type, o)));
  for (const o of items) { const e = make(o.type, { ...o, x: 8, y, w: 368 }); d.els.push(e); y += E.sizeOf(e, vars.makeVars(d)).h + 10; } open(d);
}
async function loadCSV(src) { const d = parseCSV(src); if (!d.rows.length) throw new Error('Tabelul are nevoie de un rând cu titluri și cel puțin un rând cu date.'); change(x => { x.data = d; }); toast(`${d.rows.length} rânduri încărcate. Folosește ${d.cols.slice(0, 3).map(c => `{${c}}`).join(', ')} în texte și coduri.`); }
async function importAny(f) {
  if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) return importPdf(f); if (/^image\//.test(f.type)) return addImage(f); if (/\.json$/i.test(f.name)) return importProject(f); if (/\.csv$/i.test(f.name)) return csvChoice(await f.text());
  if (/\.(ttf|otf|woff2?)$/i.test(f.name)) { const n = await conv.addFont(f); toast(`Fontul „${n}” e gata de folosit.`); return; } if (/^text\//.test(f.type) || /\.(md|txt)$/i.test(f.name)) return importText(await f.text(), f.name.replace(/\.\w+$/, '')); throw new Error('Nu știu să convertesc fișierul acesta.');
}
async function csvChoice(src) { const r = await dialog('Ce facem cu tabelul?', note('Îl poți pune pe foaie ca tabel sau poți tipări câte o etichetă pentru fiecare rând.'), [{ label: 'Tabel pe foaie', icon: 'table', value: 't' }, { label: 'O etichetă pe rând', icon: 'layers', cls: 'primary', value: 's' }]); if (r === 't') { const d = parseCSV(src); add('table', { text: [d.cols, ...d.rows].map(x => x.join(' | ')).join('\n'), size: 22 }); } else if (r === 's') await loadCSV(src); }
async function importProject(f) { let d; try { d = JSON.parse(await f.text()); } catch {} if (d?.app !== 'atelier-mx05' || !Array.isArray(d.doc?.els)) throw new Error('Fișierul nu e un proiect salvat din această aplicație.'); const base = newDoc(String(d.doc.name || 'Proiect'), d.doc.page); open({ ...base, series: { ...base.series, ...d.doc.series }, multi: !!d.doc.multi, data: d.doc.data || null, els: d.doc.els.map(e => ({ ...make(e.type), ...e, id: newId() })) }); }
async function paste() { try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) return void await addImage(await it.getType(t)); if (it.types.includes('text/plain')) { const s = await (await it.getType('text/plain')).text(); if (s.trim()) return void add('text', { text: s, size: 30, bold: false, align: 'left' }); } } toast('Clipboardul e gol.'); } catch { toast('Browserul nu a permis citirea clipboardului.', 'bad'); } }
const exportPdf = guard(async () => { if (!S.doc.els.length) throw new Error('Foaia e goală.'); toast('Pregătesc PDF-ul…'); saveBlob(await docToPdf(S.doc), (S.doc.name || 'foaie') + '.pdf'); });
function panelConv() {
  let src = '', mode = 'morse', out = h('output', { class: 'out' }); const upd = () => { out.textContent = conv.TRANSFORMS[mode][1](src) || '…'; }; upd(); const one = (accept, f, o) => async () => { for (const x of await pickFile(accept, o)) await f(x); };
  return [
    h('button', { type: 'button', class: 'pdfcard', onclick: guard(one('application/pdf,.pdf', importPdf)) }, icon('file-text', 34, 1.7), h('span', {}, h('strong', {}, 'PDF clar pe rolă'), h('small', {}, 'Text rearanjat și mărit, rânduri întregi sau pagina exactă. Alegi zona, paginile și mărimea.'))),
    tiles(tile('Text / Markdown', 'file-input', one('.txt,.md,text/plain,text/markdown', async f => importText(await f.text(), f.name.replace(/\.\w+$/, '')))), tile('CSV', 'table-2', one('.csv,text/csv', async f => csvChoice(await f.text()))), tile('Lipește', 'clipboard-paste', paste), tile('Font propriu', 'type-outline', one('.ttf,.otf,.woff,.woff2', async f => toast(`Fontul „${await conv.addFont(f)}” e gata de folosit.`))),
      tile('Proiect', 'folder-open', one('.json,application/json', importProject)), tile('Salvează ca PDF', 'download', exportPdf), tile('Imagine', 'image', one('image/*', f => addImage(f, { x: 0 }), { multiple: true })), tile('Cameră', 'camera', one('image/*', f => addImage(f), { capture: 'environment' }))),
    note('Poți trage fișiere direct peste foaie sau le poți lipi cu Ctrl+V. Dacă instalezi aplicația pe telefon, apare și în meniul „Distribuie” al galeriei.'),
    group('Convertor de text', area('Textul tău', '', v => { src = v; upd(); }, { placeholder: 'Scrie sau lipește aici' }), sel('Transformă în', mode, Object.fromEntries(Object.entries(conv.TRANSFORMS).map(([k, v]) => [k, v[0]])), v => { mode = v; upd(); }), out, btn('Adaugă pe foaie', 'plus', () => { if (!src.trim()) return toast('Scrie mai întâi un text.', 'bad'); add('text', { text: conv.TRANSFORMS[mode][1](src), size: 32, ...(mode === 'binary' || mode === 'hex' ? { font: 'JetBrains Mono', size: 24 } : {}) }); }, 'wide')),
  ];
}
// ---------- Pagină ----------
const SIZES = { 'Rolă continuă': { across: 48, auto: true, land: false, shape: 'rect' }, 'Banner culcat': { across: 48, auto: true, land: true, shape: 'rect' }, '48 × 15': { across: 48, len: 15 }, '48 × 25': { across: 48, len: 25 }, '48 × 30': { across: 48, len: 30 }, '40 × 30': { across: 40, len: 30 }, '30 × 20': { across: 30, len: 20 }, '40 × 60': { across: 40, len: 60 }, 'Rotund 40': { across: 40, len: 40, shape: 'circle' }, 'Rotund 48': { across: 48, len: 48, shape: 'circle' }, 'Card 85 × 48': { across: 48, len: 85, land: true }, 'Poster 2 fâșii': { across: 96, len: 130 }, 'Poster 3 fâșii': { across: 144, len: 200 } };
function addPage(copy = false) {
  const n = S.doc.multi ? seriesCount(S.doc) : 1, at = S.idx; select(null); change(d => { if (!d.multi) { d.multi = true; d.els = d.els.map(e => ({ ...e, only: e.only ?? 0 })); } if (copy) d.els.push(...d.els.filter(e => e.only === (n === 1 ? 0 : at)).map(e => ({ ...e, id: newId(), only: n }))); d.series = { ...d.series, count: n + 1 }; }); S.idx = n; stage.draw(); show(); toast(`Foaia ${n + 1} e gata.`);
}
function dropPage() { const i = S.idx, n = seriesCount(S.doc); select(null); change(d => { d.els = d.els.filter(e => e.only !== i).map(e => e.only > i ? { ...e, only: e.only - 1 } : e); d.series = { ...d.series, count: Math.max(1, n - 1) }; if (n <= 2) d.multi = false; }); S.idx = Math.max(0, Math.min(i, n - 2)); stage.draw(); show(); }
function flip(i) { S.idx = Math.max(0, Math.min(seriesCount(S.doc) - 1, i)); const el = selected(); if (el && el.only != null && el.only !== S.idx) select(null); else if (el) emit('sel'); const l = $('layers'); if (l) l.replaceChildren(layers()); if (!el) showProps(); stage.draw(); }
function panelPage() {
  const p = S.doc.page, set = (o, k) => change(d => { d.page = { ...d.page, ...o }; }, k), re = o => { set(o); show(); };
  return [
    text('Numele proiectului', S.doc.name, v => { change(d => { d.name = v; }, 'name'); $('docname').textContent = v || 'Fără titlu'; }),
    group('Format (mm)', h('div', { class: 'chips' }, Object.entries(SIZES).map(([k, o]) => { const n = { auto: false, land: false, shape: 'rect', ...o }; return h('button', { type: 'button', class: 'chip', 'aria-pressed': String(Object.entries(n).every(([a, b]) => p[a] === b)), onclick: () => re(n) }, k); })), note('Hârtia are 57 mm, dar capul de tipărire acoperă 48 mm: pentru autocolante de 50–57 mm alege 48 × înălțimea lor. Formatele mai late se taie singure în fâșii.')),
    seg('Orientare', p.land ? 'l' : 'p', { p: 'Pe înălțime', l: 'Culcat (pe lungul rolei)' }, v => re({ land: v === 'l' })), toggle('Lungime automată, după conținut', p.auto, v => re({ auto: v, len: Math.max(10, Math.round((stage.last ? (p.land ? stage.last.w : stage.last.h) : 480) / MM)) })),
    range('Lățime pe rolă', p.across, 10, 192, 1, v => v >= 5 && v <= 192 && set({ across: v }, 'across'), 'mm'), p.auto ? null : range('Lungime', p.len, 8, 300, 1, v => v >= 5 && v <= 2000 && set({ len: v }, 'len'), 'mm'), range('Margine', p.margin, 0, 10, .5, v => set({ margin: v }, 'margin'), 'mm'),
    seg('Forma etichetei (doar ghidaj)', p.shape, { rect: 'Dreaptă', round: 'Rotunjită', circle: 'Rotundă' }, v => set({ shape: v })),
    group('Foi în același proiect', note(S.doc.multi ? `Proiectul are ${seriesCount(S.doc)} foi. Săgețile de sub planșă trec de la una la alta, iar la tipărire ies toate.` : 'Pune mai multe foi diferite într-un proiect și tipărește-le una după alta.'), row(btn('Adaugă o foaie', 'file-plus', () => addPage()), btn('Dublează foaia', 'copy', () => addPage(true)), S.doc.multi && seriesCount(S.doc) > 1 ? btn('Șterge foaia', 'trash', dropPage) : null)),
    group('Fișier', row(btn('PDF', 'file-text', exportPdf), btn('Imagine PNG', 'download', guard(async () => { const r = await renderDoc(S.doc, makeVars(S.doc, S.idx)); r.canvas.toBlob(b => saveBlob(b, (S.doc.name || 'foaie') + '.png')); })), btn('Proiect', 'save', () => saveBlob(new Blob([JSON.stringify({ app: 'atelier-mx05', v: 1, doc: S.doc })], { type: 'application/json' }), (S.doc.name || 'proiect') + '.json'))), btn('Golește foaia', 'eraser', () => { change(d => { d.els = []; }); select(null); toast('Foaie golită. O poți recupera cu Înapoi.'); }, 'wide')),
  ];
}
// ---------- Tipărire ----------
let progress = 0;
const raw16 = e => Math.round(e / 100 * 0xffff), jobOpts = s => ({ energy: raw16(s.energy), speed: s.speed, feed: Math.round(s.feed * MM), feedMode: s.feedMode, compress: s.compress, mode: +s.mode, quality: +s.quality }), link = s => ({ chunk: s.chunk, delay: s.delay });
let wl; const wake = async v => { try { if (v) wl = await navigator.wakeLock?.request('screen'); else { await wl?.release(); wl = null; } } catch {} };
const LOWBAT = 'Baterie descărcată', blockers = () => printer.alerts.filter(a => a !== LOWBAT), model = () => modelOf(printer.device ? printer.name : store.pref.get('model', 'MX06'));
let lastJob = null;
/** Verifică imprimanta, trimite lucrarea, apoi întreabă dacă s-a terminat cu bine. */
async function sendJob(packets) {
  const s = printSettings(); if (!printer.connected) await printer.connect(); await printer.status();
  while (blockers().length) { const r = await dialog('Imprimanta are nevoie de tine', note(`${model()} anunță: ${printer.alerts.join(', ').toLowerCase()}. Verifică hârtia și capacul, apoi încearcă din nou.`, 'warn'), [{ label: 'Tipărește oricum', value: 'force' }, { label: 'Am rezolvat', icon: 'check', cls: 'primary', value: 'again' }]); if (r === 'force') break; if (r !== 'again') return; await printer.status(); }
  if (printer.alerts.includes(LOWBAT)) toast('Bateria e aproape goală: pune la încărcat, altfel iese șters.', 'bad');
  lastJob = packets; progress = 0; await wake(true);
  try { await printer.send(packets, { ...link(s), job: true, onCancel: endPackets({ ...jobOpts(s), feed: 80 }), onProgress: v => { progress = v; status(); } }); } finally { progress = 0; status(); await wake(false); }
  toast('Trimis la imprimantă.', 'good'); printer.settle().then(async sure => { if (blockers().length && await dialog('S-a oprit din tipărit?', note(`${model()} anunță: ${printer.alerts.join(', ').toLowerCase()}. Poate că nu a ieșit tot.`, 'warn'), [{ label: 'Tipărește din nou', icon: 'printer', cls: 'primary', value: 'ok' }]) === 'ok') await repeat(); else if (sure && !blockers().length) toast('Tipărirea s-a terminat.', 'good'); }).catch(() => {});
}
const free = async () => { for (let i = 0; i < 30 && printer.busy && printer.state !== 'printing'; i++) await new Promise(r => setTimeout(r, 50)); return !printer.busy; };
const repeat = guard(async () => { if (!lastJob) throw new Error('Nu ai tipărit încă nimic de când ai deschis aplicația.'); if (await free()) await sendJob(lastJob); });
async function printDoc(doc, rng) {
  if (!await free()) return; if (!doc.els.some(e => !e.hidden)) throw new Error('Foaia e goală. Adaugă ceva înainte de tipărire.');
  // conectarea cere gestul utilizatorului, deci vine prima
  if (!printer.connected) await printer.connect(); const s = printSettings(), job = await buildJob(doc, s, rng); if (job.errors.length && await dialog('Foaia are probleme', [job.errors.map(e => note(e, 'bad'))], [{ label: 'Tipărește oricum', value: 'ok' }]) !== 'ok') return;
  await sendJob(encodeJob(pack(job.bitmap), jobOpts(s)));
}
const doPrint = guard(rng => printDoc(S.doc, rng));
const preview = guard(async () => { const s = printSettings(), job = await buildJob(S.doc, s), c = toCanvas(job.bitmap); c.className = 'final'; await dialog('Exact ce iese din imprimantă', [note(`${job.pages} ${job.pages === 1 ? 'bucată' : 'bucăți'}, ${(job.bitmap.h / MM / 10 + s.feed / 10).toFixed(1).replace('.', ',')} cm de hârtie`), h('div', { class: 'finalwrap' }, c)], [{ label: 'Tipărește', icon: 'printer', cls: 'primary', run: () => { doPrint(); } }]); });
/** Aceeași probă la mai multe trepte de căldură sau de viteză. */
const calibrate = guard(async (kind = 'energy') => {
  if (!printer.connected) await printer.connect(); const s = printSettings(), out = [], heat = kind === 'energy', steps = heat ? [10, 20, 30, 40, 50, 65, 80] : [15, 25, 36, 50, 70];
  for (const e of steps) { const d = newDoc('', { auto: true, margin: 1 }, [make('text', { text: heat ? `Căldură ${e}%` : `Timp ${e}`, x: 8, y: 4, w: 190, size: 26, align: 'left' }), make('code', { text: 'MX06 ' + e, x: 210, y: 0, w: 76, h: 76 }), ...[25, 50, 75].map((t, i) => make('shape', { x: 294 + i * 28, y: 6, w: 26, h: 60, fill: 'gray', tone: t, stroke: 0 })), make('text', { text: 'text mic: ăâîșț 0123456789', x: 8, y: 42, w: 196, size: 14, align: 'left', bold: false })]), r = await buildJob(d, { ...s, copies: 1, cut: false, gap: 0, flip: false, mirror: false, invert: false, align: 'center', offset: 0 }), o = jobOpts(s); out.push(...encodeJob(pack(r.bitmap), { ...o, ...(heat ? { energy: raw16(e) } : { speed: e }), feed: e === steps.at(-1) ? o.feed : 6 })); }
  await sendJob(out);
});
// ---------- Rapid și idei ----------
const note1 = (o = {}) => quickNote({ ...o, print: guard(printDoc), open: d => { open(d); if (!wide()) collapse(false); } });
const tplByName = guard(async n => { const t = TEMPLATES.find(t => t.name === n); if (t) await fromTpl(t); });
const showIdeas = () => ideas(model(), { note: note1, go, calibrate, tpl: tplByName, qr: k => codeWizard(t => { add('code', { text: t, w: 240, h: 240 }); }, k), poster: () => { open(newDoc('Poster', { across: 96, len: 130, auto: false }, [make('text', { text: 'TEXT\nMARE', x: 24, y: 200, w: 720, size: 300, font: 'Anton', bold: false })])); go('page'); toast('Poster pe 2 fâșii. La Pagină alegi lățimea.'); } });
function panelPrint() {
  const s = printSettings(), set = k => v => setPrint({ [k]: v }), ser = S.doc.series, n = seriesCount(S.doc), setSer = k => v => change(d => { d.series = { ...d.series, [k]: v }; }, 'ser' + k); let from = 1, to = n;
  return [
    h('div', { id: 'pstat' }),
    tiles(tile('Notiță rapidă', 'pencil', () => note1()), tile('Repetă ultima', 'refresh-cw', () => repeat()), tile('Vezi rezultatul', 'eye', preview), tile('Scoate hârtie', 'arrow-down-to-line', guard(() => printer.connected ? printer.send(feedPackets(80, s.feedMode), link(s)) : printer.connect().then(() => printer.send(feedPackets(80, s.feedMode), link(s))))),
      tile('Test de căldură', 'flame', () => calibrate()), tile('Test de viteză', 'gauge', () => calibrate('speed')), tile('Test complet', 'flask-conical', () => tplByName('Test complet')), tile(`Ce poate ${model()}`, 'sparkles', showIdeas)),
    seg('Material', S.print.profile, Object.fromEntries(Object.entries(S.profiles).map(([k, v]) => [k, v.label])), v => { setPrint({ profile: v }); show(); }),
    range('Căldură (cât de negru)', s.energy, 1, 100, 1, set('energy'), '%'), range('Timp pe linie (mai mare = mai lent și mai curat)', s.speed, 10, 80, 1, set('speed')), s.energy > 70 ? note('Peste 70% hârtia se poate lipi de cap și bateria se golește repede.', 'warn') : null,
    range('Copii', s.copies, 1, 50, 1, v => { set('copies')(Math.max(1, Math.round(v))); }), range('Spațiu între bucăți', s.gap, 0, 30, .5, set('gap'), 'mm'), range('Hârtie scoasă la final', s.feed, 0, 40, 1, set('feed'), 'mm'), toggle('Linie de tăiere între bucăți', s.cut, set('cut')),
    row(btn('Salvează materialul', 'save', guard(async () => { let name = ''; if (await dialog('Material nou', [text('Nume (ex. autocolant lucios)', '', v => { name = v; }), note('Păstrează căldura, viteza și spațierile de acum.')], [{ label: 'Salvează', icon: 'check', cls: 'primary', value: 'ok' }]) === 'ok' && name.trim()) { const k = 'u' + newId(); S.profiles[k] = { ...S.profiles[S.print.profile], label: name.trim() }; setPrint({ profile: k }); show(); } }))),
    S.print.profile in PROFILES ? btn('Revino la valorile inițiale', 'undo-2', () => { setPrint({ ...PROFILES[S.print.profile] }); show(); }, 'quiet wide') : btn('Șterge materialul acesta', 'trash', () => { const k = S.print.profile; S.print.profile = 'paper'; delete S.profiles[k]; setPrint({}); show(); }, 'quiet wide'),
    h('section', { class: 'group', id: 'series' }, h('h3', {}, 'Serie și date'), S.doc.data ? [note(`Tabel încărcat: ${S.doc.data.rows.length} rânduri, coloane ${S.doc.data.cols.map(c => `{${c}}`).join(', ')}. Se tipărește câte o bucată pentru fiecare rând.`), btn('Scoate tabelul', 'x', () => { change(d => { d.data = null; }); show(); }, 'wide')] : [note('Pune {nr} într-un text sau cod și fiecare bucată primește numărul ei.'), h('div', { class: 'minis' }, [['start', 'De la'], ['step', 'Pas'], ['count', 'Bucăți'], ['pad', 'Nr. cifre']].map(([k, l]) => h('label', { class: 'mini' }, h('span', {}, l), h('input', { type: 'number', value: String(ser[k]), inputmode: 'numeric', onchange: e => { const v = Math.round(+e.target.value) || 0; setSer(k)(k === 'count' ? Math.max(1, Math.min(500, v)) : k === 'pad' ? Math.max(0, Math.min(12, v)) : v); show(); } }))))], btn('Încarcă tabel CSV', 'table-2', guard(async () => { const [f] = await pickFile('.csv,text/csv'); if (f) { await loadCSV(await f.text()); show(); } }), 'wide'),
      n > 1 ? h('div', { class: 'minis' }, [['Prima', () => from, v => { from = v; }], ['Ultima', () => to, v => { to = v; }]].map(([l, g, f]) => h('label', { class: 'mini' }, h('span', {}, l), h('input', { type: 'number', min: '1', max: String(n), value: String(g()), onchange: e => f(Math.max(1, Math.min(n, +e.target.value || 1))) }))), btn('Tipărește intervalul', 'printer', () => doPrint({ from: Math.min(from, to) - 1, to: Math.max(from, to) }))) : null),
    more('Reglaje avansate', seg('Poziția pe rolă', s.align, { left: 'Stânga', center: 'Centru', right: 'Dreapta' }, set('align')), range('Decalaj lateral', s.offset, -20, 20, .5, set('offset'), 'mm'), toggle('Întoarce cu susul în jos', s.flip, set('flip')), toggle('Oglindit (pentru transfer)', s.mirror, set('mirror')), toggle('Negativ', s.invert, set('invert')),
      sel('Avansul hârtiei', s.feedMode, { lines: 'Prin linii goale (recomandat la MX06)', cmd: 'Prin comanda de avans' }, set('feedMode')), sel('Modul capului', String(s.mode), { 1: 'Text (implicit)', 0: 'Imagine' }, set('mode')), sel('Nivel de calitate', String(s.quality), { 49: '1', 50: '2 (implicit)', 51: '3', 52: '4', 53: '5' }, set('quality')), toggle('Trimite comprimat (doar dacă imprimanta știe)', s.compress, set('compress')), range('Octeți pe pachet', s.chunk, 20, 500, 10, v => v >= 20 && set('chunk')(Math.round(v))), range('Pauză între pachete', s.delay, 0, 100, 1, set('delay'), 'ms'),
      row(btn('Alt dispozitiv', 'bluetooth-searching', guard(() => printer.connect({ all: true, pick: true }))), btn('Deconectează', 'bluetooth-off', () => printer.disconnect())), h('details', { class: 'more' }, h('summary', {}, 'Consolă'), h('pre', { id: 'log' }, printer.log.join('\n')), h('form', { class: 'row', onsubmit: guard(async e => { e.preventDefault(); const v = e.target.elements.raw.value.trim().split(/[\s,]+/).map(x => parseInt(x, 16)); if (!v.length || v.some(x => !(x >= 0 && x < 256))) throw new Error('Scrie octeți în hexazecimal, de exemplu: a3 00'); await printer.send([frame(v[0], v.slice(1))]); }) }, h('input', { name: 'raw', 'aria-label': 'Comandă în hexazecimal', placeholder: 'comandă date… (ex. a3 00)', autocomplete: 'off' }), h('button', { class: 'btn' }, 'Trimite')))),
  ];
}
function status() {
  const st = printer.state, pct = Math.round(progress * 100), ring = $('ring'), lab = { off: 'Conectează', connecting: 'Se conectează…', ready: printer.alerts[0] || 'Conectată', printing: printer.paused ? 'Așteaptă…' : pct + '%' }[st];
  ring.dataset.state = st === 'ready' && printer.alerts.length ? 'alert' : st; ring.style.setProperty('--p', pct); $('ringlab').textContent = lab; ring.title = printer.connected ? printer.name : 'Conectează imprimanta';
  const go = $('print'); go.lastChild.textContent = st === 'printing' ? 'Oprește' : 'Tipărește'; go.classList.toggle('stop', st === 'printing'); go.disabled = st === 'connecting';
  const ps = $('pstat'); if (ps) ps.replaceChildren(!Printer.supported() ? h('div', { class: 'connect' }, printerArt(), h('p', {}, h('strong', {}, 'Aici doar creezi și exporți'), 'Pentru tipărire deschide pagina în Chrome, pe Android sau pe calculator. Pe iPhone merge aplicația Bluefy.')) : st === 'off' ? h('div', { class: 'connect' }, printerArt(), h('p', {}, h('strong', {}, `Conectează ${model()}`), 'Pornește imprimanta și închide Fun Print, altfel rămâne ocupată de cealaltă aplicație.'), btn('Conectează imprimanta', 'bluetooth', guard(() => printer.connect()), 'primary')) : h('div', { class: 'connected' + (printer.alerts.length ? ' alert' : '') }, h('i'), h('span', {}, h('strong', {}, printer.name), h('small', {}, printer.alerts.join(', ') || (st === 'printing' ? `Se trimite, ${pct}%` : st === 'connecting' ? 'Se conectează…' : 'Gata de tipărire'), printer.info && ` · ${printer.info}`))));
}
printer.addEventListener('change', () => { if (printer.connected && /^(MX|GB|GT|YT|PD|SC|X)/i.test(printer.device.name || '')) store.pref.set('model', modelOf(printer.name)); status(); }); printer.addEventListener('log', () => { const l = $('log'); if (l) { l.textContent = printer.log.join('\n'); l.scrollTop = l.scrollHeight; } });

// ---------- Proiecte ----------
const projects = guard(async () => {
  await saveNow(); const list = h('div', { class: 'projects' }), fill = async () => { const ds = (await store.all('docs')).sort((a, b) => b.updated - a.updated); list.replaceChildren(...ds.map(d => { const th = h('div', { class: 'th' }); thumb(th, d); return h('div', { class: 'proj' + (d.id === S.doc.id ? ' on' : '') }, h('button', { type: 'button', onclick: () => { if (d.id !== S.doc.id) open(d); list.closest('dialog').close(); } }, th, h('span', {}, h('strong', {}, d.name || 'Fără titlu'), h('small', {}, new Date(d.updated).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })))), ibtn('Dublează', 'copy', async () => { await store.put('docs', { ...d, id: newId(), name: d.name + ' (copie)', updated: Date.now() }); fill(); }), ibtn('Șterge', 'trash', async () => { if (await dialog('Ștergi proiectul?', note(`„${d.name}” se șterge definitiv din acest browser.`), [{ label: 'Șterge', icon: 'trash', cls: 'danger', value: 'ok' }]) !== 'ok') return; await store.del('docs', d.id); if (d.id === S.doc.id) open(newDoc()); fill(); })); })); if (!ds.length) list.replaceChildren(note('Proiectele se salvează singure aici, în acest browser.')); }; fill();
  await dialog('Proiecte', list, [{ label: 'Foaie nouă', icon: 'plus', cls: 'primary', run: () => { open(newDoc()); go('add'); } }]);
});

// ---------- Navigare ----------
const TABS = { add: ['Elemente', 'plus', panelAdd], tpl: ['Șabloane', 'layout-template', panelTpl], gen: ['Generatoare', 'wand-sparkles', panelGen], conv: ['Convertoare', 'file-input', panelConv], page: ['Pagină', 'settings-2', panelPage], print: ['Tipărire', 'printer', panelPrint] };
const wide = () => matchMedia('(min-width:1000px)').matches, collapse = v => document.body.classList.toggle('closed', !v);
$('tabs').append(...Object.entries(TABS).map(([k, [l, i]]) => h('button', { type: 'button', 'data-tab': k, onclick: () => { const same = k === tab && !document.body.classList.contains('closed') && !document.body.classList.contains('editing'); if (S.sel && !wide()) select(null); if (same && !wide()) collapse(false); else go(k); } }, icon(i, 22), h('span', {}, l))));
function go(k) { tab = k; store.pref.set('tab', k); collapse(true); show(); $('panel').scrollTop = 0; }
function show() { const top = $('panel').scrollTop, open = [...$('panel').querySelectorAll('details')].map(d => d.open); $('panel').replaceChildren(h('div', { class: 'panel' }, h('header', { class: 'phead' }, h('h2', {}, TABS[tab][0])), TABS[tab][2]())); $('panel').querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; }); $('panel').scrollTop = top; document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', String(b.dataset.tab === tab))); status(); }
let wasSel = null;
function showProps() { const p = props(), same = wasSel === S.sel, top = $('props').scrollTop, open = same ? [...$('props').querySelectorAll('details')].map(d => d.open) : []; wasSel = S.sel; document.body.classList.toggle('editing', !!p); if (p) { collapse(true); $('props').replaceChildren(p); $('props').querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; }); $('props').scrollTop = same ? top : 0; } else $('props').replaceChildren(h('div', { class: 'panel idle' }, h('h2', {}, 'Straturi'), layers(), note('Alege un element de pe foaie ca să-i vezi setările.'))); const l = $('layers'); if (l) l.replaceChildren(layers()); }
on('sel', showProps); on('open', () => { $('docname').textContent = S.doc.name; show(); if (['page', 'print'].includes(tab) === false && tab === 'add') show(); });
on('doc', () => { $('undo').disabled = !S.undo.length; $('redo').disabled = !S.redo.length; const l = $('layers'); if (l && l.childElementCount && layers.n !== S.doc.els.length) { layers.n = S.doc.els.length; l.replaceChildren(layers()); } });
on('drawn', () => { const n = seriesCount(S.doc); $('pager').hidden = n < 2; $('pagerlab').textContent = `${S.idx + 1} / ${n}`; const ci = $('codeinfo'), el = selected(); if (ci && el) { const c = codeInfo(stage.last.items.find(i => i.el.id === el.id)); ci.replaceChildren(c); } });
on('edit', () => setTimeout(() => { const t = document.querySelector('#props [data-main]'); if (t) { t.focus({ preventScroll: true }); t.select(); } }, 60)); on('savefail', () => toast('Nu am putut salva automat. Exportă proiectul ca fișier din Pagină.', 'bad'));

for (const [id, ic, f] of [['undo', 'undo-2', undo], ['redo', 'redo-2', redo], ['zin', 'zoom-in', () => stage.zoom(1.25)], ['zout', 'zoom-out', () => stage.zoom(.8)], ['zfit', 'maximize', () => stage.zoom(0)], ['prev', 'chevron-left', () => flip(S.idx - 1)], ['next', 'chevron-right', () => flip(S.idx + 1)]]) { $(id).append(icon(ic)); $(id).onclick = f; }
$('proj').prepend(icon('folder-open', 19)); $('proj').onclick = projects; $('print').prepend(icon('printer', 19)); $('print').onclick = () => printer.state === 'printing' ? printer.cancel() : doPrint();
$('ring').onclick = guard(async () => { if (printer.state === 'off') await printer.connect(); else { if (!wide()) select(null); go('print'); } });

addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range', c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (c && k === 'p') { e.preventDefault(); return void doPrint(); } if (typing) { if (e.key === 'Escape') document.activeElement.blur(); return; }
  if (c && k === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); } if (c && k === 'y') { e.preventDefault(); return redo(); } if (c && k === 'd') { e.preventDefault(); return duplicate(); } const el = selected(); if (!el) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); } else if (e.key === 'Escape') select(null); else if (e.key.startsWith('Arrow') && document.activeElement?.type !== 'range') { e.preventDefault(); const s = e.shiftKey ? 8 : 1; patch({ x: el.x + ({ ArrowLeft: -s, ArrowRight: s }[e.key] || 0), y: el.y + ({ ArrowUp: -s, ArrowDown: s }[e.key] || 0) }, 'nudge' + el.id); }
});
addEventListener('paste', guard(async e => { if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const f = [...e.clipboardData.files]; if (f.length) for (const x of f) await importAny(x); else { const t = e.clipboardData.getData('text'); if (t.trim()) add('text', { text: t, size: 30, bold: false, align: 'left' }); } }));
addEventListener('dragover', e => { e.preventDefault(); }); addEventListener('drop', guard(async e => { e.preventDefault(); for (const f of [...e.dataTransfer.files]) await importAny(f); }));
addEventListener('pagehide', saveNow); document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

// ---------- Pornire ----------
await conv.loadFonts(); let doc = null; try { const id = store.pref.get('last', null); doc = id && await store.get('docs', id); } catch {}
if (!doc) { const t = TEMPLATES.find(t => t.name === 'Etichetă simplă'); doc = newDoc('Prima etichetă', t.page, [make('frame', { style: 'cat', stroke: 5 }), make('text', { text: 'Miau, MX06!', x: 28, y: 66, w: 328, h: 64, font: 'Bungee', bold: false, fit: true, autoH: false }), make('text', { text: '{data}', x: 32, y: 146, w: 320, size: 26, bold: false })]); }
open(doc); showProps(); $('undo').disabled = $('redo').disabled = true; if (!wide() && !store.pref.get('seen', 0)) store.pref.set('seen', 1);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (new URLSearchParams(location.search).has('primit')) { history.replaceState(null, '', './'); for (const x of await store.all('inbox').catch(() => [])) { await store.del('inbox', x.id); if (x.file) await guard(importAny)(x.file); else if (x.text) add('text', { text: x.text, size: 30, bold: false, align: 'left' }); } }
globalThis.__app = { S, printer, stage };
