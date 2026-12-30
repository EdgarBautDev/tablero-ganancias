const CACHE_NAME = 'ganancias-v22';
const ASSETS_TO_CACHE = [
    'index.html',
    'styles.css?v=22',
    'js/storage.js?v=22',
    'js/calculos.js?v=22',
    'js/views/inicio.js?v=22',
    'js/views/respaldo.js?v=22',
    'js/views/mantenimiento.js?v=22',
    'js/views/ajustes.js?v=22',
    'js/views/gasolina.js?v=22',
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
