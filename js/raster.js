// Prelucrarea imaginilor: ajustări, tramare (dithering) și împachetare pe biți.
export const DITHERS = {
  doc: 'Document (text clar)',
  threshold: 'Prag simplu', floyd: 'Floyd–Steinberg', atkinson: 'Atkinson', stucki: 'Stucki', jarvis: 'Jarvis', burkes: 'Burkes', sierra: 'Sierra Lite',
  bayer4: 'Bayer 4×4', bayer8: 'Bayer 8×8', halftone: 'Puncte de ziar', lines: 'Linii', noise: 'Granulat',
};
const K = { // [dx, dy, pondere], împărțit la div
  floyd: [16, [1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]],
  atkinson: [8, [1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]],
  stucki: [42, [1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]],
  jarvis: [48, [1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]],
  burkes: [32, [1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]],
  sierra: [4, [1, 0, 2], [-1, 1, 1], [0, 1, 1]],
};
const bayer = n => { let m = [[0]]; while (m.length < n) { const s = m.length; m = Array.from({ length: 2 * s }, (_, y) => Array.from({ length: 2 * s }, (_, x) => 4 * m[y % s][x % s] + [[0, 2], [3, 1]][+(y >= s)][+(x >= s)])); } return m; };
const B4 = bayer(4), B8 = bayer(8);

/** Luminanță 0…255, compusă peste alb. */
export function toGray(rgba) {
  const n = rgba.length / 4, g = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * 4, a = rgba[p + 3] / 255; g[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) * a + 255 * (1 - a); }
  return g;
}

export function adjust(g, w, h, o = {}) {
  let { brightness = 0, contrast = 0, gamma = 1, sharpen = 0, invert = false, effect = 'none', levels = false } = o;
  if (levels) { // întinde histograma, ignorând 1% la capete
    const hist = new Uint32Array(256); for (const v of g) hist[v | 0]++;
    const cut = g.length / 100; let a = 0, b = 255, s = 0;
    while (a < 254 && (s += hist[a]) < cut) a++; s = 0; while (b > a + 1 && (s += hist[b]) < cut) b--;
    g = g.map(v => (v - a) * 255 / (b - a));
  }
  const c = contrast >= 0 ? 1 + contrast / 25 : 1 + contrast / 100, br = brightness * 1.28;
  if (br || c !== 1 || gamma !== 1) g = g.map(v => { v = (v - 128) * c + 128 + br; v = v < 0 ? 0 : v > 255 ? 255 : v; return gamma === 1 ? v : 255 * (v / 255) ** (1 / gamma); });
  const at = (s, x, y) => s[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)];
  if (sharpen) { const s = g, k = sharpen / 40; g = s.map((v, i) => { const x = i % w, y = i / w | 0; return v + k * (v - (at(s, x - 1, y) + at(s, x + 1, y) + at(s, x, y - 1) + at(s, x, y + 1)) / 4); }); }
  if (effect === 'edges') { // contur (Sobel)
    const s = g; g = s.map((_, i) => { const x = i % w, y = i / w | 0, a = at(s, x - 1, y - 1), b = at(s, x, y - 1), d = at(s, x + 1, y - 1), e = at(s, x - 1, y), f = at(s, x + 1, y), p = at(s, x - 1, y + 1), q = at(s, x, y + 1), r = at(s, x + 1, y + 1);
      return 255 - Math.min(255, 1.4 * Math.hypot(d + 2 * f + r - a - 2 * e - p, p + 2 * q + r - a - 2 * b - d)); });
  } else if (effect === 'poster') g = g.map(v => Math.round(Math.max(0, Math.min(255, v)) / 85) * 85);
  if (invert) g = g.map(v => 255 - v);
  return g;
}

/** 1 = punct negru. */
export function dither(gray, w, h, algo = 'floyd', threshold = 128) {
  const out = new Uint8Array(w * h);
  if (K[algo]) {
    const g = Float32Array.from(gray, v => v < 0 ? 0 : v > 255 ? 255 : v), [div, ...ks] = K[algo];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const old = g[i], black = old < threshold, e = (old - (black ? 0 : 255)) / div; if (black) out[i] = 1;
      if (e) for (const [dx, dy, k] of ks) { const X = x + dx, Y = y + dy; if (X >= 0 && X < w && Y < h) g[Y * w + X] += e * k; }
    }
    return out;
  }
  if (algo === 'doc') { // prag raportat la fundalul local; zonele închise se tramează
    const B = 16, W = Math.ceil(w / B), H = Math.ceil(h / B), m = new Float32Array(W * H), bg = new Float32Array(W * H);
    for (let i = 0; i < gray.length; i++) { const k = (i / w / B | 0) * W + ((i % w) / B | 0); if (gray[i] > m[k]) m[k] = gray[i]; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) q = Math.max(q, m[Y * W + X]); } bg[y * W + x] = q; }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const b = bg[(y / B | 0) * W + (x / B | 0)], v = gray[i]; out[i] = (b > 150 ? v < b * threshold / 255 : v < 70 || v < (B8[y & 7][x & 7] + .5) * 4) ? 1 : 0; }
    return out;
  }
  const bias = threshold - 128; let seed = 1;
  const f = {
    bayer4: (x, y) => (B4[y & 3][x & 3] + .5) * 16, bayer8: (x, y) => (B8[y & 7][x & 7] + .5) * 4,
    halftone: (x, y) => { const u = (x + y) * Math.PI / 6, v = (x - y) * Math.PI / 6; return 128 + 63 * (Math.cos(u) + Math.cos(v)); },
    lines: (x, y) => 128 + 126 * Math.cos((x + y) * Math.PI / 4),
    noise: () => { seed = seed * 16807 % 2147483647; return 20 + seed % 216; },
  }[algo] || (() => 128);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) out[i] = gray[i] < f(x, y) + bias ? 1 : 0;
  return out;
}

/** Bitmap simplu: {w, h, d: Uint8Array cu 0/1}. */
export const bitmap = (w, h) => ({ w, h, d: new Uint8Array(w * h) });
export function rotate(b, deg) {
  deg = ((deg % 360) + 360) % 360; if (!deg) return b;
  const { w, h, d } = b, r = deg === 180 ? bitmap(w, h) : bitmap(h, w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y * w + x]) {
    if (deg === 90) r.d[x * r.w + (h - 1 - y)] = 1; else if (deg === 180) r.d[(h - 1 - y) * w + (w - 1 - x)] = 1; else r.d[(w - 1 - x) * r.w + y] = 1;
  }
  return r;
}
export function mirror(b) { const r = bitmap(b.w, b.h); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) r.d[y * b.w + b.w - 1 - x] = b.d[y * b.w + x]; return r; }
export const invert = b => ({ ...b, d: b.d.map(v => v ^ 1) });
export function crop(b, x0, y0, w, h) { const r = bitmap(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + x0, Y = y + y0; if (X >= 0 && Y >= 0 && X < b.w && Y < b.h) r.d[y * w + x] = b.d[Y * b.w + X]; } return r; }
export function stack(list, w) { const h = list.reduce((s, b) => s + b.h, 0), r = bitmap(w, h); let o = 0; for (const b of list) { r.d.set(b.d, o); o += b.d.length; } return r; }
/** Primul punct al liniei ajunge în bitul 0, cum cere imprimanta. */
export function pack(b) {
  const L = b.w >> 3, out = new Uint8Array(L * b.h);
  for (let i = 0, y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) if (b.d[i]) out[y * L + (x >> 3)] |= 1 << (x & 7);
  return out;
}
