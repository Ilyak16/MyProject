<script setup lang="ts">
/* ================================================================
   Задача 7.3: Верхняя панель (AppHeader)
   Логотип, Hamburger-меню, Поиск, Переключатель темы, Профиль
   ================================================================ */

import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import IconLogo from '@/components/icons/IconLogo.vue';

const emit = defineEmits<{
  (e: 'toggle-sidebar'): void;
  (e: 'switch-role'): void;
}>();

const router = useRouter();
const authStore = useAuthStore();
const themeStore = useThemeStore();

const isProfileMenuOpen = ref(false);

const roleLabel = computed(() => {
  switch (authStore.currentRole) {
    case 'teacher': return 'Преподаватель';
    case 'student': return 'Учащийся';
    default: return 'Гость';
  }
});

const roleBadgeClass = computed(() => {
  switch (authStore.currentRole) {
    case 'teacher': return 'role-badge--teacher';
    case 'student': return 'role-badge--student';
    default: return 'role-badge--guest';
  }
});

function toggleProfileMenu() {
  isProfileMenuOpen.value = !isProfileMenuOpen.value;
}

function closeProfileMenu() {
  isProfileMenuOpen.value = false;
}

function handleSwitchRole() {
  closeProfileMenu();
  emit('switch-role');
}

function handleLogout() {
  closeProfileMenu();
  authStore.logout();
  router.push({ name: 'Login' });
}
</script>

<template>
  <header class="app-header">
    <!-- Левая часть: Гамбургер + Лого -->
    <div class="header-left">
      <button
        id="header-menu-toggle"
        class="header-btn hamburger-btn"
        @click="emit('toggle-sidebar')"
        title="Меню"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </button>

      <RouterLink to="/" class="header-logo" title="Главная страница">
        <IconLogo :size="28" />
        <span class="header-logo-text">КЛАСС</span>
      </RouterLink>
    </div>

    <!-- Правая часть: Тема + Профиль -->
    <div class="header-right">
      <!-- Переключатель темы -->
      <button
        id="header-theme-toggle"
        class="header-btn"
        @click="themeStore.toggleTheme()"
        :title="themeStore.theme === 'light' ? 'Тёмная тема' : 'Светлая тема'"
      >
        <svg v-if="themeStore.theme === 'light'" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="5"/>
          <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
      </button>

      <!-- Профиль -->
      <div class="profile-wrapper" @mouseleave="closeProfileMenu">
        <button
          id="header-profile-btn"
          class="profile-btn"
          @click="toggleProfileMenu"
        >
          <div class="profile-avatar">
            <span>{{ authStore.userInitials }}</span>
          </div>
          <div class="profile-info">
            <span class="profile-name">{{ authStore.userName }}</span>
            <span :class="['role-badge', roleBadgeClass]">{{ roleLabel }}</span>
          </div>
          <svg class="profile-chevron" :class="{ 'profile-chevron--open': isProfileMenuOpen }" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>

        <!-- Выпадающее меню профиля -->
        <Transition name="dropdown">
          <div v-if="isProfileMenuOpen" class="profile-dropdown">
            <div class="dropdown-header">
              <div class="dropdown-avatar">
                <span>{{ authStore.userInitials }}</span>
              </div>
              <div class="dropdown-user-info">
                <span class="dropdown-name">{{ authStore.userName }}</span>
                <span class="dropdown-email">{{ authStore.userEmail }}</span>
              </div>
            </div>

            <div class="dropdown-divider"></div>

            <button id="dropdown-switch-role" class="dropdown-item" @click="handleSwitchRole">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/>
                <polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>
              </svg>
              <span>Сменить роль</span>
              <span :class="['role-badge', 'role-badge--sm', roleBadgeClass]">{{ roleLabel }}</span>
            </button>

            <div class="dropdown-divider"></div>

            <button id="dropdown-logout" class="dropdown-item dropdown-item--danger" @click="handleLogout">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              <span>Выйти</span>
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: calc(var(--header-height) + env(safe-area-inset-top, 0px));
  padding-top: env(safe-area-inset-top, 0px);
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 40;
  transition: background-color var(--transition-normal), border-color var(--transition-normal);
}

/* Левая часть */
.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-btn {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.header-btn:hover {
  background: var(--color-background);
  color: var(--color-text-primary);
}

/* Логотип */
.header-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  margin-left: 4px;
}

.header-logo-text {
  font-size: 18px;
  font-weight: 800;
  color: var(--color-text-primary);
  letter-spacing: 0.5px;
}

/* Правая часть */
.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Профиль */
.profile-wrapper {
  position: relative;
}

.profile-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  background: var(--color-surface);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.profile-btn:hover {
  border-color: var(--color-border-hover);
  box-shadow: var(--shadow-card);
}

.profile-avatar {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--color-primary), #6366f1);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.profile-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.profile-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-badge {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 8px;
  border-radius: var(--radius-full);
  letter-spacing: 0.2px;
}

.role-badge--sm {
  font-size: 10px;
  padding: 1px 6px;
  margin-left: auto;
}

.role-badge--teacher {
  background: var(--color-coral-light);
  color: var(--color-coral);
}

.role-badge--student {
  background: var(--color-teal-light);
  color: var(--color-teal);
}

.role-badge--guest {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.profile-chevron {
  color: var(--color-text-muted);
  transition: transform var(--transition-fast);
}

.profile-chevron--open {
  transform: rotate(180deg);
}

/* Dropdown */
.profile-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 260px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-dropdown);
  z-index: 50;
  overflow: hidden;
}

.dropdown-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}

.dropdown-avatar {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--color-primary), #6366f1);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  flex-shrink: 0;
}

.dropdown-user-info {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dropdown-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dropdown-email {
  font-size: 12px;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dropdown-divider {
  height: 1px;
  background: var(--color-border);
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 16px;
  border: none;
  background: transparent;
  color: var(--color-text-primary);
  font-size: 14px;
  font-family: inherit;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.dropdown-item:hover {
  background: var(--color-background);
}

.dropdown-item--danger {
  color: var(--color-coral);
}

.dropdown-item--danger:hover {
  background: var(--color-coral-light);
}

/* Dropdown transition */
.dropdown-enter-active { transition: all 200ms ease-out; }
.dropdown-leave-active { transition: all 150ms ease-in; }
.dropdown-enter-from { opacity: 0; transform: translateY(-8px) scale(0.95); }
.dropdown-leave-to { opacity: 0; transform: translateY(-8px) scale(0.95); }

/* Responsive: скрываем текстовую инфу профиля на маленьких экранах */
@media (max-width: 640px) {
  .profile-info {
    display: none;
  }

  .profile-chevron {
    display: none;
  }

  .profile-btn {
    padding: 4px;
    border: none;
  }
}
</style>
