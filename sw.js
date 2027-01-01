// JSON Kasa Service Worker - Çevrimdışı Çalışma ve Paylaşım Hedefi (Web Share Target)
const CACHE_NAME = 'json-kasa-cache-v2';
const SHARED_CACHE = 'json-kasa-shared-v1';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './icon-192.png',
    './icon-512.png'
];

// Kurulum: Temel dosyaları önbelleğe al
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// Etkinleştirme: Eski önbellekleri temizle
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((name) => {
                    if (name !== CACHE_NAME && name !== SHARED_CACHE) {
                        return caches.delete(name);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// İstek Yakalama: Paylaşım menüsünden gelen POST dosyasını yakala
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // Web Share Target (Paylaş -> JSON Kasa)
    if (event.request.method === 'POST' && url.searchParams.get('share-target') === 'true') {
        event.respondWith((async () => {
            try {
                const formData = await event.request.formData();
                const file = formData.get('shared_file');
                if (file) {
                    const cache = await caches.open(SHARED_CACHE);
                    const text = await file.text();
                    await cache.put(
                        './shared-json-data',
                        new Response(text, {
                            headers: {
                                'Content-Type': 'application/json',
                                'X-File-Name': encodeURIComponent(file.name || 'paylasilan.json')
                            }
                        })
                    );
                }
            } catch (err) {
                console.error('Paylaşım dosyası alınamadı:', err);
            }
            return Response.redirect('./index.html?shared=1', 303);
        })());
        return;
    }

    // Standart Önbellek Stratejisi
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }
            return fetch(event.request).catch(() => {
                if (event.request.mode === 'navigate') {
                    return caches.match('./index.html');
                }
            });
        })
    );
});