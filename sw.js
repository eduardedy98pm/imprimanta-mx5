// Merge fără internet: întâi rețeaua, apoi copia salvată. Bibliotecile mari vin direct din copie.
const V = 'atelier-mx05-2', CORE = ['./', 'index.html', 'css/app.css', 'css/fonts.css', 'icon.svg', 'manifest.webmanifest', 'vendor/bwip-js-min.js', ...['main', 'state', 'stage', 'props', 'add', 'convert', 'doc', 'elements', 'generators', 'codes', 'vars', 'raster', 'protocol', 'ble', 'store', 'templates', 'ui', 'icons-data'].map(f => `js/${f}.js`)], LAZY = ['vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(async c => { await c.addAll(CORE); const css = await (await c.match('css/fonts.css')).text(); await Promise.allSettled([...LAZY, ...[...css.matchAll(/\.\.\/(vendor\/fonts\/[^)]+)/g)].map(m => m[1])].map(u => c.add(u))); }).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('atelier-mx05-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/primit')) { e.respondWith(receive(e.request)); return; } if (e.request.method !== 'GET') return;
  e.respondWith((async () => { const c = await caches.open(V), key = e.request.mode === 'navigate' ? './' : e.request; if (u.pathname.includes('/vendor/')) { const hit = await c.match(key); if (hit) return hit; } try { const r = await fetch(e.request); if (r.ok) c.put(key, r.clone()); return r; } catch (err) { return await c.match(key, { ignoreSearch: true }) || Promise.reject(err); } })());
});
async function receive(req) { // fișiere primite prin meniul „Distribuie”
  const f = await req.formData(), items = f.getAll('files').filter(x => x.size).map(file => ({ id: crypto.randomUUID(), file })), t = [f.get('text'), f.get('url')].filter(Boolean).join('\n'); if (!items.length && t) items.push({ id: crypto.randomUUID(), text: t });
  const db = await new Promise((ok, no) => { const r = indexedDB.open('atelier-mx05', 1); r.onupgradeneeded = () => ['docs', 'templates', 'fonts', 'inbox'].forEach(s => r.result.createObjectStore(s, { keyPath: 'id' })); r.onsuccess = () => ok(r.result); r.onerror = no; });
  await new Promise((ok, no) => { const x = db.transaction('inbox', 'readwrite'); items.forEach(i => x.objectStore('inbox').put(i)); x.oncomplete = ok; x.onerror = no; }); return Response.redirect('./?primit=1', 303);
}
