// PDF → foi clare pe 48 mm și foi → PDF.
import { toGray, dither, crop } from './raster.js';
import { h, icon, btn, ibtn, range, text, toggle, seg, note, dialog, toast } from './ui.js';
import { make, sizeOf, prepare } from './elements.js';
import { newDoc, toCanvas, renderDoc, toBitmap, seriesCount } from './doc.js';
import { makeVars } from './vars.js';
import { WIDTH } from './protocol.js';

const DOT = 25.4 / 72 * 8; // un punct tipografic în puncte de imprimantă
let lib;
export async function openPdf(data, password) {
  if (!lib) { lib = await import('../vendor/pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; }
  return lib.getDocument({ data, password, isEvalSupported: false, standardFontDataUrl: new URL('../vendor/standard_fonts/', import.meta.url).href }).promise;
}
export function parseRange(s, max) { const r = new Set(); if (!s.trim()) return Array.from({ length: Math.min(max, 30) }, (_, i) => i + 1); for (const p of s.split(/[,; ]+/)) { const m = p.match(/^(\d+)(?:-(\d+))?$/); if (m) for (let i = +m[1]; i <= Math.min(max, +(m[2] || m[1])); i++) if (i > 0) r.add(i); } return [...r].slice(0, 60); }

const blank = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return c; };
/** Desenează o zonă (fracții 0…1) din pagină, direct la rezoluția finală, fără redimensionări ulterioare. */
async function raster(pg, scale, rot, z = { x: 0, y: 0, w: 1, h: 1 }) {
  const vp = pg.getViewport({ scale, rotation: (pg.rotate + rot) % 360 }), c = blank(vp.width * z.w, vp.height * z.h);
  await pg.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: [1, 0, 0, 1, -vp.width * z.x, -vp.height * z.y] }).promise; return c;
}
/** Zona cu conținut, ca fracții. */
async function contentZone(pg, rot, z) {
  const c = await raster(pg, 1, rot, z), g = toGray(c.getContext('2d').getImageData(0, 0, c.width, c.height).data), w = c.width, H = c.height; let x0 = w, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < g.length; i++) if (g[i] < 225) { const x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return z; x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w, x1 + 3); y1 = Math.min(H, y1 + 3);
  return { x: z.x + x0 / w * z.w, y: z.y + y0 / H * z.h, w: (x1 - x0) / w * z.w, h: (y1 - y0) / H * z.h };
}
/** Taie imaginea în benzi de cel mult max puncte, pe cât se poate printre rândurile de text. */
export function bands(ink, max) {
  const out = [], n = ink.length; let y = 0;
  while (y < n) {
    while (y < n && ink[y] === 0) y++; if (y >= n) break;
    if (n - y <= max) { out.push([y, n]); break; }
    let best = y + max, cost = Infinity; for (let k = y + max; k > y + max * .55; k--) { const q = ink[k - 1] + ink[Math.min(n - 1, k)] + (y + max - k) * .02; if (q < cost) { cost = q; best = k; if (!ink[k - 1] && !ink[k]) break; } }
    out.push([y, best]); y = best;
  }
  return out.map(([a, b]) => { while (b > a + 1 && ink[b - 1] === 0) b--; return [a, b]; });
}
const sub = (c, y0, y1) => { const r = blank(c.width, y1 - y0); r.getContext('2d').drawImage(c, 0, -y0); return r; };
const imgEl = (c, th, o) => make('image', { src: c.toDataURL('image/png'), w: c.width, h: c.height, dither: 'doc', threshold: th, brightness: 0, contrast: 0, gamma: 1, sharpen: 0, levels: false, ...o });

