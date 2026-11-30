<script setup lang="ts">
/* ================================================================
   Страница-заглушка для разделов «Лента», «Задания», «Пользователи»
   (Реализуются в Блоках 9, 10, 11)
   ================================================================ */

import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();

const pageInfo = computed(() => {
  switch (route.name) {
    case 'Feed':
      return {
        title: 'Лента курса',
        subtitle: 'Объявления, обсуждения и учебные материалы',
        badge: 'Блок 9',
        icon: 'feed',
      };
    case 'Assignments':
      return {
        title: 'Задания',
        subtitle: 'Выдача, сдача и оценивание заданий',
        badge: 'Блок 10',
        icon: 'assignments',
      };
    case 'Users':
      return {
        title: 'Участники курса',
        subtitle: 'Список преподавателей и учащихся, приглашения по Email',
        badge: 'Блок 9',
        icon: 'users',
      };
    default:
      return {
        title: (route.meta.title as string) || 'Раздел',
        subtitle: 'Данный раздел находится в разработке',
        badge: 'В процессе',
        icon: 'feed',
      };
  }
});
</script>

<template>
  <div class="placeholder-page">
    <div class="placeholder-card animate-fade-in-up">
      <div class="badge-block">
        <span class="badge">{{ pageInfo.badge }}</span>
      </div>

      <div class="icon-circle">
        <!-- Лента -->
        <svg v-if="pageInfo.icon === 'feed'" xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
        </svg>

        <!-- Задания -->
        <svg v-else-if="pageInfo.icon === 'assignments'" xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
        </svg>

        <!-- Пользователи -->
        <svg v-else xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="9" cy="7" r="4"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
          <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
      </div>

      <h1 class="card-title">{{ pageInfo.title }}</h1>
      <p class="card-subtitle">{{ pageInfo.subtitle }}</p>

      <button id="btn-back-courses" class="btn-back" @click="router.push({ name: 'Home' })">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"/>
          <polyline points="12 19 5 12 12 5"/>
        </svg>
        <span>Вернуться к курсам</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.placeholder-page {
  padding: 48px 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - var(--header-height) - 96px);
}

.placeholder-card {
  max-width: 520px;
  width: 100%;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 40px 32px;
  text-align: center;
  box-shadow: var(--shadow-card);
}

.badge-block {
  margin-bottom: 20px;
}

.badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  padding: 4px 12px;
  border-radius: var(--radius-full);
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.icon-circle {
  width: 72px;
  height: 72px;
  margin: 0 auto 20px;
  border-radius: var(--radius-full);
  background: var(--color-background);
  border: 1px solid var(--color-border);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.card-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.card-subtitle {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 28px 0;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-back:hover {
  background: var(--color-background);
  border-color: var(--color-border-hover);
}
</style>
