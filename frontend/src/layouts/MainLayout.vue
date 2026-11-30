<script setup lang="ts">
/* ================================================================
   Задача 7.3: Главный Layout
   Шапка (AppHeader), Боковое меню (AppSidebar), Переключатель роли
   ================================================================ */

import { ref } from 'vue';
import AppHeader from '@/components/layout/AppHeader.vue';
import AppSidebar from '@/components/layout/AppSidebar.vue';
import RoleSwitchModal from '@/components/modals/RoleSwitchModal.vue';
import PwaInstallBanner from '@/components/common/PwaInstallBanner.vue';

const isSidebarOpen = ref(false);
const isRoleSwitchModalOpen = ref(false);

function toggleSidebar() {
  isSidebarOpen.value = !isSidebarOpen.value;
}

function closeSidebar() {
  isSidebarOpen.value = false;
}

function openRoleSwitchModal() {
  isRoleSwitchModalOpen.value = true;
}

function closeRoleSwitchModal() {
  isRoleSwitchModalOpen.value = false;
}
</script>

<template>
  <div class="main-layout">
    <!-- PWA баннеры (установка, обновление, офлайн) -->
    <PwaInstallBanner />

    <!-- Шапка -->
    <AppHeader
      @toggle-sidebar="toggleSidebar"
      @switch-role="openRoleSwitchModal"
    />

    <!-- Боковое меню -->
    <AppSidebar
      :is-open="isSidebarOpen"
      @close="closeSidebar"
    />

    <!-- Область контента -->
    <main class="main-content" :class="{ 'main-content--sidebar-open': isSidebarOpen }">
      <RouterView v-slot="{ Component }">
        <Transition name="page-transition" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>

    <!-- Оверлей на мобильных при открытом сайдбаре -->
    <Transition name="fade">
      <div
        v-if="isSidebarOpen"
        class="sidebar-overlay"
        @click="closeSidebar"
      ></div>
    </Transition>

    <!-- Модальное окно переключения роли -->
    <RoleSwitchModal
      :is-open="isRoleSwitchModalOpen"
      @close="closeRoleSwitchModal"
    />
  </div>
</template>

<style scoped>
.main-layout {
  min-height: 100vh;
  background: var(--color-background);
}

/* Область контента */
.main-content {
  margin-top: calc(var(--header-height) + env(safe-area-inset-top, 0px));
  min-height: calc(100vh - var(--header-height) - env(safe-area-inset-top, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  transition: margin-left var(--transition-normal);
}

/* Desktop: при открытом сайдбаре отступаем слева */
@media (min-width: 1024px) {
  .main-content--sidebar-open {
    margin-left: var(--sidebar-width);
  }
}

/* Оверлей сайдбара (мобильные) */
.sidebar-overlay {
  display: none;
}

@media (max-width: 1023px) {
  .sidebar-overlay {
    display: block;
    position: fixed;
    inset: 0;
    top: calc(var(--header-height) + env(safe-area-inset-top, 0px));
    background: rgba(0, 0, 0, 0.4);
    backdrop-filter: blur(2px);
    z-index: 29;
  }
}

/* Анимация переключения страниц */
.page-transition-enter-active {
  animation: fadeInUp 300ms ease-out;
}

.page-transition-leave-active {
  animation: fadeOut 150ms ease-in;
}

@keyframes fadeOut {
  from { opacity: 1; }
  to { opacity: 0; }
}

/* Fade */
.fade-enter-active { transition: opacity 200ms ease-out; }
.fade-leave-active { transition: opacity 150ms ease-in; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
