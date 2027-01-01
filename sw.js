// Dopo la prima apertura la tombola funziona anche senza rete.
// Cambia VERSIONE se sostituisci voci, caratteri o icone.
const VERSIONE = 'tombola-14';
const PAGINA = ['./', 'stile.css', 'app.js', 'gioco.js', 'sfondi.js', 'suoni.js', 'manifest.webmanifest',
  'dom.js', 'telefoni.js', 'rete.js', 'rete-config.js', 'librerie/supabase.js', 'librerie/qrcode.mjs'];
const FISSI = [
  'fonts/abril.woff2', 'fonts/figtree.woff2', 'icone/icona-180.png', 'icone/icona-192.png', 'icone/icona-512.png', 'icone/apuliatech.png',
  ...Array.from({ length: 91 }, (_, n) => `audio/${n}.mp3`),
  ...['ambo', 'terno', 'quaterna', 'quintina', 'tombola', 'tombolino', 'inizio', 'fine'].map((n) => `audio/${n}.mp3`),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE)
    .then((c) => c.addAll([...PAGINA, ...FISSI].map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((k) => Promise.all(k.filter((x) => x.startsWith('tombola-') && x !== VERSIONE).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fisso = /\/(audio|fonts|icone)\//.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(VERSIONE);
    // Solo il cartellone sta sotto './': la pagina del telefono non deve prenderne il posto.
    const radice = new URL('./', location.href).pathname;
    const cartellone = e.request.mode === 'navigate' && (u.pathname === radice || u.pathname === radice + 'index.html');
    const chiave = cartellone ? './' : e.request;
    const salvato = await c.match(chiave, { ignoreSearch: true });
    if (fisso && salvato) return salvato;
    // Pagina e codice: prima la rete, così gli aggiornamenti arrivano da soli.
    try {
      const r = await fetch(e.request, salvato ? { signal: AbortSignal.timeout(4000) } : undefined);
      if (r.ok) c.put(chiave, r.clone());
      return r;
    } catch (err) {
      if (salvato) return salvato;
      throw err;
    }
  })());
});
