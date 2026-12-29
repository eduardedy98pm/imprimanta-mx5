// Câmpuri automate în texte și coduri: {data}, {data+30}, {data+6l:LL.AAAA}, {ora}, {nr}, {Coloană CSV}
const p2 = n => String(n).padStart(2, '0');
const ZILE = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
export const LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
export const fmtDate = (d, f = 'ZZ.LL.AAAA') => f.replace(/AAAA|AA|LL|ZZ/g, k => ({ AAAA: d.getFullYear(), AA: p2(d.getFullYear() % 100), LL: p2(d.getMonth() + 1), ZZ: p2(d.getDate()) })[k]);
export function shift(d, n, u = 'z') {
  const r = new Date(d); if (u === 'z') r.setDate(r.getDate() + n); else if (u === 's') r.setDate(r.getDate() + 7 * n);
  else { const day = r.getDate(); r.setDate(1); r.setMonth(r.getMonth() + n * (u === 'a' ? 12 : 1)); r.setDate(Math.min(day, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); }
  return r;
}
export function makeVars(doc, i = 0, now = new Date()) {
  const s = doc.series || {}, rows = doc.data?.rows, row = rows?.length ? rows[i % rows.length] : null, num = (+s.start || 0) + i * (s.step === '' || s.step == null ? 1 : +s.step);
  return { i, now, nr: String(num).padStart(+s.pad || 0, '0'), row: row && Object.fromEntries(doc.data.cols.map((c, k) => [c.trim().toLowerCase(), row[k] ?? ''])) };
}
export const hasVars = t => typeof t === 'string' && /\{[^{}\n]+\}/.test(t);
export function subst(text, v) {
  return String(text ?? '').replace(/\{([^{}\n]+)\}/g, (all, k) => {
    const key = k.trim().toLowerCase();
    if (v.row && key in v.row) return v.row[key];
    if (key === 'nr') return v.nr;
    if (key === 'ora') return `${p2(v.now.getHours())}:${p2(v.now.getMinutes())}`;
    if (key === 'zi') return ZILE[v.now.getDay()];
    if (key === 'luna') return LUNI[v.now.getMonth()];
    if (key === 'an') return String(v.now.getFullYear());
    const m = k.trim().match(/^data\s*(?:([+-]\s*\d+)\s*([zsla])?)?(?::(.+))?$/i);
    if (m) return fmtDate(shift(v.now, +(m[1] || '0').replace(/\s/g, ''), (m[2] || 'z').toLowerCase()), m[3]);
    return all;
  });
}
export function parseCSV(text) {
  text = text.replace(/^\ufeff/, ''); const head = text.split(/\r?\n/)[0];
  const sep = [';', '\t', ',', '|'].map(s => [s, head.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [[]]; let f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && !f) q = true;
    else if (c === sep) { rows.at(-1).push(f); f = ''; }
    else if (c === '\n') { rows.at(-1).push(f); f = ''; rows.push([]); }
    else if (c !== '\r') f += c;
  }
  rows.at(-1).push(f);
  const clean = rows.filter(r => r.some(x => x.trim()));
  return { cols: clean[0] || [], rows: clean.slice(1) };
}
