// Generatoare: fiecare are parametri editabili (params) și o funcție de desen draw(c, w, h, p, v).
import { LUNI, subst } from './vars.js';
export const rng = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const font = (px, w = 700, f = 'Onest') => `${w} ${px}px "${f}", sans-serif`;
const center = (c, t, x, y, max) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y, max); };
const rect = (c, x, y, w, h) => c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
const box = (c, x, y, w, h, t = 2) => { rect(c, x, y, w, t); rect(c, x, y + h - t, w, t); rect(c, x, y, t, h); rect(c, x + w - t, y, t, h); };
const lines = s => String(s).split('\n').map(x => x.trim()).filter(Boolean);
const num = (label, min, max, step = 1) => ({ label, type: 'range', min, max, step });
const seed = { label: 'Variantă', type: 'seed' };

// --- Sudoku ---
function solve(g, r, limit = 1) { // numără soluțiile, alegând mereu celula cu cele mai puține variante
  let best = null, opts;
  for (let i = 0; i < 81; i++) if (!g[i]) {
    const used = new Set(), y = i / 9 | 0, x = i % 9;
    for (let k = 0; k < 9; k++) { used.add(g[y * 9 + k]); used.add(g[k * 9 + x]); used.add(g[(y / 3 | 0) * 27 + (x / 3 | 0) * 3 + (k / 3 | 0) * 9 + k % 3]); }
    const o = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => !used.has(n));
    if (!o.length) return 0; if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length === 1) break; }
  }
  if (best === null) return 1;
  let n = 0; for (const v of r ? shuffle(opts, r) : opts) { g[best] = v; n += solve(g, r, limit - n); if (n >= limit) { if (!r) g[best] = 0; return n; } }
  g[best] = 0; return n;
}
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) { if (memo.size > 60) memo.clear(); memo.set(k, f()); } return memo.get(k); };
export function sudoku(sd, level) {
  return once(`s${sd}|${level}`, () => {
    const r = rng(sd), full = Array(81).fill(0); solve(full, r); const g = [...full]; let left = 81; const goal = { usor: 42, mediu: 34, greu: 27 }[level] || 34;
    for (const i of shuffle([...g.keys()], r)) { if (left <= goal) break; const k = g[i]; g[i] = 0; if (solve([...g], null, 2) !== 1) g[i] = k; else left--; }
    return { puzzle: g, full };
  });
}
// --- Labirint ---
export function maze(n, m, sd) {
  return once(`m${n}|${m}|${sd}`, () => {
    const r = rng(sd), R = Array(n * m).fill(1), D = Array(n * m).fill(1), seen = new Set([0]), st = [0]; // R/D = perete la dreapta/jos
    while (st.length) {
      const i = st.at(-1), x = i % n, y = i / n | 0, nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < m && !seen.has(b * n + a));
      if (!nb.length) { st.pop(); continue; }
      const [a, b] = nb[Math.floor(r() * nb.length)], j = b * n + a; if (b === y) R[Math.min(i, j)] = 0; else D[Math.min(i, j)] = 0; seen.add(j); st.push(j);
    }
    return { R, D };
  });
}
// --- Căutare de cuvinte ---
export function wordSearch(words, n, sd) {
  return once(`w${words}|${n}|${sd}`, () => {
    const r = rng(sd), g = Array(n * n).fill(''), placed = [], list = lines(words.replace(/,/g, '\n')).map(w => w.toLocaleUpperCase('ro').replace(/[^\p{L}]/gu, '')).filter(w => w && [...w].length <= n).sort((a, b) => b.length - a.length);
    for (const w of list) for (let t = 0; t < 300; t++) {
      const [dx, dy] = [[1, 0], [0, 1], [1, 1], [1, -1]][Math.floor(r() * 4)], L = [...w], x = Math.floor(r() * (n - dx * (L.length - 1))), y0 = Math.floor(r() * (n - Math.abs(dy) * (L.length - 1))), y = dy < 0 ? y0 + L.length - 1 : y0;
      if (L.every((ch, i) => { const q = g[(y + dy * i) * n + x + dx * i]; return !q || q === ch; })) { L.forEach((ch, i) => { g[(y + dy * i) * n + x + dx * i] = ch; }); placed.push(w); break; }
    }
    const abc = 'AAAĂÂBCCDDEEEEFGHIIIÎJLLMMNNNOOPRRRSSȘTTȚUUVZ'; return { grid: g.map(c => c || abc[Math.floor(r() * abc.length)]), placed };
  });
}

