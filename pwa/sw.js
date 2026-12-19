// Service worker de la app web (PWA) de MasterHotel — https://<dominio>/app/
// Red primero: cada apertura trae la versión publicada en el servidor (se actualiza sola); si no hay conexión
// usa lo guardado, para que la app al menos abra y diga que no hay servidor.
// NUNCA toca /api ni /socket.io ni /uploads: datos, cobros y sesiones van siempre directo al servidor.
const CACHE = 'mh-app-v1';
const BASE = new URL('./', self.location).pathname; // "/app/"

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mh-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return; // solo los archivos de la app
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok && res.type === 'basic') { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match(BASE) : Response.error())))
  );
});
