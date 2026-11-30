/* ================================================================
   Тема: хранение и переключение светлой/тёмной темы
   Реализация: darkMode: 'class' (на <html> тег)
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import type { ThemeMode } from '@/types';

export const useThemeStore = defineStore('theme', () => {
  const storedTheme = typeof localStorage !== 'undefined' ? (localStorage.getItem('theme') as ThemeMode | null) : null;
  const prefersDark = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : false;
  const theme = ref<ThemeMode>(storedTheme || (prefersDark ? 'dark' : 'light'));

  function applyTheme(mode: ThemeMode) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }

  function toggleTheme() {
    setTheme(theme.value === 'light' ? 'dark' : 'light');
  }

  function setTheme(mode: ThemeMode) {
    theme.value = mode;
    applyTheme(mode);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('theme', mode);
    }
  }

  // Немедленное применение при инициализации хранилища
  applyTheme(theme.value);

  // Синхронный watch для реактивных обновлений
  watch(
    theme,
    (newTheme) => {
      applyTheme(newTheme);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('theme', newTheme);
      }
    },
    { flush: 'sync' }
  );

  return {
    theme,
    toggleTheme,
    setTheme,
  };
});
