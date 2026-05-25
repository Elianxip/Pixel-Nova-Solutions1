const CACHE_NAME = 'pixel-nova-tools-cache-v2';

const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/auth.html',
  '/dashboard.html',
  '/css/styles.css',
  '/css/components.css',
  '/css/landing.css',
  '/css/auth.css',
  '/css/dashboard.css',
  '/js/config.js',
  '/js/toasts.js',
  '/js/tools.js',
  '/js/dashboard.js',
  'https://unpkg.com/lucide@latest'
];

// Evento Install: Cachear recursos estáticos obligatorios
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Instalando y cacheando recursos estáticos...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

// Evento Activate: Limpiar caches antiguas para evitar conflictos
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activando y limpiando caches obsoletas...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('[Service Worker] Borrando cache antigua:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Interceptar peticiones (Fetch)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Estrategia para llamadas a la API (/api/) -> Network-First (Intenta Red, fallback a offline JSON)
  if (url.pathname.includes('/api/')) {
    event.respondWith(
      fetch(event.request)
        .catch(async () => {
          console.warn('[Service Worker] Servidor API inaccesible. Devolviendo fallback offline.');
          
          // Fallbacks especiales según endpoint de la API
          if (url.pathname.includes('/auth/me')) {
            return new Response(JSON.stringify({
              success: true,
              offline: true,
              user: {
                name: "Usuario Offline",
                email: "offline@pixelnova.local",
                role: "free",
                createdAt: new Date().toISOString(),
                dailyUsage: 0,
                usageLimit: 5
              }
            }), {
              headers: { 'Content-Type': 'application/json' }
            });
          }

          if (url.pathname.includes('/user/history')) {
            return new Response(JSON.stringify({
              success: true,
              offline: true,
              history: []
            }), {
              headers: { 'Content-Type': 'application/json' }
            });
          }

          // Respuesta genérica indicando estado offline
          return new Response(JSON.stringify({
            success: false,
            offline: true,
            message: 'No tienes conexión a internet. La acción se ha guardado en la cola local para sincronizarse luego.'
          }), {
            headers: { 'Content-Type': 'application/json' }
          });
        })
    );
  } else {
    // 2. Estrategia para recursos estáticos (HTML, CSS, JS, CDN) -> Cache-First con actualización en segundo plano
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          // Devolver el recurso cacheado e intentar refrescarlo en background
          fetch(event.request).then((networkResponse) => {
            if (networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
            }
          }).catch(() => {}); // Ignorar fallos de red silenciosamente en background

          return cachedResponse;
        }

        // Si no está cacheado, ir a buscar a red
        return fetch(event.request);
      })
    );
  }
});
