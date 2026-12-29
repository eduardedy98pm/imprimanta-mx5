// Ansambluri gata făcute din mai multe elemente și așezarea lor pe verticală.
import { make, prepare, sizeOf } from './elements.js';
import { makeVars } from './vars.js';
import { newDoc } from './doc.js';
export const T = (text, x, y, w, size, o = {}) => make('text', { text, x, y, w, size, ...o });
export const C = (kind, text, x, y, w, h, o = {}) => make('code', { kind, text, x, y, w, h, ...o });
export const I = (icon, x, y, s, o = {}) => make('icon', { icon, x, y, w: s, h: s, ...o });
export const S = (shape, x, y, w, h, o = {}) => make('shape', { shape, x, y, w, h, ...o });
export const L = (y, o = {}) => make('line', { x: 8, y, w: 368, h: 16, ...o });
export const F = (style, o = {}) => make('frame', { style, ...o });
export const G = (gen, x, y, w, h, params) => make('gen', { gen, x, y, w, h, params });
/** Generator pe toată lățimea, pentru foile așezate automat. */
export const W = (gen, params = {}, h = 200, o = {}) => make('gen', { gen, x: 8, y: 0, w: 368, h, params, ...o });
export const left = { align: 'left' }, reg = { bold: false }, big = { font: 'Anton', bold: false }, inv = { fx: 'invert', pad: 8 };

/** Așază pe verticală o listă de elemente sau grupuri (grupurile au y relativ la vârful lor). */
export async function flow(list, y = 8, gap = 14) {
  const all = list.flat(), v = makeVars(newDoc()); await prepare(all);
  for (const g of list) { const a = [].concat(g); let end = 0; for (const e of a) { const h = sizeOf(e, v).h; end = Math.max(end, (Array.isArray(g) ? e.y : 0) + h); e.y = y + (Array.isArray(g) ? e.y : 0); } y += end + gap; }
  return all;
}
/** Elementele unui șablon, cu tot cu așezarea automată. */
export async function elsOf(t) { const e = typeof t.els === 'function' ? t.els() : t.els; return t.flow ? flow(e, 8, t.gap ?? 14) : e; }

export const STYLES = { 'Titlu mare': { text: 'TITLU', size: 96, font: 'Anton', bold: false }, 'Subtitlu': { text: 'Subtitlu', size: 40 }, 'Paragraf': { text: 'Scrie aici un paragraf. Se rupe singur pe rânduri.', size: 26, bold: false, align: 'left' }, 'Notă mică': { text: 'notă mică de subsol', size: 19, bold: false }, 'Negativ': { text: 'NEGATIV', size: 52, fx: 'invert', pad: 8, radius: 12 }, 'Contur': { text: 'CONTUR', size: 74, font: 'Archivo Black', bold: false, fx: 'outline' }, 'Umbră': { text: 'UMBRĂ', size: 80, font: 'Archivo Black', bold: false, fx: 'shadow' }, 'De mână': { text: 'Scris de mână', size: 64, font: 'Caveat' }, 'Elegant': { text: 'Elegant', size: 80, font: 'Dancing Script' }, 'Ziar': { text: 'Ediție specială', size: 54, font: 'Abril Fatface', bold: false }, 'Mașină de scris': { text: 'text de mașină', size: 34, font: 'IBM Plex Mono', bold: false }, 'Pixeli': { text: '> gata_', size: 72, font: 'VT323', bold: false }, 'Pe arc': { text: 'TEXT PE ARC', size: 48, arc: 150, autoH: false, h: 150 }, 'În chenar': { text: 'ÎN CHENAR', size: 44, border: 5, pad: 10, radius: 14 }, 'Pe verticală': { text: 'S\nU\nS', size: 70, font: 'Bebas Neue', bold: false, lh: .95 } };