// ---------- text rearanjat ----------
const KEEP = /(?:^|[\s„"(])(?:într|dintr|printr|s|m|n|l|i|mi|ți|ne|le|te|nu|de|v|să|se|așa|prim|vice|ex|non|anti)-$/i;
const fixChars = s => s.replace(/[\ufb00-\ufb06]/g, x => x.normalize('NFKC')).replace(/ş/g, 'ș').replace(/ţ/g, 'ț').replace(/Ş/g, 'Ș').replace(/Ţ/g, 'Ț').replace(/\u00ad/g, '').replace(/[\u00a0\u2000-\u200a]/g, ' ');
export function reflow(items, bold = () => false) { // items: {s, x, y, w, h, f}; y crește în jos
  const L = []; for (const t of items) { if (!t.s.trim()) continue; const l = L.at(-1); if (l && Math.abs(l.y - t.y) < Math.max(l.h, t.h) * .5 && t.x > l.x0 - l.h * 30) { l.t.push(t); l.h = Math.max(l.h, t.h); l.x0 = Math.min(l.x0, t.x); l.x1 = Math.max(l.x1, t.x + t.w); } else L.push({ y: t.y, h: t.h, x0: t.x, x1: t.x + t.w, t: [t] }); }
  if (!L.length) return [];
  for (const l of L) { l.t.sort((a, b) => a.x - b.x); let s = '', e = null; l.wide = false; for (const t of l.t) { if (e !== null) { const g = t.x - e; if (g > l.h * 1.6) { s = s.trimEnd() + '   '; l.wide = true; } else if (g > l.h * .13 && !/\s$/.test(s) && !/^\s/.test(t.s)) s += ' '; } s += t.s; e = t.x + t.w; } l.s = fixChars(s).trim(); l.b = l.t.every(t => bold(t.f)); }
  const sizes = {}; for (const l of L) { const k = Math.round(l.h * 2) / 2; sizes[k] = (sizes[k] || 0) + l.s.length; } const body = +Object.entries(sizes).sort((a, b) => b[1] - a[1])[0][0], right = Math.max(...L.filter(l => Math.abs(l.h - body) < body * .15).map(l => l.x1), 1), left = Math.min(...L.map(l => l.x0));
  const out = []; let prev = null;
  for (const l of L) {
    const head = l.h > body * 1.15 ? 2 : l.b && l.s.length < 90 ? 1 : 0, bullet = /^([•▪◦●■○–—-]|\d{1,2}[.)]|[a-z][.)])\s/i.test(l.s), p = out.at(-1), dy = prev ? l.y - prev.y : 0;
    const join = p && p.head === head && Math.abs(prev.h - l.h) < l.h * .12 && dy > 0 && dy < l.h * 1.75 && !bullet && !l.wide && !prev.wide && (head === 2 || prev.x1 - left > (right - left) * .82);
    if (join) { const d = /\p{L}-$/u.test(p.s) && /^\p{Ll}/u.test(l.s); p.s = d && !KEEP.test(p.s) ? p.s.slice(0, -1) + l.s : d ? p.s + l.s : p.s + ' ' + l.s; } else out.push({ s: l.s, head, gap: prev && (dy > l.h * 1.75 || dy < 0) }); prev = l;
  }
  return out;
}
async function pageText(pg, rot, z) {
  const vp = pg.getViewport({ scale: 1, rotation: (pg.rotate + rot) % 360 }), tc = await pg.getTextContent(), items = [];
  for (const t of tc.items) { if (!t.str) continue; const m = lib.Util.transform(vp.transform, t.transform), hh = Math.hypot(m[2], m[3]) || t.height; if (Math.abs(m[1]) > Math.abs(m[0])) continue; const x = m[4], y = m[5]; if (x < z.x * vp.width - 1 || x > (z.x + z.w) * vp.width || y < z.y * vp.height || y > (z.y + z.h) * vp.height + 1) continue; items.push({ s: t.str, x, y, w: t.width, h: hh, f: t.fontName }); }
  return reflow(items, f => { try { return pg.commonObjs.has(f) && /bold|black|heavy|semibold/i.test(pg.commonObjs.get(f).name || ''); } catch { return false; } });
}
async function textEls(paras, fs, fnt) {
  const els = []; let y = 4, buf = []; const put = async o => { const e = make('text', { align: 'left', font: fnt, x: 4, w: 376, y, lh: 1.22, ...o }); await prepare([e]); els.push(e); y += sizeOf(e, makeVars(newDoc())).h; };
  const flush = async () => { if (buf.length) await put({ text: buf.join('\n'), size: fs, bold: false }); buf = []; };
  for (const p of paras) { if (p.head) { await flush(); y += els.length ? Math.round(fs * .35) : 0; await put({ text: p.s, size: Math.round(fs * (p.head === 2 ? 1.35 : 1.05)), bold: true, lh: 1.15 }); y += 2; } else { if (p.gap && buf.length) { await flush(); y += Math.round(fs * .4); } buf.push(p.s); } }
  await flush(); return els;
}

