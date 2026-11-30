<script setup lang="ts">
/* ================================================================
   Логотип «КЛАСС» — Фирменная векторная иконка
   ================================================================ */

withDefaults(
  defineProps<{
    size?: number;
    color?: string;
  }>(),
  {
    size: 32,
    color: 'currentColor',
  }
);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="icon-logo"
  >
    <!-- Градиент фона щита/книги -->
    <defs>
      <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1d72f2" />
        <stop offset="50%" stop-color="#3b8eff" />
        <stop offset="100%" stop-color="#00d2ff" />
      </linearGradient>
      <linearGradient id="logoAccent" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ff6b6b" />
        <stop offset="100%" stop-color="#ffd166" />
      </linearGradient>
    </defs>

    <!-- Скругленный фон -->
    <rect width="36" height="36" rx="10" fill="url(#logoGrad)" />

    <!-- Академическая шапочка (конфедератка) -->
    <path
      d="M18 10L7 15.5L18 21L29 15.5L18 10Z"
      fill="#ffffff"
    />
    <!-- Нижний контур шапочки -->
    <path
      d="M11 18.5V23C11 25.5 14.1 27.5 18 27.5C21.9 27.5 25 25.5 25 23V18.5L18 22L11 18.5Z"
      fill="#ffffff"
      fill-opacity="0.85"
    />
    <!-- Кисточка -->
    <path
      d="M27.5 17V22.5M27.5 22.5C26.7 22.5 26 23.2 26 24C26 24.8 26.7 25.5 27.5 25.5C28.3 25.5 29 24.8 29 24C29 23.2 28.3 22.5 27.5 22.5Z"
      stroke="#ffffff"
      stroke-width="1.5"
      stroke-linecap="round"
      fill="#ffffff"
    />
  </svg>
</template>

<style scoped>
.icon-logo {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
  transition: transform var(--transition-fast);
}

.icon-logo:hover {
  transform: scale(1.05);
}
</style>
