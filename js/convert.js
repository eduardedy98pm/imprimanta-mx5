// Convertoare: text/Markdown, CSV, transformări de text, fonturi proprii.
import { customFonts } from './elements.js';
import * as store from './store.js';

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
