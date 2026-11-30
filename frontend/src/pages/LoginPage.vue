<script setup lang="ts">
/* ================================================================
   Задача 7.2: Экран входа / регистрации по Email
   Центрированная карточка с полями Email и Пароля
   ================================================================ */

import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import IconLogo from '@/components/icons/IconLogo.vue';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const themeStore = useThemeStore();

// Форма
const email = ref('');
const password = ref('');
const name = ref('');
const showPassword = ref(false);
const isRegistering = ref(false);
const formError = ref('');
const isSubmitting = ref(false);

// Валидация
const isEmailValid = computed(() => {
  if (!email.value) return true; // Не показываем ошибку для пустого поля
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value);
});

const isFormValid = computed(() => {
  return (
    email.value.trim() !== '' &&
    isEmailValid.value &&
    password.value.length >= 4 &&
    (!isRegistering.value || name.value.trim() !== '')
  );
});

// Отправка формы
async function handleSubmit() {
  if (!isFormValid.value || isSubmitting.value) return;

  isSubmitting.value = true;
  formError.value = '';

  try {
    const result = await authStore.login(
      email.value.trim(),
      password.value,
      isRegistering.value ? name.value.trim() : undefined
    );

    if (result.needsRoleSelection) {
      router.push({ name: 'SelectRole' });
    } else {
      const redirect = route.query.redirect as string;
      router.push(redirect || { name: 'Home' });
    }
  } catch (err: any) {
    formError.value = err.message || 'Ошибка входа в систему';
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="login-page">
    <!-- Фоновые декоративные элементы -->
    <div class="login-bg-decoration">
      <div class="bg-circle bg-circle--1"></div>
      <div class="bg-circle bg-circle--2"></div>
      <div class="bg-circle bg-circle--3"></div>
    </div>

    <!-- Переключатель темы -->
    <button
      id="login-theme-toggle"
      class="theme-toggle"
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

    <!-- Карточка авторизации -->
    <div class="login-card animate-fade-in-up">
      <!-- Логотип -->
      <div class="login-logo">
        <IconLogo />
        <h1 class="login-title">Вход в систему</h1>
      </div>

      <!-- Переключатель Вход / Регистрация -->
      <div class="login-mode-switcher">
        <button
          id="login-tab-signin"
          :class="['mode-btn', { 'mode-btn--active': !isRegistering }]"
          @click="isRegistering = false; formError = ''"
        >
          Вход
        </button>
        <button
          id="login-tab-signup"
          :class="['mode-btn', { 'mode-btn--active': isRegistering }]"
          @click="isRegistering = true; formError = ''"
        >
          Регистрация
        </button>
      </div>

      <!-- Форма -->
      <form class="login-form" @submit.prevent="handleSubmit" novalidate>
        <!-- Поле имени (только при регистрации) -->
        <Transition name="slide-fade">
          <div v-if="isRegistering" class="form-field">
            <label for="login-name" class="form-label">Имя</label>
            <input
              id="login-name"
              v-model="name"
              type="text"
              class="form-input"
              placeholder="Введите ваше имя"
              autocomplete="name"
            />
          </div>
        </Transition>

        <!-- Email -->
        <div class="form-field">
          <label for="login-email" class="form-label">Email</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            class="form-input"
            :class="{ 'form-input--error': email && !isEmailValid }"
            placeholder="Email адрес"
            autocomplete="email"
          />
          <Transition name="slide-fade">
            <p v-if="email && !isEmailValid" class="form-error-text">
              Введите корректный email адрес
            </p>
          </Transition>
        </div>

        <!-- Пароль -->
        <div class="form-field">
          <label for="login-password" class="form-label">Пароль</label>
          <div class="password-wrapper">
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="form-input"
              placeholder="Введите пароль"
              autocomplete="current-password"
            />
            <button
              type="button"
              class="password-toggle"
              @click="showPassword = !showPassword"
              :title="showPassword ? 'Скрыть пароль' : 'Показать пароль'"
            >
              <!-- Eye icon -->
              <svg v-if="!showPassword" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            </button>
          </div>
          <Transition name="slide-fade">
            <p v-if="password && password.length < 4 && password.length > 0" class="form-error-text">
              Пароль должен содержать минимум 4 символа
            </p>
          </Transition>
        </div>

        <!-- Сообщение об ошибке -->
        <Transition name="slide-fade">
          <div v-if="formError" class="form-error-banner">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            <span>{{ formError }}</span>
          </div>
        </Transition>

        <!-- Кнопка отправки -->
        <button
          id="login-submit-btn"
          type="submit"
          class="login-submit-btn"
          :disabled="!isFormValid || isSubmitting"
        >
          <svg v-if="isSubmitting" class="spinner" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
          </svg>
          <span v-else>{{ isRegistering ? 'Зарегистрироваться' : 'Войти' }}</span>
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  padding: 20px;
  background: var(--color-background);
}

/* Декоративные кружки на фоне */
.login-bg-decoration {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.bg-circle {
  position: absolute;
  border-radius: 50%;
  opacity: 0.08;
}

.bg-circle--1 {
  width: 600px;
  height: 600px;
  background: var(--color-primary);
  top: -200px;
  right: -100px;
}

.bg-circle--2 {
  width: 400px;
  height: 400px;
  background: var(--color-teal);
  bottom: -100px;
  left: -100px;
}

.bg-circle--3 {
  width: 300px;
  height: 300px;
  background: var(--color-coral);
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.dark .bg-circle--1 { background: var(--color-neon-cyan); opacity: 0.06; }
.dark .bg-circle--2 { background: var(--color-neon-purple); opacity: 0.06; }
.dark .bg-circle--3 { background: var(--color-neon-pink); opacity: 0.04; }

/* Переключатель темы */
.theme-toggle {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  transition: all var(--transition-fast);
}

.theme-toggle:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
  border-color: var(--color-primary);
}

/* Карточка авторизации */
.login-card {
  width: 100%;
  max-width: 420px;
  background: var(--color-surface);
  border-radius: var(--radius-2xl);
  padding: 40px 36px;
  box-shadow: var(--shadow-modal);
  position: relative;
  z-index: 1;
  border: 1px solid var(--color-border);
}

.dark .login-card {
  border: 1px solid var(--color-border);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

/* Логотип */
.login-logo {
  text-align: center;
  margin-bottom: 28px;
}

.login-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-top: 12px;
}

/* Переключатель Вход / Регистрация */
.login-mode-switcher {
  display: flex;
  background: var(--color-background);
  border-radius: var(--radius-md);
  padding: 4px;
  margin-bottom: 24px;
  gap: 4px;
}

.mode-btn {
  flex: 1;
  padding: 10px 16px;
  border: none;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-secondary);
  background: transparent;
  cursor: pointer;
  transition: all var(--transition-fast);
  font-family: inherit;
}

.mode-btn--active {
  background: var(--color-surface);
  color: var(--color-primary);
  box-shadow: var(--shadow-card);
  font-weight: 600;
}

.mode-btn:hover:not(.mode-btn--active) {
  color: var(--color-text-primary);
}

/* Форма */
.login-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.form-input {
  width: 100%;
  padding: 12px 14px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 15px;
  font-family: inherit;
  color: var(--color-text-primary);
  background: var(--color-surface);
  transition: all var(--transition-fast);
  outline: none;
}

.form-input::placeholder {
  color: var(--color-text-muted);
}

.form-input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(29, 114, 242, 0.1);
}

