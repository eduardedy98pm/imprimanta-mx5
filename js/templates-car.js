// Șabloane și ansambluri pentru mașină.
import { T, C, I, S, L, F, G, W, left, reg, big, inv } from './blocks.js';
import { make } from './elements.js';
const fix = (len, o) => ({ len, auto: false, ...o }), land = (len, o) => fix(len, { land: true, ...o }), roll = { auto: true }, cat = 'Mașină', mono = { font: 'JetBrains Mono' };
const R = (name, els, o = {}) => ({ cat, name, page: roll, flow: true, els, ...o }), P = (name, page, els, o = {}) => ({ cat, name, page, els, ...o });
const head = (icon, t) => [I(icon, 8, 0, 60), T(t, 80, t.length > 12 ? 10 : 6, 296, t.length > 12 ? 33 : 40, left), L(68, { stroke: 4 })];

export const CAR_BLOCKS = [
  ['Mașina mea', () => [I('car-front', 0, 4, 90), G('plate', 104, 0, 264, 62, { text: 'B 00 XXX' }), T('Marca, model, an', 104, 70, 264, 24, { ...left, ...reg })]],
  ['Contact pe parbriz', () => [S('rect', 0, 0, 368, 118, { radius: 14, stroke: 4 }), I('phone', 16, 26, 64), T('Deranjez? Sună-mă', 94, 12, 262, 25, { ...left, ...reg }), T('07xx xxx xxx', 94, 52, 262, 38, { ...left, ...mono, ls: -2 })]],
  ['Următoarea revizie', () => [I('wrench', 0, 6, 76), T('Următoarea revizie', 92, 0, 276, 26, { ...left, ...reg }), T('135.000 km', 92, 34, 276, 48, { ...left, ...big })]],
  ['Loc de parcare', () => [G('roadsign', 0, 0, 110, 110, { kind: 'park' }), T('Loc 24', 126, 2, 242, 54, { ...left, ...big }), T('nivelul −1, rând B', 126, 72, 242, 24, { ...left, ...reg })]],
  ['Titlu cu mașină', () => [S('rect', 0, 0, 368, 74, { fill: 'solid', stroke: 0, radius: 10 }), I('car', 14, 10, 54, { white: true }), T('SERVICE AUTO', 80, 14, 278, 34, { ...left, tone: 0 })]],
  ['Combustibil: benzină / motorină', () => [I('fuel', 0, 4, 88), T('MOTORINĂ', 104, 8, 264, 56, { ...left, ...big }), T('Nu pune benzină!', 104, 84, 264, 25, left)]],
];

