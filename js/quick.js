// Tipărire rapidă (notiță, dictare) și lista cu ce poate face imprimanta.
import { h, btn, area, seg, toggle, note, dialog, toast, icon } from './ui.js';
import { make } from './elements.js';
import { newDoc, renderDoc, toCanvas, toBitmap } from './doc.js';
import { pref } from './store.js';
const SIZE = { 26: 'Mic', 36: 'Normal', 54: 'Mare', 84: 'Uriaș' };
/** Foaia unei notițe. o: {text, size, kind: plain|list|frame, date} */
export function noteDoc(o) {
  const t = o.text.trim(), top = o.date ? 40 : 0, pad = o.kind === 'frame' ? 24 : 8, els = [];
  if (o.date) els.push(make('text', { text: '{data}, {ora}', x: pad, y: pad, w: 384 - 2 * pad, size: 22, bold: false, align: 'right' }));
  if (o.kind === 'list') els.push(make('gen', { gen: 'list', x: pad, y: pad + top, w: 384 - 2 * pad, h: 200, params: { items: t, mark: 'square', fs: +o.size, lh: 8 } }));
  else els.push(make('text', { text: t, x: pad, y: pad + top, w: 384 - 2 * pad, size: +o.size, align: +o.size > 50 ? 'center' : 'left' }));
  if (o.kind === 'frame') els.push(make('frame', { style: 'round', stroke: 4 }));
  return newDoc(t.split('\n')[0].slice(0, 30) || 'Notiță', { auto: true, margin: pad / 8 }, els);
}
export async function quickNote({ print, open, dictate = false, kind }) {
  const o = { text: '', size: '36', kind: 'plain', date: false, ...pref.get('note', {}), ...(kind ? { kind } : {}) }, view = h('div', { class: 'finalwrap notewrap' }); let turn = 0, rec = null;
  const draw = async () => { const n = ++turn; if (!o.text.trim()) { view.replaceChildren(note('Aici vezi exact ce iese pe hârtie.')); return; } const r = await renderDoc(noteDoc(o)); if (n !== turn) return; const c = toCanvas(toBitmap(r.canvas)); c.className = 'final'; view.replaceChildren(c); };
  const set = k => v => { o[k] = v; pref.set('note', { size: o.size, kind: o.kind, date: o.date }); draw(); }, inp = area('Text', '', v => { o.text = v; draw(); }, { rows: 4, placeholder: 'Scrie sau dictează. La „Cu bife”, fiecare rând devine o căsuță.' }), ta = inp.querySelector('textarea');
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition, mic = Rec && btn('Dictează', 'mic', () => listen(), 'wide');
  const listen = () => {
    if (rec) return rec.stop(); rec = new Rec(); rec.lang = 'ro-RO'; rec.interimResults = false; const lab = t => { mic.lastChild.textContent = t; }; lab('Ascult… apasă ca să oprești');
    rec.onresult = e => { const t = [...e.results].slice(e.resultIndex).map(r => r[0].transcript.trim()).join(' '); if (t) { o.text += (o.text && !/\s$/.test(o.text) ? (o.kind === 'list' ? '\n' : ' ') : '') + t; ta.value = o.text; draw(); } };
    rec.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast(e.error === 'not-allowed' ? 'Browserul nu are voie la microfon. Permite accesul din setările paginii.' : 'Dictarea nu merge acum. Are nevoie de internet.', 'bad'); }; rec.onend = () => { rec = null; lab('Dictează'); }; rec.start();
  };
  const need = f => () => { if (!o.text.trim()) { toast('Scrie ceva întâi.', 'bad'); return false; } f(noteDoc(o)); }; draw();
  if (dictate && Rec) listen();
  await dialog('Notiță rapidă', [inp, mic, mic && note('Dictarea folosește serviciul de voce al browserului, care poate trimite sunetul pe internet.'), seg('Mărime', o.size, SIZE, set('size')), seg('Stil', o.kind, { plain: 'Simplu', list: 'Cu bife', frame: 'În chenar' }, set('kind')), toggle('Pune data și ora', o.date, set('date')), view], [{ label: 'Pune pe foaie', icon: 'pencil', run: need(open) }, { label: 'Tipărește', icon: 'printer', cls: 'primary', run: need(print) }]);
  rec?.abort();
}
/** Idei grupate; fiecare deschide direct ce trebuie. */
export function ideas(model, a) {
  const G = [
    ['Pe loc', [['Notiță rapidă', 'pencil', () => a.note()], ['Listă dictată', 'mic', () => a.note({ dictate: true, kind: 'list' })], ['Wi-Fi pentru musafiri', 'wifi', () => a.qr('wifi')], ['Tipărește un PDF', 'file-text', () => a.go('conv')]]],
    ['Pe autocolant', [['Etichete mici din listă', 'tag', 'Etichete mici din listă'], ['Borcane și cutii', 'package', 'Mini 15 mm: deschis la'], ['Cabluri', 'cable', 'Cablu de rețea (steag)'], ['Cutii numerotate', 'hash', 'Mini 15 mm: în serie'], ['Schimb de ulei', 'oil', 'Etichetă schimb de ulei']]],
    ['Hârtie lungă', [['Banner de un metru', 'party-popper', 'La mulți ani (banner)'], ['Ghirlandă cu litere', 'flower-2', 'Ghirlandă cu litere'], ['Poster din fâșii', 'grid-2x2', () => a.poster()], ['Plan Gantt', 'route', 'Plan Gantt (culcat)']]],
    ['Joacă și învățat', [['Zar de decupat', 'dices', 'Zar de decupat'], ['Joc de memorie', 'grid-2x2', 'Joc de memorie'], ['Cartonașe de învățat', 'graduation-cap', 'Cartonașe de învățat'], ['Sudoku', 'hash', 'Sudoku greu'], ['Semn de carte', 'book-open', 'Semn de carte']]],
    ['Verifică imprimanta', [['Test complet', 'flask-conical', 'Test complet'], ['Test de căldură', 'flame', () => a.calibrate('energy')], ['Test de viteză', 'gauge', () => a.calibrate('speed')]]],
  ];
  let box; const run = f => () => { box.closest('dialog').close(); typeof f === 'string' ? a.tpl(f) : f(); };
  box = h('div', {}, G.map(([t, L]) => h('section', { class: 'group' }, h('h3', {}, t), h('div', { class: 'tiles' }, L.map(([l, i, f]) => h('button', { type: 'button', class: 'tile', onclick: run(f) }, icon(i, 26, 1.7), h('span', {}, l)))))),
    h('section', { class: 'group' }, h('h3', {}, 'Din orice aplicație de pe telefon'), note('Instalează pagina din meniul Chrome (Adaugă pe ecranul de pornire). Apoi, din orice aplicație: Distribuie → Atelier MX06, pentru texte, imagini și PDF-uri.')),
    h('section', { class: 'group' }, h('h3', {}, `Ce nu poate ${model}`), note('Tipărește doar negru: griurile sunt puncte mai rare sau mai dese. O fâșie are cel mult 48 mm tipăriți, deci lucrurile mai late ies din mai multe fâșii lipite. Hârtia termică se șterge în timp la căldură și soare; nu o folosi pentru acte de păstrat ani de zile.')));
  return dialog(`Ce poți face cu ${model}`, box);
}