const wifi = 'WIFI:T:WPA;S:NumeRetea;P:parola123;;';
export const BLOCKS = [
  ['Antet cu logo', () => [I('store', 0, 0, 84), T('Numele firmei', 98, 2, 270, 38, left), T('slogan sau domeniu', 98, 50, 270, 23, { ...left, ...reg }), L(94, { x: 0, stroke: 4 })]],
  ['Titlu cu bandă', () => [S('rect', 0, 0, 368, 70, { fill: 'solid', stroke: 0, radius: 10 }), I('star', 14, 13, 44, { white: true, solid: true }), T('TITLU', 70, 9, 290, 44, { ...left, tone: 0 })]],
  ['Contact', () => [I('phone', 0, 0, 34), T('07xx xxx xxx', 46, 0, 320, 28, left), I('mail', 0, 44, 34), T('nume@exemplu.ro', 46, 44, 320, 28, left), I('globe', 0, 88, 34), T('exemplu.ro', 46, 88, 320, 28, left)]],
  ['Adresă de livrare', () => [T('CĂTRE', 0, 0, 110, 22, { ...inv, radius: 4 }), T('Nume Prenume', 0, 50, 368, 40, left), T('Str. Exemplu nr. 1, ap. 2\n010101 București\n07xx xxx xxx', 0, 102, 368, 26, { ...left, ...reg })]],
  ['QR cu text', () => [C('qrcode', 'https://exemplu.ro', 0, 0, 150, 150), T('Scanează-mă', 164, 20, 204, 28, left), T('și afli mai multe pe site', 164, 64, 204, 24, { ...left, ...reg })]],
  ['Wi-Fi', () => [C('qrcode', wifi, 0, 0, 170, 170), I('wifi', 184, 0, 48), T('NumeRetea', 184, 56, 184, 30, left), T('parola123', 184, 100, 184, 26, { ...left, bold: false, font: 'JetBrains Mono' })]],
  ['Preț', () => [T('Produs', 0, 0, 368, 32, left), T('49', 0, 50, 210, 160, { ...big, align: 'right', lh: 1.05 }), T('99', 218, 62, 120, 68, { ...left, ...big }), T('lei', 218, 148, 120, 28, left)]],
  ['Preț redus', () => [T('99,99', 0, 0, 150, 34, { strike: true }), T('−40%', 238, 0, 130, 40, { ...inv, radius: 8 }), T('59,99 lei', 0, 76, 368, 84, big)]],
  ['Termen de valabilitate', () => [T('Fabricat', 0, 0, 176, 22, { ...left, ...reg }), T('{data}', 0, 28, 176, 30, left), T('Expiră', 192, 0, 176, 22, { ...left, ...reg }), T('{data+30}', 192, 28, 176, 30, left), L(68, { x: 0, stroke: 2 })]],
  ['Avertizare', () => [S('triangle', 0, 0, 100, 90, { stroke: 8 }), T('!', 25, 24, 50, 58, { font: 'Archivo Black', bold: false }), T('ATENȚIE', 114, 6, 254, 46, { ...left, ...big }), T('scrie aici pericolul', 114, 66, 254, 23, { ...left, ...reg })]],
  ['Aparține lui', () => [T('Aparține lui', 0, 0, 368, 22, { ...left, ...reg }), L(74, { x: 0, stroke: 3 }), T('Dacă îl găsești: 07xx xxx xxx', 0, 98, 368, 22, { ...left, ...reg })]],
  ['Stare: da / nu', () => [T('☐ În lucru', 0, 0, 180, 28, left), T('☐ Verificat', 188, 0, 180, 28, left), T('☐ Gata', 0, 46, 180, 28, left), T('☐ Respins', 188, 46, 180, 28, left)]],
  ['De la / Pentru', () => [T('Pentru', 0, 0, 110, 32, { ...left, font: 'Caveat' }), L(30, { x: 112, w: 256, style: 'dot', stroke: 3 }), T('De la', 0, 58, 110, 32, { ...left, font: 'Caveat' }), L(88, { x: 112, w: 256, style: 'dot', stroke: 3 })]],
  ['Titlu + dată', () => [T('Titlu', 0, 0, 230, 44, left), T('{data}', 230, 14, 138, 22, { align: 'right', ...reg }), L(56, { x: 0, stroke: 4 })]],
  ['Versiune software', () => [I('git-branch', 0, 0, 60), T('v1.0.0', 74, 0, 294, 46, { ...left, font: 'JetBrains Mono' }), T('build {nr} · {data}', 74, 58, 294, 22, { ...left, ...reg })]],
  ['Port / adresă IP', () => [I('ethernet-port', 0, 2, 70), T('192.168.1.10', 82, 0, 286, 36, { ...left, font: 'JetBrains Mono' }), T('server-01 · port 8080', 82, 50, 286, 22, { ...left, ...reg })]],
  ['Citat', () => [T('“', 0, 4, 60, 110, { ...left, font: 'Abril Fatface', bold: false, lh: .9 }), T('Scrie aici un citat care îți place.', 62, 14, 306, 32, { ...left, font: 'Playfair Display', italic: true })]],
  ['Subsol de bon', () => [L(0, { x: 0, style: 'dash', stroke: 3 }), T('Vă mulțumim!', 0, 24, 368, 34), T('Retur în 14 zile cu bonul', 0, 72, 368, 22, reg)]],
  ['Rețele sociale', () => [I('at-sign', 0, 0, 40), T('contul_tau', 52, 2, 316, 32, left), I('thumbs-up', 0, 54, 40), T('Lasă-ne o părere!', 52, 56, 316, 28, { ...left, ...reg })]],
  ['Număr de ordine', () => [T('Ești numărul', 0, 0, 368, 28, reg), T('{nr}', 0, 40, 368, 150, big), T('{data}, {ora}', 0, 226, 368, 22, reg)]],
];
