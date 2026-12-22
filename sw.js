const CACHE_NAME = 'ganancias-v19';
const ASSETS_TO_CACHE = [
    'index.html',
    'styles.css?v=19',
    'script.js?v=19',
    'respaldo.js?v=19', 'mantenimiento.js?v=19', 'ajustes.js?v=19',
    'icon-192.png',
    'icon-512.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(ASSETS_TO_CACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    // Red primero: las versiones nuevas llegan sin borrar datos.
    // La cache solo se usa si no hay conexion.
    event.respondWith(
        fetch(event.request)
            .then(response => {
                if (event.request.method === 'GET' && response.ok) {
                    const copia = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, copia));
                }
                return response;
            })
            .catch(() => caches.match(event.request))
    );
});