.form-input--error {
  border-color: var(--color-coral);
}

.form-input--error:focus {
  box-shadow: 0 0 0 3px rgba(242, 92, 92, 0.1);
}

/* Обертка пароля */
.password-wrapper {
  position: relative;
}

.password-wrapper .form-input {
  padding-right: 44px;
}

.password-toggle {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color var(--transition-fast);
}

.password-toggle:hover {
  color: var(--color-text-primary);
}

/* Ошибки */
.form-error-text {
  font-size: 12px;
  color: var(--color-coral);
  padding-left: 2px;
}

.form-error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: var(--color-coral-light);
  color: var(--color-coral);
  font-size: 13px;
  font-weight: 500;
}

/* Кнопка отправки */
.login-submit-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all var(--transition-fast);
  margin-top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.login-submit-btn:hover:not(:disabled) {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(29, 114, 242, 0.4);
}

.login-submit-btn:active:not(:disabled) {
  transform: translateY(0);
}

.login-submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dark .login-submit-btn {
  box-shadow: 0 0 20px rgba(59, 142, 255, 0.2);
}

.dark .login-submit-btn:hover:not(:disabled) {
  box-shadow: 0 0 30px rgba(59, 142, 255, 0.4);
}

/* Спиннер */
.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Transition для элементов формы */
.slide-fade-enter-active {
  transition: all 250ms ease-out;
}
.slide-fade-leave-active {
  transition: all 200ms ease-in;
}
.slide-fade-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}
.slide-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 480px) {
  .login-card {
    padding: 28px 20px;
    border-radius: var(--radius-lg);
  }
}
</style>
