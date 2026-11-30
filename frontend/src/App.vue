<script setup lang="ts">
import { onMounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';

const authStore = useAuthStore();
useThemeStore(); // Инициализация темы при загрузке

onMounted(async () => {
  // Проверка текущей сессии пользователя при загрузке приложения
  if (authStore.token) {
    await authStore.checkAuth();
  }
});
</script>

<template>
  <RouterView />
</template>