/** O pagină PDF → listă de foi (fiecare: elemente + formatul paginii). */
export async function convertPage(pg, o) {
  let z = o.zone || { x: 0, y: 0, w: 1, h: 1 };
  if (o.mode === 'text') { const t = await pageText(pg, o.rot, z); return t.length ? [{ page: { across: 48, land: false, auto: true, margin: 1 }, els: await textEls(t, o.fs, o.font) }] : []; }
  if (o.trim) z = await contentZone(pg, o.rot, z); const vp = pg.getViewport({ scale: 1, rotation: (pg.rotate + o.rot) % 360 }), W = vp.width * z.w;
  if (o.mode === 'page') { const n = +o.strips, c = await raster(pg, WIDTH * n / W, o.rot, z), r = blank(WIDTH * n, c.height); r.getContext('2d').drawImage(c, 0, 0); return [{ page: { across: 48 * n, land: false, auto: true, margin: 0 }, els: [imgEl(r, o.th, { x: 0, y: 0 })] }]; }
  const c = await raster(pg, Math.min(DOT * o.pct / 100, 8000 / W), o.rot, z), g = toGray(c.getContext('2d').getImageData(0, 0, c.width, c.height).data), ink = new Float64Array(c.height); for (let i = 0; i < g.length; i++) if (g[i] < 190) ink[i / c.width | 0]++;
  return bands(ink, WIDTH).map(([a, b]) => { const s = sub(c, a, b); return { page: { across: 48, land: true, auto: true, margin: 0 }, els: [imgEl(s, o.th, { x: 0, y: Math.round((WIDTH - s.height) / 2) })] }; });
}

