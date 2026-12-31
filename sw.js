// Service worker: guarda o app no aparelho para abrir rápido e funcionar offline.
const CACHE = 'anatomia-3d-v35';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'anatomy.js', 'muscle-look.js', 'landmarks.js', 'organ-look.js', 'pecas.js', 'quiz.js', 'quiz-termos.js', 'estudo.js', 'estudo-db.js', 'estudo-ia.js', 'estudo-arquivos.js', 'estudo-mais.js', 'estudo-sync.js', 'estudo-caderno.js', 'estudo-aulas.js', 'estudo-tutor.js', 'fichas.js', 'dermatomos.js', 'refino.js', 'bone-look.js', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro; se cair, usa o cache. 'no-cache' faz o navegador sempre perguntar ao servidor
// se há versão nova (o GitHub Pages manda guardar 10 min, e aí as atualizações não apareciam).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