export const CAR_TEMPLATES = [
  // etichete de lipit în mașină
  R('Etichetă schimb de ulei', () => [W('oilchange')]),
  P('Presiune în roți (portieră)', fix(42), () => [G('tyres', 8, 8, 368, 320, {})]),
  P('Doar motorină', fix(48), () => [F('hazard', { stroke: 5 }), I('fuel', 132, 40, 120), T('MOTORINĂ', 36, 178, 312, 72, big), T('Nu pune benzină!', 40, 284, 304, 30)]),
  P('Benzină 95 (capac)', { ...fix(40), across: 40, shape: 'circle' }, () => [S('ellipse', 6, 6, 308, 308, { stroke: 5 }), I('fuel', 115, 34, 90), T('95', 60, 122, 200, 110, big), T('BENZINĂ', 70, 248, 180, 26)]),
  P('Presiune roata de rezervă', fix(22), () => [F('round', { stroke: 4 }), I('wheel', 24, 36, 100), T('Rezervă', 140, 24, 220, 34, left), T('____ bar', 140, 78, 220, 44, { ...left, ...mono })]),
  P('Cheia mașinii', fix(14), () => [I('key-round', 8, 16, 78), G('plate', 100, 20, 264, 72, { text: 'B 00 XXX' })]),
  R('Etichete anvelope (4 bucăți)', () => [W('tyreset')]),
  R('Tablou de siguranțe', () => [W('fuses')]),
  P('Baterie montată la', fix(25), () => [F('round', { stroke: 4 }), I('car-battery', 22, 46, 96), T('BATERIE MONTATĂ', 134, 26, 226, 22, { ...left, ls: 1 }), T('{data}', 134, 62, 226, 42, left), T('74 Ah · 680 A', 134, 130, 226, 28, { ...left, ...reg })]),
  // parbriz și parcare
  P('Te-am blocat? Sună-mă', land(80), () => [F('thickthin', { stroke: 6 }), I('car-front', 40, 50, 130), T('Te-am blocat?', 190, 54, 410, 54, left), T('07xx xxx xxx', 40, 200, 560, 72, { ...mono, ls: -3 })]),
  P('Mă întorc imediat', land(80), () => [F('round', { stroke: 6 }), T('Mă întorc la', 40, 40, 560, 50), T('__:__', 40, 104, 560, 130, { ...mono, ls: -4 }), T('07xx xxx xxx', 40, 288, 560, 40, mono)]),
  R('Disc de parcare', () => [W('parkdisc', {}, 440)]),
  P('Loc rezervat', land(90), () => [F('hazard', { stroke: 6 }), G('roadsign', 60, 92, 200, 200, { kind: 'nopark' }), T('LOC REZERVAT', 290, 76, 380, 74, big), G('plate', 290, 208, 380, 92, { text: 'B 00 XXX' })]),
  P('Nu blocați poarta', fix(75), () => [F('double', { stroke: 6 }), G('roadsign', 82, 40, 220, 220, { kind: 'nopark' }), T('NU BLOCAȚI\nPOARTA', 26, 284, 332, 72, { ...big, lh: 1.15 }), T('Se intră zi și noapte', 30, 494, 324, 26, reg)]),
  P('Bebeluș la bord', { ...fix(48), shape: 'circle' }, () => [S('ellipse', 6, 6, 372, 372, { stroke: 6 }), I('baby', 127, 44, 130), T('BEBELUȘ', 52, 184, 280, 62, big), T('la bord', 72, 262, 240, 44, { font: 'Caveat' })]),
  P('Începător la volan', { ...fix(48), shape: 'circle' }, () => [S('ellipse', 6, 6, 372, 372, { stroke: 6 }), I('steering-wheel', 132, 42, 120), T('ÎNCEPĂTOR', 44, 176, 296, 56, big), T('Mulțumesc pentru răbdare!', 72, 252, 240, 28)]),
  P('Mașină de vânzare', land(100), () => [F('thickthin', { stroke: 6 }), T('DE VÂNZARE', 36, 40, 490, 78, big), T('Marca model, an\n125.000 km, motorină', 36, 152, 490, 34, left), T('0.000 €', 36, 264, 300, 66, { ...left, ...big }), T('07xx xxx xxx', 330, 284, 210, 28, mono), C('qrcode', 'tel:+40700000000', 566, 84, 200, 200)]),
  // liste și fișe
  R('Verificare mașină', () => [W('carlist', { set: 'masina', fs: 26 })]),
  R('Înainte de drum lung', () => [W('carlist', { set: 'drumlung' })]),
  R('Mașina de iarnă', () => [W('carlist', { set: 'iarna' })]),
  R('Ce țin în mașină', () => [W('carlist', { set: 'trusaauto' })]),
  R('Verific o mașină second-hand', () => [W('carlist', { set: 'secondhand', fs: 24 })]),
  R('Curățenie în mașină', () => [W('carlist', { set: 'curatauto' })]),
  R('Martori de bord', () => [W('lamps')]),
  R('Pornire cu cabluri', () => [W('jump')]),
  R('Schimb roata', () => [head('wheel', 'Schimb roata'), W('steps', { items: 'Opresc în siguranță | avarii, vestă, triunghi, frână de mână\nSlăbesc prezoanele | un sfert de tură, cu roata pe jos\nRidic pe cric | doar în punctul din manual, nu intru sub mașină\nPun rezerva | strâng cu mâna, în cruce\nCobor și strâng | în cruce, până la capăt\nVerific | presiunea, apoi prezoanele după 50 km', fs: 24 })]),
  R('Coduri OBD-II', () => [W('carsheet', { set: 'obd' })]),
  // acte, bani, evidență
  R('Termene acte auto', () => [W('papers')]),
  R('Plan de revizii', () => [W('plan')]),
  R('Fișă de service', () => [W('service')]),
  R('Jurnal combustibil', () => [W('fuel')]),
  R('Consum real', () => [W('mileage')]),
  R('Cost drum, împărțit', () => [W('tripcost')]),
  R('Costul mașinii pe an', () => [W('carcost')]),
  R('Încărcare electrică', () => [W('evcharge')]),
  R('Foaie de parcurs', () => [W('waylog')]),
  R('Fișă pentru accident', () => [W('crash')]),
  R('Predare-primire mașină', () => [head('car', 'Predare mașină'), G('plate', 8, 0, 368, 80, { text: 'B 00 XXX' }), W('form', { items: 'Data și ora\nKm la bord', fs: 24 }), [T('Combustibil', 8, 40, 150, 25, left), G('gauge', 176, 0, 200, 120, { kind: 'fuel', val: 50, max: 100 })], W('carmap', { items: '', blanks: 3, size: 34 }), W('list', { items: 'Talon și RCA\nChei (câte?)\nRoată de rezervă\nTrusă, triunghiuri', mark: 'square', fs: 24 }), W('sign', { fields: 'Am predat\nAm primit' })]),
  // copii la drum
  R('Vânătoarea de județe', () => [W('counties')]),
];
