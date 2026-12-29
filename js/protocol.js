// Protocolul imprimantelor „cat printer” (GB/GT/MX05/MX06…).
// Cadru: 51 78 | cmd | 00 | lungime LE16 | date | crc8(date) | FF
// Fiecare linie are 384 de puncte = 48 octeți, cu primul punct în bitul cel mai puțin semnificativ.
export const WIDTH = 384, LINE = WIDTH / 8, DPMM = 8;

const CRC = new Uint8Array(256).map((_, i) => { for (let b = 0; b < 8; b++) i = i & 0x80 ? (i << 1) ^ 7 : i << 1; return i; });
export const crc8 = d => d.reduce((c, b) => CRC[c ^ b], 0);

export function frame(cmd, data) {
  const n = data.length, p = new Uint8Array(n + 8);
  p.set([0x51, 0x78, cmd, 0, n & 255, n >> 8]); p.set(data, 6);
  p[n + 6] = crc8(p.subarray(6, n + 6)); p[n + 7] = 0xff;
  return p;
}
const u16 = v => { v = Math.max(0, Math.min(0xffff, Math.round(v))); return [v & 255, v >> 8]; };

export const cmd = {
  state: () => frame(0xa3, [0]),
  info: () => frame(0xa8, [0]),
  update: () => frame(0xa9, [0]),
  quality: v => frame(0xa4, [v]),               // 0x31…0x35, 0x32 = 200 dpi
  energy: v => frame(0xaf, u16(v)),             // 0…0xFFFF
  mode: v => frame(0xbe, [v]),                  // 0 = imagine, 1 = text
  speed: v => frame(0xbd, [v]),                 // mai mare = mai lent
  feed: v => frame(0xa1, u16(v)),
  retract: v => frame(0xa0, u16(v)),
  latticeStart: () => frame(0xa6, [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c]),
  latticeEnd: () => frame(0xa6, [0xaa, 0x55, 0x17, 0, 0, 0, 0, 0, 0, 0, 0x17]),
  line: d => frame(0xa2, d),
};

/** Linie comprimată RLE (0xBF): bitul 7 = negru, restul = lungimea. null dacă nu merită. */
export function rle(line) {
  const out = []; let prev = line[0] & 1, run = 0;
  const flush = () => { while (run > 0) { const n = Math.min(run, 127); out.push((prev << 7) | n); run -= n; } };
  for (let x = 0; x < WIDTH; x++) {
    const b = (line[x >> 3] >> (x & 7)) & 1;
    if (b !== prev) { flush(); prev = b; run = 0; if (out.length >= LINE) return null; }
    run++;
  }
  flush();
  return out.length < LINE ? out : null;
}

export const blankLines = n => Array.from({ length: Math.max(0, Math.round(n)) }, () => cmd.line(new Uint8Array(LINE)));

/** Avansul hârtiei. MX05/MX06 nu tratează corect comanda A1, așa că implicit trimitem linii goale. */
export const feedPackets = (n, mode = 'lines') => n <= 0 ? [] : mode === 'lines' ? blankLines(n) : [cmd.feed(n)];

export function startPackets(o) {
  return [cmd.state(), cmd.quality(o.quality ?? 0x32), cmd.speed(o.speed ?? 36), cmd.energy(o.energy ?? 0x4000), cmd.mode(o.mode ?? 1), cmd.update(), cmd.latticeStart()];
}
export function endPackets(o) {
  return [cmd.latticeEnd(), cmd.speed(8), ...feedPackets(o.feed ?? 0, o.feedMode), cmd.state()];
}

/** data: linii împachetate, câte 48 de octeți. */
export function encodeJob(data, o = {}) {
  const out = startPackets(o);
  for (let i = 0; i < data.length; i += LINE) {
    const l = data.subarray(i, i + LINE), c = o.compress ? rle(l) : null;
    out.push(c ? frame(0xbf, c) : cmd.line(l));
  }
  return out.concat(endPackets(o));
}

/** Desparte cadrele dintr-o notificare. */
export function parseFrames(bytes) {
  const out = [];
  for (let i = 0; i + 7 < bytes.length;) {
    if (bytes[i] !== 0x51 || bytes[i + 1] !== 0x78) { i++; continue; }
    const n = bytes[i + 4] | (bytes[i + 5] << 8);
    if (i + 6 + n > bytes.length) break;
    out.push({ cmd: bytes[i + 2], data: bytes.slice(i + 6, i + 6 + n) }); i += n + 8;
  }
  return out;
}
/** Modelul după numele Bluetooth (ex. „MX06-1234”); fără nume recunoscut rămâne MX06. */
export const modelOf = n => String(n || '').toUpperCase().match(/MXTP|MX\d\d|GB0\d|GT01|YT01|PD01|SC03|X[56]H?/)?.[0] || 'MX06';
export const isWorking = b => !!(b & 0x80);
/** Biții de stare raportați de A3 (după comportamentul cunoscut al familiei). */
export function parseState(b) {
  const f = [];
  if (b & 1) f.push('Fără hârtie'); if (b & 2) f.push('Capac deschis');
  if (b & 4) f.push('Supraîncălzită'); if (b & 8) f.push('Baterie descărcată');
  return f;
}
