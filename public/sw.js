/* Lista cerrada: ni páginas del sitio/gestión, APIs, PDF, firmas ni medios remotos. */
const CACHE = 'fge-publico-estatico-v2';
const ESTATICOS = new Map([
  ['/offline.html', 'text/html'],
  ['/manifest.json', 'application/json'],
  ['/favicon.svg', 'image/svg+xml'],
  ['/icons/fge-192.png', 'image/png'],
  ['/icons/fge-512.png', 'image/png'],
  ['/icons/fge-maskable-512.png', 'image/png'],
  ['/icons/logo-fge.png', 'image/png'],
]);

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all([...ESTATICOS].map(async ([ruta, tipo]) => {
      const url = new URL(ruta, self.location.origin).href;
      const respuesta = await fetch(url, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
      const contenido = respuesta.headers.get('content-type') ?? '';
      if (!respuesta.ok || respuesta.url !== url || !contenido.startsWith(tipo)) throw new Error('Recurso estático no disponible');
      await cache.put(url, respuesta);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const claves = await caches.keys();
    await Promise.all(claves.filter((clave) => clave.startsWith('fge-publico-estatico-') && clave !== CACHE).map((clave) => caches.delete(clave)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  const url = new URL(peticion.url);
  const permitido = peticion.method === 'GET' && url.origin === self.location.origin && !url.search && ESTATICOS.has(url.pathname);
  evento.respondWith((async () => {
    if (permitido) {
      const cache = await caches.open(CACHE);
      const respuesta = await cache.match(url.href);
      if (respuesta) return respuesta;
    }
    try {
      // no-store también evita reutilizar la caché HTTP para publicaciones y firmas.
      return await fetch(new Request(peticion, { cache: 'no-store' }));
    } catch {
      if (peticion.mode === 'navigate') {
        const cache = await caches.open(CACHE);
        const offline = await cache.match(new URL('/offline.html', self.location.origin).href);
        if (offline) return offline;
      }
      return Response.error();
    }
  })());
});
