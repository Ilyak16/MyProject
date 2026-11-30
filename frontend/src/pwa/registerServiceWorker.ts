/* ================================================================
   Задача 11.2: Регистрация Service Worker и управление обновлениями PWA
   ================================================================ */

import { ref } from 'vue';

export const isUpdateAvailable = ref(false);
export const isOffline = ref(!navigator.onLine);
let registration: ServiceWorkerRegistration | null = null;

// Слушаем изменения онлайн/оффлайн статуса
window.addEventListener('online', () => {
  isOffline.value = false;
});

window.addEventListener('offline', () => {
  isOffline.value = true;
});

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    console.info('[PWA] Service Worker не поддерживается данным браузером');
    return;
  }

  window.addEventListener('load', async () => {
    try {
      registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      console.info('[PWA] Service Worker зарегистрирован со скоупом:', registration.scope);

      // Проверка на наличие ожидающего обновления
      if (registration.waiting) {
        isUpdateAvailable.value = true;
      }

      // Отслеживание появления нового Service Worker
      registration.addEventListener('updatefound', () => {
        const installingWorker = registration?.installing;
        if (!installingWorker) return;

        installingWorker.addEventListener('statechange', () => {
          if (installingWorker.state === 'installed') {
            if (navigator.serviceWorker.controller) {
              // Новый контент доступен; старый контент очистится после закрытия/перезагрузки
              console.info('[PWA] Доступно обновление приложения');
              isUpdateAvailable.value = true;
            } else {
              // Контент закэширован для автономного использования
              console.info('[PWA] Контент кэширован для автономной работы');
            }
          }
        });
      });

      // Автоматическая перезагрузка при смене контроллера (после skipWaiting)
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    } catch (error) {
      console.warn('[PWA] Ошибка при регистрации Service Worker:', error);
    }
  });
}

/**
 * Принудительное обновление приложения на новую версию
 */
export function updateServiceWorker() {
  if (registration && registration.waiting) {
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  } else {
    window.location.reload();
  }
}
