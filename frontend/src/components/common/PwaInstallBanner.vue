<script setup lang="ts">
/* ================================================================
   Задача 11.2: PWA Install & Update Banner
   - Обработка события beforeinstallprompt (Desktop и Android)
   - Поддержка iOS Safari (инструкция "На экран «Домой»")
   - Уведомление о новой версии приложения с кнопкой обновления
   - Индикатор автономного режима (offline badge)
   ================================================================ */

import { ref, onMounted, onUnmounted, computed } from 'vue';
import { isUpdateAvailable, updateServiceWorker, isOffline } from '@/pwa/registerServiceWorker';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);
const canInstall = ref(false);
const isStandalone = ref(false);
const isIos = ref(false);
const showIosGuide = ref(false);
const isDismissed = ref(false);
const installSuccess = ref(false);

const shouldShowBanner = computed(() => {
  if (isStandalone.value) return false;
  if (isDismissed.value) return false;
  return canInstall.value || isIos.value;
});

function checkStandalone() {
  const isMatchMediaStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isNavigatorStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  isStandalone.value = isMatchMediaStandalone || isNavigatorStandalone;
}

function checkIos() {
  const ua = window.navigator.userAgent;
  const isAppleDevice = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
  isIos.value = isAppleDevice && !isStandalone.value;
}

function handleBeforeInstallPrompt(e: Event) {
  e.preventDefault();
  deferredPrompt.value = e as BeforeInstallPromptEvent;
  canInstall.value = true;
}

function handleAppInstalled() {
  canInstall.value = false;
  deferredPrompt.value = null;
  installSuccess.value = true;
  setTimeout(() => {
    installSuccess.value = false;
  }, 4000);
}

async function installApp() {
  if (deferredPrompt.value) {
    try {
      await deferredPrompt.value.prompt();
      const choice = await deferredPrompt.value.userChoice;
      if (choice.outcome === 'accepted') {
        canInstall.value = false;
      }
      deferredPrompt.value = null;
    } catch (err) {
      console.error('[PWA] Ошибка при установке:', err);
    }
  } else if (isIos.value) {
    showIosGuide.value = true;
  }
}

function dismissBanner() {
  isDismissed.value = true;
  localStorage.setItem('pwa-install-dismissed', Date.now().toString());
}

function handleRefreshApp() {
  updateServiceWorker();
}

onMounted(() => {
  checkStandalone();
  checkIos();

  // Проверяем, скрывал ли пользователь баннер недавно (в течение 3 дней)
  const dismissedTime = localStorage.getItem('pwa-install-dismissed');
  if (dismissedTime) {
    const elapsed = Date.now() - parseInt(dismissedTime, 10);
    if (elapsed < 3 * 24 * 60 * 60 * 1000) {
      isDismissed.value = true;
    }
  }

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
});

onUnmounted(() => {
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.removeEventListener('appinstalled', handleAppInstalled);
});
</script>

<template>
  <div class="pwa-container">
    <!-- Уведомление об оффлайн режиме -->
    <Transition name="fade">
      <div v-if="isOffline" class="offline-banner" role="status" aria-live="polite">
        <div class="offline-content">
          <svg class="offline-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="1" y1="1" x2="23" y2="23"/>
            <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
            <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
            <path d="M10.71 5.05A16 16 0 0 1 22.58 9"/>
            <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
            <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
            <line x1="12" y1="20" x2="12.01" y2="20"/>
          </svg>
          <span class="offline-text">Автономный режим. Доступны сохранённые курсы и материалы.</span>
        </div>
      </div>
    </Transition>

    <!-- Уведомление о наличии новой версии -->
    <Transition name="slide-down">
      <div v-if="isUpdateAvailable" class="update-banner" role="alert">
        <div class="update-content">
          <div class="update-text-group">
            <svg class="update-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
            </svg>
            <div>
              <strong class="update-title">Доступна новая версия приложения</strong>
              <p class="update-desc">Обновите страницу, чтобы применить свежие улучшения платформы.</p>
            </div>
          </div>
          <button id="pwa-update-btn" class="update-btn" @click="handleRefreshApp">
            Обновить сейчас
          </button>
        </div>
      </div>
    </Transition>

    <!-- Уведомление об успешной установке -->
    <Transition name="fade">
      <div v-if="installSuccess" class="success-banner" role="status">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
          <polyline points="22 4 12 14.01 9 11.01"/>
        </svg>
        <span>Приложение «Класс» успешно установлено на ваше устройство!</span>
      </div>
    </Transition>

    <!-- Баннер предложения установки PWA (Desktop & Mobile) -->
    <Transition name="slide-up">
      <aside
        v-if="shouldShowBanner"
        class="install-banner"
        aria-label="Предложение установки приложения"
      >
        <div class="install-card">
          <div class="install-left">
            <img src="/pwa-192x192.svg" alt="Логотип Класс" class="install-app-icon" width="44" height="44" />
            <div class="install-info">
              <h3 class="install-title">Установить «Класс»</h3>
              <p class="install-subtitle">Быстрый доступ с рабочего стола и работа оффлайн</p>
            </div>
          </div>

          <div class="install-actions">
            <button
              id="pwa-install-btn"
              class="btn-install"
              @click="installApp"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              <span>Установить</span>
            </button>
            <button
              id="pwa-dismiss-btn"
              class="btn-dismiss"
              @click="dismissBanner"
              title="Закрыть"
              aria-label="Закрыть предложение установки"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
      </aside>
    </Transition>

    <!-- Модальная инструкция по установке для iOS Safari -->
    <Transition name="fade">
      <div v-if="showIosGuide" class="ios-modal-overlay" @click.self="showIosGuide = false">
        <div class="ios-modal-card">
          <div class="ios-header">
            <img src="/pwa-192x192.svg" alt="Класс" class="ios-logo" width="48" height="48" />
            <div>
              <h3 class="ios-title">Установка на iPhone / iPad</h3>
              <p class="ios-subtitle">Добавьте «Класс» на домашний экран для удобного обучения</p>
            </div>
          </div>

          <ol class="ios-steps">
            <li class="ios-step-item">
              <span class="step-num">1</span>
              <span>Нажмите кнопку <strong>«Поделиться»</strong> (иконка со стрелочкой вверх <svg class="inline-icon" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>) в нижней панели браузера Safari.</span>
            </li>
            <li class="ios-step-item">
              <span class="step-num">2</span>
              <span>Прокрутите список действий вниз и выберите <strong>«На экран „Домой“»</strong> (<svg class="inline-icon" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>).</span>
            </li>
            <li class="ios-step-item">
              <span class="step-num">3</span>
              <span>В правом верхнем углу нажмите <strong>«Добавить»</strong>. Приложение появится среди ваших программ!</span>
            </li>
          </ol>

          <button class="ios-close-btn" @click="showIosGuide = false">
            Понятно
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.pwa-container {
  position: relative;
  z-index: 99;
}

