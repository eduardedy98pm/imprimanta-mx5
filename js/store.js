// Stocare locală: IndexedDB pentru proiecte, șabloane și fonturi; localStorage pentru setări.
let dbp;
const db = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('atelier-mx05', 1); r.onupgradeneeded = () => ['docs', 'templates', 'fonts', 'inbox'].forEach(s => r.result.createObjectStore(s, { keyPath: 'id' })); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (s, mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const put = (s, v) => run(s, 'readwrite', o => o.put(v));
export const get = (s, id) => run(s, 'readonly', o => o.get(id));
export const all = s => run(s, 'readonly', o => o.getAll());
export const del = (s, id) => run(s, 'readwrite', o => o.delete(id));
export const pref = { get(k, d) { try { return JSON.parse(localStorage.getItem('mx05.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('mx05.' + k, JSON.stringify(v)); } catch {} } };