export const GENS = {
  calendar: {
    label: 'Calendar lunar', icon: 'calendar', w: 368, h: 330, params: { month: { label: 'Luna', type: 'month' }, title: { label: 'Arată titlul', type: 'toggle' }, wk: { label: 'Marchează weekendul', type: 'toggle' }, today: { label: 'Marchează ziua (0 = niciuna)', type: 'range', min: 0, max: 31, step: 1 } },
    def: () => ({ month: '', title: true, wk: true, today: 0 }),
    draw(c, w, h, p, v) {
      const [y, m] = p.month ? p.month.split('-').map(Number) : [v.now.getFullYear(), v.now.getMonth() + 1], first = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate(), rows = Math.ceil((first + days) / 7), top = p.title ? h * .16 : 0, cw = w / 7, ch = (h - top) / (rows + 1), fs = Math.min(cw * .5, ch * .68);
      if (p.title) { c.font = font(top * .7); center(c, `${LUNI[m - 1][0].toUpperCase()}${LUNI[m - 1].slice(1)} ${y}`, w / 2, top * .45, w); }
      rect(c, 0, top, w, ch); c.fillStyle = '#fff'; c.font = font(fs); 'LMMJVSD'.split('').forEach((d, i) => center(c, d, cw * (i + .5), top + ch * .54)); c.fillStyle = '#000';
      for (let d = 1; d <= days; d++) { const k = first + d - 1, x = k % 7, r = k / 7 | 0, cx = cw * (x + .5), cy = top + ch * (r + 1.54); c.font = font(fs, x > 4 && p.wk ? 700 : 400);
        if (d === +p.today) { c.beginPath(); c.arc(cx, cy - ch * .03, Math.min(cw, ch) * .47, 0, 7); c.fill(); c.fillStyle = '#fff'; } center(c, d, cx, cy); c.fillStyle = '#000'; }
    },
  },
  checklist: {
    label: 'Listă cu bife', icon: 'list-checks', w: 368, h: 330, params: { title: { label: 'Titlu', type: 'text' }, items: { label: 'Câte un rând pentru fiecare', type: 'textarea' }, blanks: num('Rânduri goale', 0, 15), box: { label: 'Bifă', type: 'select', options: { square: 'Pătrat', circle: 'Cerc', none: 'Fără' } }, rule: { label: 'Linie sub rând', type: 'toggle' } },
    def: () => ({ title: 'De făcut', items: 'Primul lucru\nAl doilea lucru\nAl treilea lucru', blanks: 2, box: 'square', rule: true }),
    draw(c, w, h, p, v) {
      const it = [...lines(subst(p.items, v)), ...Array(+p.blanks).fill('')], t = subst(p.title, v), rh = h / Math.max(1, it.length + (t ? 1.4 : 0)); let y = 0;
      c.textBaseline = 'middle'; if (t) { c.textAlign = 'left'; c.font = font(Math.min(rh, 60)); c.fillText(t, 0, rh * .62, w); y = rh * 1.4; rect(c, 0, y - 4, w, 4); }
      const s = Math.min(rh * .56, 36); it.forEach(x => { const by = y + (rh - s) / 2; let tx = 0; if (p.box === 'square') { box(c, 1, by, s, s, 3); tx = s + 12; } else if (p.box === 'circle') { c.lineWidth = 3; c.beginPath(); c.arc(s / 2 + 2, by + s / 2, s / 2 - 1, 0, 7); c.stroke(); tx = s + 14; }
        c.textAlign = 'left'; c.font = font(Math.min(rh * .56, 34), 400); c.fillText(x, tx, y + rh * .53, w - tx); if (p.rule) rect(c, tx, y + rh - 2, w - tx, 1); y += rh; });
    },
  },
  habit: {
    label: 'Urmărire obiceiuri', icon: 'calendar-check', w: 368, h: 260, params: { title: { label: 'Titlu', type: 'text' }, items: { label: 'Obiceiuri, câte unul pe rând', type: 'textarea' }, days: num('Zile', 5, 31) },
    def: () => ({ title: 'Săptămâna mea', items: 'Apă\nMișcare\nCitit\nSomn', days: 7 }),
    draw(c, w, h, p, v) {
      const it = lines(p.items), n = +p.days, t = subst(p.title, v), rh = h / (it.length + 1 + (t ? 1 : 0)), lw = w * (n > 14 ? .22 : .34), cw = (w - lw) / n; let y = 0;
      c.textBaseline = 'middle'; if (t) { c.font = font(Math.min(rh * .7, 42)); center(c, t, w / 2, rh * .45, w); y = rh; }
      c.font = font(Math.min(cw * .7, rh * .5, 26)); for (let i = 0; i < n; i++) center(c, n === 7 ? 'LMMJVSD'[i] : i + 1, lw + cw * (i + .5), y + rh / 2); y += rh;
      it.forEach(x => { c.textAlign = 'left'; c.font = font(Math.min(rh * .5, 28), 400); c.fillText(x, 0, y + rh / 2, lw - 6); const s = Math.min(cw, rh) - 4; for (let i = 0; i < n; i++) box(c, lw + cw * (i + .5) - s / 2, y + (rh - s) / 2, s, s, 2); y += rh; });
    },
  },
  sudoku: {
    label: 'Sudoku', icon: 'grid-3x3', w: 368, h: 368, ratio: 1, params: { level: { label: 'Dificultate', type: 'select', options: { usor: 'Ușor', mediu: 'Mediu', greu: 'Greu' } }, solution: { label: 'Arată soluția', type: 'toggle' }, seed },
    def: () => ({ level: 'mediu', solution: false, seed: 1 }),
    draw(c, w, h, p) {
      const s = Math.min(w, h), k = Math.floor((s - 5) / 9), W = k * 9, { puzzle, full } = sudoku(p.seed, p.level), g = p.solution ? full : puzzle;
      for (let i = 0; i <= 9; i++) { const t = i % 3 ? 1 : 5, o = i * k + (i % 3 ? 2 : 0); rect(c, o, 0, t, W + 5); rect(c, 0, o, W + 5, t); }
      g.forEach((d, i) => { if (d) { c.font = font(k * .66, puzzle[i] ? 700 : 400); center(c, d, (i % 9 + .5) * k + 3, ((i / 9 | 0) + .54) * k + 3); } });
    },
  },
  maze: {
    label: 'Labirint', icon: 'route', w: 368, h: 368, params: { cols: num('Coloane', 6, 40), seed }, def: () => ({ cols: 16, seed: 1 }),
    draw(c, w, h, p) {
      const n = +p.cols, k = Math.floor((w - 4) / n), m = Math.max(2, Math.floor((h - 4) / k)), { R, D } = maze(n, m, p.seed), t = k > 12 ? 4 : 2;
      rect(c, k, 0, (n - 1) * k + t, t); rect(c, 0, 0, t, m * k + t);
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (x === n - 1 || R[i]) rect(c, (x + 1) * k, y * k, t, k + t); if (y === m - 1 ? x < n - 1 : D[i]) rect(c, x * k, (y + 1) * k, k + t, t); }
    },
  },
  words: {
    label: 'Căutare cuvinte', icon: 'text-search', w: 368, h: 470, params: { words: { label: 'Cuvinte, câte unul pe rând', type: 'textarea' }, size: num('Mărimea grilei', 8, 18), seed },
    def: () => ({ words: 'PISICĂ\nCÂINE\nVULPE\nURS\nARICI\nBARZĂ', size: 11, seed: 1 }),
    draw(c, w, h, p) {
      const n = +p.size, { grid, placed } = wordSearch(p.words, n, p.seed), k = Math.min(w, h * .8) / n, ox = (w - k * n) / 2; box(c, ox, 0, k * n, k * n, 3);
      c.font = font(k * .66); grid.forEach((ch, i) => center(c, ch, ox + (i % n + .5) * k, ((i / n | 0) + .54) * k));
      const top = k * n + 8, rows = Math.max(1, Math.ceil(placed.length / 3)), rh = (h - top) / rows; c.font = font(Math.min(rh * .7, 24), 400); placed.forEach((x, i) => center(c, x, w / 3 * (i % 3 + .5), top + rh * ((i / 3 | 0) + .5), w / 3 - 6));
    },
  },
  bingo: {
    label: 'Bingo', icon: 'dices', w: 368, h: 440, params: { title: { label: 'Titlu', type: 'text' }, words: { label: 'Texte proprii (min. 24) sau gol pentru numere', type: 'textarea' }, seed },
    def: () => ({ title: 'BINGO', words: '', seed: 1 }),
    draw(c, w, h, p) {
      const r = rng(p.seed), own = lines(p.words), cols = Array.from({ length: 5 }, (_, i) => shuffle(Array.from({ length: 15 }, (_, j) => i * 15 + j + 1), r)), pick = own.length >= 24 ? shuffle(own, r) : null, top = h * .16, cw = (w - 3) / 5, ch = (h - top - 3) / 5; let q = 0;
      c.font = font(top * .8, 400, 'Anton'); center(c, p.title, w / 2, top * .47, w);
      for (let i = 0; i <= 5; i++) { rect(c, i * cw, top, 3, h - top); rect(c, 0, top + i * ch, w, 3); }
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const cx = cw * (x + .5) + 1, cy = top + ch * (y + .53); if (x === 2 && y === 2) { c.font = font(Math.min(cw, ch) * .7); center(c, '★', cx, cy); continue; } c.font = font(pick ? ch * .24 : ch * .5); center(c, pick ? pick[q++] : cols[x][y], cx, cy, cw - 8); }
    },
  },
  ruler: {
    label: 'Riglă', icon: 'ruler', w: 800, h: 96, wide: 1, params: { unit: { label: 'Unitate', type: 'select', options: { cm: 'Centimetri', in: 'Inci' } } }, def: () => ({ unit: 'cm' }),
    draw(c, w, h, p) { // 203,2 dpi = 8 puncte pe milimetru
      rect(c, 0, 0, w, 2); const u = p.unit === 'cm' ? 80 : 203.2, sub = p.unit === 'cm' ? 10 : 16; c.font = font(h * .28);
      for (let i = 0; i * u / sub <= w - 1; i++) { const x = i * u / sub, big = i % sub === 0, mid = i % (sub / 2) === 0; rect(c, Math.min(x, w - 2), 0, 2, h * (big ? .55 : mid ? .42 : .26)); if (big && i) center(c, i / sub, Math.min(x, w - 12), h * .78); }
    },
  },
  paper: {
    label: 'Hârtie de notițe', icon: 'grid-2x2', w: 368, h: 480, params: { kind: { label: 'Model', type: 'select', options: { lines: 'Dictando', grid: 'Matematică', dots: 'Puncte', music: 'Portativ', cornell: 'Cornell' } }, step: num('Pas (mm)', 3, 12, .5) }, def: () => ({ kind: 'grid', step: 5 }),
    draw(c, w, h, p) {
      const s = p.step * 8; if (p.kind === 'music') { for (let y = s; y + s <= h; y += s * 2.2) for (let i = 0; i < 5; i++) rect(c, 0, y + i * s / 4, w, 1); return; }
      if (p.kind === 'dots') { for (let y = s / 2; y < h; y += s) for (let x = s / 2; x < w; x += s) rect(c, x, y, 2, 2); return; }
      for (let y = p.kind === 'cornell' ? h * .12 : s; y < (p.kind === 'cornell' ? h * .8 : h); y += s) rect(c, 0, y, w, 1);
      if (p.kind === 'grid') for (let x = 0; x < w; x += s) rect(c, x, 0, 1, h);
      if (p.kind === 'cornell') { rect(c, w * .3, h * .12, 3, h * .68); rect(c, 0, h * .12, w, 3); rect(c, 0, h * .8, w, 3); }
    },
  },
  receipt: {
    label: 'Bon', icon: 'banknote', w: 368, h: 420, params: { title: { label: 'Antet', type: 'text' }, items: { label: 'Produs | preț, câte unul pe rând', type: 'textarea' }, cur: { label: 'Monedă', type: 'text' }, footer: { label: 'Subsol', type: 'text' } },
    def: () => ({ title: 'Cafeneaua de acasă', items: 'Cafea | 9,50\nPlăcintă cu mere | 14\nZâmbet | 0', cur: 'lei', footer: 'Mulțumim!' }),
    draw(c, w, h, p, v) {
      const it = lines(subst(p.items, v)).map(l => l.split('|').map(s => s.trim())), rh = h / (it.length + 6), M = '"JetBrains Mono"', f = (k, b = 400) => `${b} ${Math.min(rh * k, 44 * k)}px ${M}, monospace`, money = n => n.toFixed(2).replace('.', ','); let y = rh, tot = 0;
      const dash = yy => { for (let x = 0; x < w; x += 12) rect(c, x, yy, 7, 2); };
      c.font = f(.72, 700); center(c, subst(p.title, v), w / 2, y * .6, w); c.font = f(.5); center(c, subst('{data} {ora}', v), w / 2, y * 1.45, w); y = rh * 2; dash(y);
      c.font = f(.58); for (const [n, pr] of it) { const x = parseFloat((pr || '0').replace(/\./g, m => pr.includes(',') ? '' : m).replace(',', '.')) || 0; tot += x; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(n, 0, y + rh * .55, w * .68); c.textAlign = 'right'; c.fillText(money(x), w, y + rh * .55); y += rh; }
      dash(y + rh * .2); c.font = f(.85, 700); c.textAlign = 'left'; c.fillText('TOTAL', 0, y + rh); c.textAlign = 'right'; c.fillText(`${money(tot)} ${p.cur}`, w, y + rh, w * .62); y += rh * 1.8; dash(y); c.font = f(.58); center(c, subst(p.footer, v), w / 2, y + rh, w);
    },
  },
};
