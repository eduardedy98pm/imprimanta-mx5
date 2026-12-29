// Coduri de bare, coduri 2D (bwip-js) și markeri AR (ArUco original).
export const CODES = {
  qrcode: { label: 'QR', ex: 'https://exemplu.ro', d2: 1, hint: 'Text sau link, inclusiv diacritice.' },
  microqrcode: { label: 'Micro QR', ex: 'A12345', d2: 1, hint: 'Texte foarte scurte. Nu toate telefoanele îl citesc.' },
  datamatrix: { label: 'Data Matrix', ex: 'PIESA-001', d2: 1, hint: 'Foarte compact, bun pentru piese mici.' },
  azteccode: { label: 'Aztec', ex: 'BILET-2045', d2: 1, hint: 'Folosit la bilete de tren și avion.' },
  pdf417: { label: 'PDF417', ex: 'Text mai lung pentru documente', d2: 1, hint: 'Cod lat, pentru documente.' },
  aruco: { label: 'Marker AR', ex: '7', d2: 1, hint: 'Marker ArUco original pentru realitate augmentată: număr de la 0 la 1023.' },
  code128: { label: 'Code 128', ex: 'MX06-0001', hint: 'Litere, cifre și semne, fără diacritice.' },
  ean13: { label: 'EAN-13', ex: '594123456789', hint: '12 cifre; a 13-a (de control) se calculează singură.' },
  ean8: { label: 'EAN-8', ex: '5941234', hint: '7 cifre; a 8-a se calculează singură.' },
  upca: { label: 'UPC-A', ex: '01234567890', hint: '11 cifre; a 12-a se calculează singură.' },
  code39: { label: 'Code 39', ex: 'INV-0042', hint: 'Litere mari, cifre și - . $ / + %' },
  itf14: { label: 'ITF-14', ex: '1594123456789', hint: '13 cifre, pentru cutii și baxuri.' },
  rationalizedCodabar: { label: 'Codabar', ex: 'A123456B', hint: 'Cifre, între două litere A–D.' },
};
const cache = new Map();
const err = m => m.replace(/^.*?bwipp?\.?\w*#?\d*:?\s*/i, '').replace(/^\w+: /, '');

/** {cols, rows, cell(x,y), rowH} pentru 2D, {bars:[[x,w]], width, text} pentru 1D sau {error}. */
export function encode(kind, text, ec = 'M') {
  const key = kind + '|' + ec + '|' + text; if (cache.has(key)) return cache.get(key);
  let r;
  try {
    if (!text.trim()) throw new Error('Lipsește conținutul codului.');
    if (kind === 'code128' && /[^\x00-\x7f]/.test(text)) throw new Error('invalid character');
    if (kind === 'aruco') r = aruco(text);
    else {
      const o = { bcid: kind, text }; if (kind === 'qrcode') o.eclevel = ec;
      if (kind === 'ean13' || kind === 'ean8' || kind === 'upca') o.text = text.replace(/[\s-]/g, '');
      const b = globalThis.bwipjs.raw(o)[0];
      if (b.pixs) { const cols = b.pixx, rows = b.pixs.length / cols; r = { cols, rows, rowH: b.pixy / rows, get: (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && b.pixs[y * cols + x] === 1 }; }
      else { let x = 0; const bars = []; [...b.sbs].forEach((w, i) => { if (!(i & 1)) bars.push([x, w]); x += w; }); r = { bars, width: x, text: b.txt?.map?.(t => t[0]).join('') || digits(kind, o.text) }; }
    }
  } catch (e) { r = { error: friendly(kind, err(String(e.message || e))) }; }
  if (cache.size > 500) cache.clear(); cache.set(key, r); return r;
}
const friendly = (kind, m) => {
  if (/Lipsește|Markerul/.test(m)) return m;
  if (/check digit/i.test(m)) return 'Cifra de control e greșită. Scrie codul fără ultima cifră și se calculează singură.';
  if (/must be|digits/i.test(m) || /character|valid|too long|exceed|length|fit/i.test(m)) return `Conținut nepotrivit pentru ${CODES[kind].label}. ${CODES[kind].hint}`;
  return m;
};
function digits(kind, t) { // cifra de control pentru EAN/UPC
  const n = { ean13: 13, ean8: 8, upca: 12 }[kind]; if (!n || t.length >= n) return t;
  let s = 0; for (let i = 0; i < n - 1; i++) s += +t[n - 2 - i] * (i & 1 ? 1 : 3);
  return t + (10 - s % 10) % 10;
}
function aruco(text) {
  const id = +text; if (!Number.isInteger(id) || id < 0 || id > 1023) throw new Error('Markerul AR are nevoie de un număr de la 0 la 1023.');
  const W = [0x10, 0x17, 0x09, 0x0e], m = Array.from({ length: 7 }, () => Array(7).fill(true));
  for (let y = 0; y < 5; y++) { const w = W[(id >> (2 * (4 - y))) & 3]; for (let x = 0; x < 5; x++) m[y + 1][x + 1] = !((w >> (4 - x)) & 1); }
  return { cols: 7, rows: 7, rowH: 1, get: (x, y) => !!m[y]?.[x] };
}

/** Desenează codul în caseta w×h. Întoarce {error} sau {module} în puncte. */
export function drawCode(c, el, text, w, h) {
  const r = encode(el.kind, text, el.ec); if (r.error) return r;
  const q = el.quiet ?? 1;
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#000';
  if (r.get) {
    const k = Math.floor(Math.min(w / (r.cols + 2 * q), h / (r.rows * r.rowH + 2 * q)));
    if (k < 1) return { error: 'Caseta e prea mică pentru acest cod. Mărește-o sau scurtează textul.' };
    const kh = k * r.rowH, X = Math.floor((w - r.cols * k) / 2), Y = Math.floor((h - r.rows * kh) / 2), st = el.kind === 'qrcode' ? el.style : '';
    const eye = (x, y) => (x < 7 && y < 7) || (x >= r.cols - 7 && y < 7) || (x < 7 && y >= r.rows - 7);
    for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) if (r.get(x, y)) {
      const px = X + x * k, py = Y + y * kh;
      if (st === 'dots' && !eye(x, y) && k > 2) { c.beginPath(); c.arc(px + k / 2, py + k / 2, k * .48, 0, 7); c.fill(); }
      else if (st === 'soft' && !eye(x, y) && k > 2) { const a = r.get(x - 1, y), b = r.get(x + 1, y), u = r.get(x, y - 1), d = r.get(x, y + 1), R = k / 2; c.beginPath(); c.roundRect(px, py, k, k, [a || u ? 0 : R, b || u ? 0 : R, b || d ? 0 : R, a || d ? 0 : R]); c.fill(); }
      else c.fillRect(px, py, k, kh);
    }
    return { module: k };
  }
  const side = el.kind.startsWith('ean') || el.kind === 'upca', qz = Math.max(q, side && el.showText ? 9 : 0), k = Math.floor(w / (r.width + 2 * qz));
  if (k < 1) return { error: 'Codul nu încape pe lățime. Lărgește caseta sau scurtează textul.' };
  const X = Math.floor((w - r.width * k) / 2), fs = el.showText ? Math.min(Math.round(h * .3), Math.max(16, Math.min(30, 9 * k))) : 0, bh = h - (fs ? fs + 2 : 0);
  if (el.kind === 'itf14') { c.fillRect(0, 0, w, k * 2); c.fillRect(0, bh - k * 2, w, k * 2); }
  for (const [x, bw] of r.bars) c.fillRect(X + x * k, 0, bw * k, bh);
  if (fs) {
    c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.font = `700 ${fs}px "JetBrains Mono", monospace`;
    const put = (s, a, b) => { const st = (b - a) / s.length; [...s].forEach((ch, i) => c.fillText(ch, X + (a + st * (i + .5)) * k, h - Math.round(fs * .14))); }, t = r.text;
    if (el.kind === 'ean13') { put(t[0], -8, -1); put(t.slice(1, 7), 3, 45); put(t.slice(7), 50, 92); }
    else if (el.kind === 'ean8') { put(t.slice(0, 4), 3, 31); put(t.slice(4), 36, 64); }
    else if (el.kind === 'upca') { put(t[0], -8, -1); put(t.slice(1, 6), 10, 45); put(t.slice(6, 11), 50, 85); put(t[11], 96, 103); }
    else c.fillText(t || text, w / 2, h - Math.round(fs * .14), w);
  }
  return { module: k };
}
