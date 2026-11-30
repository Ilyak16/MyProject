<script setup lang="ts">
/* ================================================================
   Задача 7.3: Боковое меню (AppSidebar)
   «Лента», «Мои Курсы», «Задания», «Пользователи»
   ================================================================ */

import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

interface NavItem {
  id: string;
  label: string;
  icon: string;
  to: string;
}

const navItems = computed<NavItem[]>(() => {
  const items: NavItem[] = [
    { id: 'feed', label: 'Лента', icon: 'feed', to: '/feed' },
    { id: 'courses', label: 'Мои Курсы', icon: 'courses', to: '/courses' },
  ];

  if (authStore.isTeacher) {
    items.push({ id: 'assignments', label: 'Преподавания', icon: 'assignments', to: '/assignments' });
  } else {
    items.push({ id: 'assignments', label: 'Задания', icon: 'assignments', to: '/assignments' });
  }

  items.push({ id: 'users', label: 'Пользователи', icon: 'users', to: '/users' });

  return items;
});

function isActive(path: string) {
  if (path === '/courses' && route.path === '/') return true;
  return route.path.startsWith(path);
}

function navigate(to: string) {
  router.push(to);
  emit('close');
}
</script>

<template>
  <aside
    class="app-sidebar"
    :class="{ 'app-sidebar--open': isOpen }"
    role="navigation"
    aria-label="Основная навигация"
  >
    <nav class="sidebar-nav">
      <ul class="sidebar-list">
        <li v-for="item in navItems" :key="item.id">
          <button
            :id="`sidebar-${item.id}`"
            :class="['sidebar-item', { 'sidebar-item--active': isActive(item.to) }]"
            @click="navigate(item.to)"
          >
            <!-- Иконки -->
            <!-- Лента -->
            <svg v-if="item.icon === 'feed'" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
            </svg>

            <!-- Мои Курсы -->
            <svg v-if="item.icon === 'courses'" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            </svg>

            <!-- Задания / Преподавания -->
            <svg v-if="item.icon === 'assignments'" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>

            <!-- Пользователи -->
            <svg v-if="item.icon === 'users'" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>

            <span class="sidebar-item-label">{{ item.label }}</span>
          </button>
        </li>
      </ul>
    </nav>
  </aside>
</template>

<style scoped>
.app-sidebar {
  position: fixed;
  top: calc(var(--header-height) + env(safe-area-inset-top, 0px));
  left: 0;
  bottom: 0;
  width: var(--sidebar-width);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  z-index: 30;
  transform: translateX(-100%);
  transition: transform var(--transition-normal);
  overflow-y: auto;
  overflow-x: hidden;
}

.app-sidebar--open {
  transform: translateX(0);
}

/* Навигация */
.sidebar-nav {
  padding: 12px 10px;
}

.sidebar-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px 16px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 14px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: all var(--transition-fast);
  text-align: left;
}

.sidebar-item:hover {
  background: var(--color-background);
  color: var(--color-text-primary);
}

.sidebar-item--active {
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

.dark .sidebar-item--active {
  background: rgba(59, 142, 255, 0.12);
}

.sidebar-item svg {
  flex-shrink: 0;
}

.sidebar-item-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
