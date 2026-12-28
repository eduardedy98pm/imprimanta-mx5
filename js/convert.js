// Convertoare: PDF, text/Markdown, CSV, transformări de text, fonturi proprii.
import { customFonts } from './elements.js';
import * as store from './store.js';

let pdfjs;
async function openPdf(data) {
  if (!pdfjs) { pdfjs = await import('../vendor/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; }
  return pdfjs.getDocument({ data, isEvalSupported: false }).promise;
}
/** Paginile alese ca imagini, cu marginile albe tăiate. */
export async function pdfPages(file, { pages, trim, width = 768 }) {
  const pdf = await openPdf(await file.arrayBuffer()), out = [];
  for (const n of pages(pdf.numPages)) {
    const pg = await pdf.getPage(n), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: Math.min(4, Math.max(2, width * 1.6 / v0.width)) }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: g, viewport: vp }).promise; const r = trim ? trimCanvas(c) : c; out.push({ src: r.toDataURL('image/png'), w: r.width, h: r.height });
  }
  return out;
}
export function parseRange(s, max) { const r = new Set(); if (!s.trim()) return Array.from({ length: Math.min(max, 20) }, (_, i) => i + 1); for (const p of s.split(/[,; ]+/)) { const m = p.match(/^(\d+)(?:-(\d+))?$/); if (m) for (let i = +m[1]; i <= Math.min(max, +(m[2] || m[1])); i++) if (i > 0) r.add(i); } return [...r]; }
export function trimCanvas(c, pad = 6) {
  const { width: w, height: h } = c, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 4; if (d[p + 3] > 20 && d[p] + d[p + 1] + d[p + 2] < 700) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return c; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const r = document.createElement('canvas'); r.width = x1 - x0 + 1; r.height = y1 - y0 + 1; r.getContext('2d').drawImage(c, -x0, -y0); return r;
}

/** Markdown simplu sau text → elemente [{type, ...}]. */
export function markdown(src) {
  const out = []; let para = [], tbl = []; const clean = s => s.replace(/(\*\*|__|`)(.+?)\1/g, '$2').replace(/(^|\W)[*_](.+?)[*_](?=\W|$)/g, '$1$2').replace(/!?\[(.*?)\]\((.*?)\)/g, '$1');
  const flush = () => { if (para.length) out.push({ type: 'text', text: clean(para.join('\n')), size: 26, bold: false, align: 'left' }); para = []; if (tbl.length) out.push({ type: 'table', text: tbl.filter(r => !/^[\s|:-]+$/.test(r)).map(r => clean(r.trim().replace(/^\||\|$/g, ''))).join('\n'), size: 22 }); tbl = []; };
  for (const l of src.replace(/\r/g, '').split('\n')) {
    let m; if (/^\s*\|.*\|\s*$/.test(l)) { if (para.length) flush(); tbl.push(l); continue; } if (tbl.length) flush();
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { flush(); out.push({ type: 'text', text: clean(m[2]), size: [54, 42, 34, 30][m[1].length - 1], bold: true, align: 'left' }); }
    else if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(l)) { flush(); out.push({ type: 'line', style: 'solid', stroke: 3, h: 14 }); }
    else if (!l.trim()) flush(); else para.push(l.replace(/^(\s*)[-*+]\s+\[ \]\s+/, '$1☐ ').replace(/^(\s*)[-*+]\s+\[[xX]\]\s+/, '$1☑ ').replace(/^(\s*)[-*+]\s+/, '$1• ').replace(/^>\s?/, '„ '));
  }
  flush(); return out;
}

const noDia = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MORSE = Object.fromEntries('A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----. ?..--.. !-.-.-- ,--..-- /-..-.'.split(' ').map(x => [x[0], x.slice(1)])); MORSE['.'] = '.-.-.-'; MORSE['-'] = '-....-';
const BR = [...'⠁⠃⠉⠙⠑⠋⠛⠓⠊⠚⠅⠇⠍⠝⠕⠏⠟⠗⠎⠞⠥⠧⠺⠭⠽⠵'];
export const TRANSFORMS = {
  upper: ['MAJUSCULE', s => s.toLocaleUpperCase('ro')], lower: ['minuscule', s => s.toLocaleLowerCase('ro')], title: ['Fiecare Cuvânt', s => s.toLocaleLowerCase('ro').replace(/(^|[\s\-„"(])(\p{L})/gu, (a, b, c) => b + c.toLocaleUpperCase('ro'))], nodia: ['Fără diacritice', noDia],
  morse: ['Cod Morse', s => noDia(s).toUpperCase().split('\n').map(l => l.trim().split(/\s+/).map(w => [...w].map(c => MORSE[c] || '').filter(Boolean).join(' ')).join(' / ')).join('\n').replace(/\./g, '•').replace(/-/g, '−')],
  braille: ['Braille (alfabet de bază)', s => [...noDia(s).toLowerCase()].map(c => /[a-z]/.test(c) ? BR[c.charCodeAt(0) - 97] : c).join('').replace(/\d+/g, n => '⠼' + [...n].map(d => BR[(+d + 9) % 10]).join(''))],
  binary: ['Binar', s => [...new TextEncoder().encode(s)].map(b => b.toString(2).padStart(8, '0')).join(' ')], hex: ['Hexazecimal', s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join(' ')], b64: ['Base64', s => btoa(String.fromCharCode(...new TextEncoder().encode(s)))],
  reverse: ['De la coadă la cap', s => s.split('\n').map(l => [...l].reverse().join('')).join('\n')], vertical: ['Pe verticală', s => [...s.replace(/\n/g, ' ')].join('\n')], bullets: ['Listă cu puncte', s => s.split('\n').filter(l => l.trim()).map(l => '• ' + l.trim()).join('\n')], numbered: ['Listă numerotată', s => s.split('\n').filter(l => l.trim()).map((l, i) => `${i + 1}. ${l.trim()}`).join('\n')], sort: ['Rânduri în ordine alfabetică', s => s.split('\n').filter(l => l.trim()).sort((a, b) => a.localeCompare(b, 'ro')).join('\n')],
};

// ---------- fonturi proprii ----------
async function register(f) { const face = new FontFace(f.id, f.data); await face.load(); document.fonts.add(face); if (!customFonts.includes(f.id)) customFonts.push(f.id); }
export async function loadFonts() { for (const f of await store.all('fonts').catch(() => [])) await register(f).catch(() => {}); }
export async function addFont(file) { const f = { id: file.name.replace(/\.\w+$/, '').replace(/["\\]/g, '').slice(0, 40), data: await file.arrayBuffer() }; try { await register(f); } catch { throw new Error('Fișierul nu e un font valid (TTF, OTF, WOFF).'); } await store.put('fonts', f); return f.id; }