/* Offline Banner */
.offline-banner {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #ffffff;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(217, 119, 6, 0.3);
}

.offline-content {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 1200px;
}

.offline-icon {
  flex-shrink: 0;
}

/* Update Banner */
.update-banner {
  background: linear-gradient(135deg, #1d72f2, #3b8eff);
  color: #ffffff;
  padding: 12px 20px;
  box-shadow: 0 4px 14px rgba(29, 114, 242, 0.3);
}

.update-content {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.update-text-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.update-icon {
  animation: spin 3s linear infinite;
  flex-shrink: 0;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.update-title {
  font-size: 14px;
  font-weight: 700;
  display: block;
}

.update-desc {
  font-size: 12px;
  opacity: 0.9;
  margin-top: 2px;
}

.update-btn {
  background: #ffffff;
  color: #1d72f2;
  border: none;
  border-radius: var(--radius-full);
  padding: 8px 18px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  transition: all var(--transition-fast);
  min-height: 44px;
}

.update-btn:hover {
  background: #f1f5f9;
  transform: translateY(-1px);
}

/* Success Banner */
.success-banner {
  position: fixed;
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  right: 20px;
  background: #10b981;
  color: #ffffff;
  padding: 12px 18px;
  border-radius: var(--radius-lg);
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
  z-index: 100;
}

/* Floating Install Banner */
.install-banner {
  position: fixed;
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  left: 20px;
  right: 20px;
  max-width: 440px;
  margin-left: auto;
  z-index: 95;
}

.install-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(12px);
}

.install-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.install-app-icon {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-md);
  box-shadow: 0 2px 8px rgba(29, 114, 242, 0.25);
  flex-shrink: 0;
}

.install-info {
  min-width: 0;
}

.install-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.install-subtitle {
  font-size: 11px;
  color: var(--color-text-secondary);
  line-height: 1.3;
}

.install-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.btn-install {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-full);
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
  min-width: 44px;
  box-shadow: 0 2px 8px rgba(29, 114, 242, 0.3);
  transition: all var(--transition-fast);
}

.btn-install:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

.btn-dismiss {
  width: 44px;
  height: 44px;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-dismiss:hover {
  background: var(--color-background);
  color: var(--color-text-primary);
}

/* iOS Guide Modal */
.ios-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 100;
  padding: 16px;
  padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px));
}

@media (min-width: 640px) {
  .ios-modal-overlay {
    align-items: center;
  }
}

.ios-modal-card {
  background: var(--color-surface);
  border-radius: var(--radius-2xl);
  padding: 24px;
  width: 100%;
  max-width: 420px;
  border: 1px solid var(--color-border);
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.25);
  animation: slideUp 250ms ease-out;
}

.ios-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 20px;
}

.ios-logo {
  border-radius: var(--radius-md);
  box-shadow: 0 4px 12px rgba(29, 114, 242, 0.2);
}

.ios-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.ios-subtitle {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin-top: 2px;
}

.ios-steps {
  list-style: none;
  padding: 0;
  margin: 0 0 20px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ios-step-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 13px;
  color: var(--color-text-primary);
  line-height: 1.5;
}

.step-num {
  width: 24px;
  height: 24px;
  border-radius: var(--radius-full);
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 700;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.inline-icon {
  display: inline-block;
  vertical-align: middle;
  color: var(--color-primary);
}

.ios-close-btn {
  width: 100%;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-lg);
  padding: 12px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
  transition: background var(--transition-fast);
}

.ios-close-btn:hover {
  background: var(--color-primary-hover);
}

/* Animations */
.slide-down-enter-active,
.slide-down-leave-active,
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 300ms cubic-bezier(0.4, 0, 0.2, 1);
}

.slide-down-enter-from,
.slide-down-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

@keyframes slideUp {
  from {
    transform: translateY(20px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 200ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 480px) {
  .install-banner {
    left: 12px;
    right: 12px;
    bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  }

  .install-card {
    padding: 10px 12px;
  }
}
</style>