const cm = d => (d / 80).toFixed(d < 800 ? 1 : 0).replace('.', ',') + ' cm';
export async function pdfDialog(file, open, start = {}) {
  let pdf; const buf = await file.arrayBuffer();
  try { pdf = await openPdf(buf.slice(0)); } catch (e) { if (e.name !== 'PasswordException') throw new Error('PDF-ul nu poate fi deschis. E posibil să fie incomplet.'); let pw = ''; if (await dialog('PDF protejat', text('Parola documentului', '', v => { pw = v; }, { type: 'password', autocomplete: 'off' }), [{ label: 'Deschide', icon: 'lock-open', cls: 'primary', value: 'ok' }]) !== 'ok') return; try { pdf = await openPdf(buf.slice(0), pw); } catch { throw new Error('Parola nu e corectă.'); } }
  const N = pdf.numPages, o = { mode: 'text', rot: 0, zone: null, trim: true, strips: 2, pct: 85, fs: 26, font: 'Onest', th: 165, ...start }; let cur = 1, rng = '', busy = false, again = false, timer, hasText = true;
  const src = h('div', { class: 'pdfsrc' }), sel = h('i', { class: 'pdfsel', hidden: true }), lab = h('span', {}), opts = h('div', { class: 'wiz' }), res = h('div', { class: 'pdfres' }), info = h('p', { class: 'note' });
  async function page() { const pg = await pdf.getPage(cur), vp = pg.getViewport({ scale: 1, rotation: (pg.rotate + o.rot) % 360 }), c = await raster(pg, 900 / Math.max(vp.width, vp.height), o.rot); src.replaceChildren(c, sel); lab.textContent = `Pagina ${cur} din ${N}`; mark(); }
  const mark = () => { sel.hidden = !o.zone; if (o.zone) { const z = o.zone; sel.style.cssText = `left:${z.x * 100}%;top:${z.y * 100}%;width:${z.w * 100}%;height:${z.h * 100}%`; } };
  async function show() {
    if (busy) { again = true; return; } busy = true; info.textContent = 'Pregătesc previzualizarea…';
    try { do { again = false; const pg = await pdf.getPage(cur), out = await convertPage(pg, o); if (!out.length) { res.replaceChildren(); info.textContent = o.mode === 'text' ? 'Pagina nu conține text, probabil e scanată. Folosește „Pe rânduri” sau „Toată pagina”.' : 'Zona aleasă e goală.'; continue; }
      let len = 0; const cs = []; for (const p of out) { const r = await renderDoc(newDoc('', p.page, p.els)); const strips = Math.max(1, Math.round(p.page.across / 48)); len += (p.page.land ? r.w : r.h) * strips; if (cs.length < 3) { r.canvas.className = p.page.land ? 'land' : ''; if (!p.page.land && r.canvas.height > 1100) { const k = blank(r.w, 1100); k.getContext('2d').drawImage(r.canvas, 0, 0); cs.push(k); } else cs.push(r.canvas); } } res.replaceChildren(...cs); const k = parseRange(rng, N).length; info.textContent = `Pagina aceasta: ${out.length > 1 ? out.length + ' benzi, ' : ''}circa ${cm(len)} de hârtie${k > 1 ? `; pentru ${k} pagini, în jur de ${cm(len * k)}` : ''}.`; } while (again); } catch (e) { console.error(e); info.textContent = 'Previzualizarea nu a reușit: ' + e.message; } finally { busy = false; }
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(show, 260); }, set = k => v => { o[k] = v; soon(); };
  const HELP = { text: 'Scoate textul din PDF și îl așază din nou, mare, pe lățimea rolei. Cel mai ușor de citit. Imaginile și tabelele complicate nu se păstrează.', rows: 'Pagina rămâne exact cum e, dar se tipărește culcat, în benzi tăiate printre rânduri. Bun pentru facturi, tabele, scrisori.', page: 'Pagina în picioare, pe una sau mai multe fâșii lipite una lângă alta. Bun pentru etichete de colet (AWB), bilete și planuri.' };
  const fill = () => { opts.replaceChildren(note(HELP[o.mode]), ...(o.mode === 'text' ? [range('Mărimea textului', o.fs, 16, 60, 1, set('fs'), 'pt'), seg('Font', o.font, { Onest: 'Normal', 'Roboto Slab': 'Cu picioruțe', 'JetBrains Mono': 'Mono', Oswald: 'Îngust' }, set('font'))] : [o.mode === 'rows' ? range('Mărime față de original', o.pct, 40, 200, 5, set('pct'), '%') : seg('Fâșii de 48 mm', String(o.strips), { 1: '1', 2: '2', 3: '3', 4: '4' }, set('strips')), range('Grosimea literelor', o.th, 90, 235, 5, set('th')), toggle('Taie marginile albe', o.trim, set('trim'))])); };
  let p0 = null; const at = e => { const r = src.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
  let cropping = false; const cropBtn = btn('Alege o zonă', 'scan-line', () => { cropping = !cropping; src.classList.toggle('crop', cropping); cropBtn.setAttribute('aria-pressed', String(cropping)); if (!cropping && o.zone) { o.zone = null; mark(); show(); } cropBtn.lastChild.textContent = cropping ? 'Renunță la zonă' : 'Alege o zonă'; });
  src.addEventListener('pointerdown', e => { if (!cropping) return; e.preventDefault(); src.setPointerCapture(e.pointerId); p0 = at(e); }); src.addEventListener('pointermove', e => { if (!p0) return; const q = at(e); o.zone = { x: Math.min(p0[0], q[0]), y: Math.min(p0[1], q[1]), w: Math.abs(q[0] - p0[0]), h: Math.abs(q[1] - p0[1]) }; mark(); }); const up = () => { if (!p0) return; p0 = null; if (o.zone && (o.zone.w < .02 || o.zone.h < .01)) o.zone = null; mark(); show(); }; src.addEventListener('pointerup', up); src.addEventListener('pointercancel', up);
  const go = async n => { cur = Math.max(1, Math.min(N, n)); await page(); show(); };
  if (!start.mode) { const t = await (await pdf.getPage(1)).getTextContent(); hasText = t.items.reduce((a, i) => a + (i.str || '').trim().length, 0) > 60; if (!hasText) o.mode = 'rows'; }
  const mode = seg('Cum îl tipărim', o.mode, { text: 'Text mărit', rows: 'Pe rânduri', page: 'Toată pagina' }, v => { o.mode = v; fill(); show(); });
  fill(); const first = page().then(show);
  const body = h('div', { class: 'pdfd' }, h('div', { class: 'pdfl' }, h('div', { class: 'pdfnav' }, N > 1 && ibtn('Pagina anterioară', 'chevron-left', () => go(cur - 1)), lab, N > 1 && ibtn('Pagina următoare', 'chevron-right', () => go(cur + 1)), ibtn('Rotește pagina', 'rotate-cw', () => { o.rot = (o.rot + 90) % 360; o.zone = null; page().then(show); })), src, cropBtn), h('div', { class: 'pdfr' }, mode, opts, N > 1 && text(`Pagini de tipărit (ex. 1, 3-5; gol = ${N > 30 ? 'primele 30' : 'toate'})`, '', v => { rng = v; soon(); }), h('h3', {}, 'Așa iese'), info, res));
  await dialog(file.name, body, [{ label: 'Pune pe foaie', icon: 'check', cls: 'primary', run: async () => {
    const list = parseRange(rng, N); if (!list.length) { toast('Nicio pagină nu se potrivește cu selecția.', 'bad'); return false; } await first; const foot = body.closest('dialog').querySelector('footer .btn'); foot.disabled = true; const out = [];
    try { for (const [i, n] of list.entries()) { foot.lastChild.textContent = `Convertesc ${i + 1} din ${list.length}…`; out.push(...await convertPage(await pdf.getPage(n), o)); } if (!out.length) throw new Error(o.mode === 'text' ? 'Paginile alese nu conțin text. Încearcă „Pe rânduri”.' : 'Paginile alese sunt goale.'); } catch (e) { toast(e.message, 'bad'); foot.disabled = false; foot.lastChild.textContent = 'Pune pe foaie'; return false; }
    const d = newDoc(file.name.replace(/\.pdf$/i, ''), out[0].page, out.flatMap((p, i) => p.els.map(e => out.length > 1 ? { ...e, only: i } : e))); if (out.length > 1) { d.multi = true; d.series = { ...d.series, count: out.length }; } open(d); toast(out.length > 1 ? `${out.length} bucăți gata de tipărit.` : 'PDF gata de tipărit.', 'good');
  } }]);
  pdf.destroy();
}

// ---------- export ----------
/** Bitmapuri 1-bit → PDF la mărimea reală (8 puncte = 1 mm). */
export async function makePdf(list) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0; const add = b => { if (typeof b === 'string') b = enc.encode(b); parts.push(b); len += b.length; }, obj = (n, f) => { off[n] = len; add(`${n} 0 obj\n`); f(); add('\nendobj\n'); };
  const zip = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  add('%PDF-1.5\n%\u00e2\u00e3\n'); obj(1, () => add('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => add(`<</Type/Pages/Count ${list.length}/Kids[${list.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`));
  for (const [i, b] of list.entries()) { const L = Math.ceil(b.w / 8), raw = new Uint8Array(L * b.h).fill(255); for (let y = 0, k = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, k++) if (b.d[k]) raw[y * L + (x >> 3)] &= ~(128 >> (x & 7)); const z = await zip(raw), W = +(b.w / DOT).toFixed(3), H = +(b.h / DOT).toFixed(3), n = 3 + i * 3, s = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
    obj(n, () => add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${n + 1} 0 R/Resources<</XObject<</I ${n + 2} 0 R>>>>>>`)); obj(n + 1, () => add(`<</Length ${s.length}>>stream\n${s}\nendstream`)); obj(n + 2, () => { add(`<</Type/XObject/Subtype/Image/Width ${b.w}/Height ${b.h}/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode/Length ${z.length}>>stream\n`); add(z); add('\nendstream'); }); }
  const x = len, n = off.length; add(`xref\n0 ${n}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: 'application/pdf' });
}
export async function docToPdf(doc) { const out = [], n = Math.min(300, seriesCount(doc)); for (let i = 0; i < n; i++) out.push(toBitmap((await renderDoc(doc, makeVars(doc, i))).canvas)); return makePdf(out); }
