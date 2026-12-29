// Șabloane pentru autocolante mici, decupaje și testul imprimantei.
import { T, C, I, S, L, F, G, W, left, reg, big } from './blocks.js';
import { make } from './elements.js';
const fix = (len, o) => ({ len, auto: false, ...o }), roll = { auto: true }, mono = { font: 'JetBrains Mono' };
const R = (cat, name, els, o = {}) => ({ cat, name, page: roll, flow: true, els, ...o }), P = (cat, name, page, els, o = {}) => ({ cat, name, page, els, ...o });
export const EXTRA_TEMPLATES = [
  // autocolante late de 50–52 mm și înalte de 15 mm
  P('Etichete', 'Mini 15 mm: nume', fix(15), () => [F('round', { stroke: 4 }), T('Făină', 20, 26, 344, 58)]),
  P('Etichete', 'Mini 15 mm: pictogramă', fix(15), () => [I('cooking-pot', 14, 18, 84), T('Zahăr', 112, 12, 260, 50, left), T('cumpărat {data}', 112, 76, 260, 22, { ...left, ...reg })]),
  P('Etichete', 'Mini 15 mm: deschis la', fix(15), () => [T('DESCHIS', 10, 10, 200, 24, { ...left, ls: 2 }), T('{data}', 10, 44, 210, 40, left), S('rect', 232, 10, 144, 100, { fill: 'solid', stroke: 0, radius: 10 }), T('bun până', 236, 20, 136, 22, { tone: 0 }), T('{data+7:ZZ.LL}', 236, 52, 136, 42, { tone: 0 })]),
  P('Etichete', 'Mini 15 mm: QR', fix(15), () => [C('qrcode', 'https://exemplu.ro', 6, 6, 108, 108), T('Manual', 128, 16, 248, 38, left), T('scanează codul', 128, 68, 248, 24, { ...left, ...reg })]),
  P('Etichete', 'Mini 15 mm: în serie', fix(15), () => [T('CUTIA', 12, 34, 160, 42, left), T('{nr}', 176, 14, 196, 72, { ...mono, ls: -2 })], { series: { start: 1, step: 1, count: 10, pad: 2 } }),
  R('Etichete', 'Etichete mici din listă', () => [W('minilabels')]),
  // de decupat și de pliat
  R('Cadouri', 'Ghirlandă cu litere', () => [W('bunting')]),
  P('Cadouri', 'Semn de carte', fix(130), () => [F('deco', { stroke: 4 }), S('ellipse', 174, 40, 36, 36, { stroke: 4 }), I('book-open', 122, 130, 140), T('Am rămas aici', 40, 300, 304, 50, { font: 'Lobster', bold: false }), L(440, { x: 92, w: 200, style: 'hearts' }), T('„Un capitol și mă culc.”', 48, 500, 288, 34, { font: 'Playfair Display', italic: true }), T('Această carte e a lui', 48, 850, 288, 24, reg), L(916, { x: 60, w: 264, stroke: 3 })]),
  P('Joacă', 'Zar de decupat', fix(62), () => [G('dice', 8, 8, 368, 480, { faces: '' })]),
  P('Joacă', 'Zar: ce facem azi?', fix(62), () => [G('dice', 8, 8, 368, 480, { faces: 'Film\nPlimbare\nGătim\nJoc\nCitit\nTu alegi' })]),
  R('Joacă', 'Joc de memorie', () => [W('memory')]),
  R('Copii', 'Cartonașe de învățat', () => [W('flash')]),
  // imprimanta
  P('Imprimantă', 'Test complet', roll, () => [G('selftest', 0, 0, 384, 640, {}), T('6. Coduri: pe care le poți scana?', 0, 650, 384, 19, left), ...[['A', 58, 0], ['B', 87, 90], ['C', 116, 210]].map(([t, s, x]) => C('qrcode', 'MX06-' + t, x, 684, s, s)), T('7. Griuri', 0, 814, 384, 19, left), ...[15, 30, 45, 60, 75].map((t, i) => S('rect', i * 77, 844, 74, 50, { fill: 'gray', tone: t, stroke: 0 })), T('Dungi albe pe toată lungimea: cap murdar sau puncte arse. Șters: ridică treptat căldura. Litere umflate: coboar-o.', 0, 906, 384, 19, { ...left, ...reg })]),
];
