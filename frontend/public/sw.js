/* ================================================================
   Задача 11.2: Service Worker платформы «Класс»
   Кэширование: Pre-cache, NetworkFirst (API), StaleWhileRevalidate (Assets)
   Поддержка автономной работы (Offline mode)
   ================================================================ */

const CACHE_VERSION = 'klass-pwa-v1';
const STATIC_CACHE_NAME = `static-${CACHE_VERSION}`;
const API_CACHE_NAME = `api-${CACHE_VERSION}`;
const RUNTIME_CACHE_NAME = `runtime-${CACHE_VERSION}`;

// Статические ресурсы для предварительного кэширования (App Shell)
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/icons.svg',
  '/manifest.webmanifest',
  '/pwa-192x192.svg',
  '/pwa-512x512.svg',
  '/pwa-maskable-512x512.svg',
];

// Установка SW: предварительное кэширование App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    }).then(() => {
      return self.skipWaiting();
    })
  );
});

// Активация SW: очистка устаревших кэшей и захват клиентов
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            return (
              name.startsWith('static-') && name !== STATIC_CACHE_NAME ||
              name.startsWith('api-') && name !== API_CACHE_NAME ||
              name.startsWith('runtime-') && name !== RUNTIME_CACHE_NAME
            );
          })
          .map((name) => caches.delete(name))
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// Обработка сообщений от клиентов (например, skipWaiting при обновлении)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Перехват запросов (Fetch)
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Только GET-запросы кэшируются
  if (request.method !== 'GET') {
    return;
  }

  // 1. Запросы к API (/api/...) -> Стратегия NetworkFirst с кэш-бэкапом для оффлайна
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          // Если ответ успешный, сохраняем свежую копию в API кэш
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(API_CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          // Если сеть недоступна (offline) — отдаем из кэша
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          // Если в кэше нет — отдаем информативный JSON оффлайн-статуса
          return new Response(
            JSON.stringify({
              offline: true,
              message: 'Сервис находится в автономном режиме. Данные недоступны офлайн.',
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            }
          );
        })
    );
    return;
  }

  // 2. Навигационные запросы (HTML страницы SPA) -> NetworkFirst с fallback на /index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedIndex = await caches.match('/index.html');
        if (cachedIndex) return cachedIndex;
        return caches.match('/');
      })
    );
    return;
  }

  // 3. Статические ассеты (скрипты, стили, изображения, шрифты) -> StaleWhileRevalidate
  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.woff2') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com');

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(RUNTIME_CACHE_NAME).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // 4. По умолчанию: обычный fetch с fallback на кэш
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
