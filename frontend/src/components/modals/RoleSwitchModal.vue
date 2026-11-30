<script setup lang="ts">
/* ================================================================
   Задача 7.3: Модальное окно переключения роли
   Переключение роли («Преподаватель» ↔ «Учащийся») БЕЗ выхода из аккаунта
   с обязательным вводом пароля, указанного при регистрации
   ================================================================ */

import { ref, computed, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import type { UserRole } from '@/types';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const authStore = useAuthStore();

const password = ref('');
const showPassword = ref(false);
const error = ref('');
const isSubmitting = ref(false);
const successMessage = ref('');

// Текущая роль и целевая роль
const currentRole = computed<UserRole>(() => authStore.currentRole);
const targetRole = computed<UserRole>(() => {
  return currentRole.value === 'teacher' ? 'student' : 'teacher';
});

const targetRoleLabel = computed(() => {
  return targetRole.value === 'teacher' ? 'Преподаватель' : 'Учащийся';
});

const currentRoleLabel = computed(() => {
  return currentRole.value === 'teacher' ? 'Преподаватель' : 'Учащийся';
});

// Сброс полей при открытии/закрытии
watch(
  () => props.isOpen,
  (val) => {
    if (val) {
      password.value = '';
      showPassword.value = false;
      error.value = '';
      successMessage.value = '';
    }
  }
);

async function handleSwitch() {
  if (!password.value.trim() || isSubmitting.value) return;

  isSubmitting.value = true;
  error.value = '';
  successMessage.value = '';

  try {
    const res = await authStore.switchRole(password.value, targetRole.value);
    successMessage.value = res.user?.current_role === 'teacher'
      ? 'Роль успешно изменена на «Преподаватель»'
      : 'Роль успешно изменена на «Учащийся»';

    // Даем пользователю увидеть подтверждение и закрываем
    setTimeout(() => {
      emit('close');
    }, 800);
  } catch (err: any) {
    error.value = err.message || 'Ошибка смены роли. Проверьте правильность пароля';
  } finally {
    isSubmitting.value = false;
  }
}

function handleBackdropClick(e: MouseEvent) {
  if (e.target === e.currentTarget) {
    emit('close');
  }
}
</script>

<template>
  <Transition name="modal-fade">
    <div
      v-if="isOpen"
      class="modal-backdrop"
      @click="handleBackdropClick"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-modal-title"
    >
      <div class="modal-card">
        <!-- Шапка модального окна -->
        <div class="modal-header">
          <div class="modal-title-group">
            <div class="modal-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="17 1 21 5 17 9"/>
                <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
                <polyline points="7 23 3 19 7 15"/>
                <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
              </svg>
            </div>
            <div>
              <h2 id="role-modal-title" class="modal-title">Смена роли</h2>
              <p class="modal-subtitle">Без выхода из учетной записи</p>
            </div>
          </div>

          <button
            id="close-role-modal"
            class="close-btn"
            @click="emit('close')"
            title="Закрыть"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Тело модального окна -->
        <div class="modal-body">
          <!-- Схема переключения ролей -->
          <div class="role-switch-preview">
            <div class="role-pill" :class="`role-pill--${currentRole}`">
              <span class="role-pill-label">Текущая</span>
              <span class="role-pill-name">{{ currentRoleLabel }}</span>
            </div>

            <div class="role-switch-arrow">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </div>

            <div class="role-pill role-pill--target" :class="`role-pill--${targetRole}`">
              <span class="role-pill-label">Новая</span>
              <span class="role-pill-name">{{ targetRoleLabel }}</span>
            </div>
          </div>

          <!-- Описание действия -->
          <p class="modal-description">
            Для перехода в профиль <strong>«{{ targetRoleLabel }}»</strong> введите пароль вашей учетной записи:
          </p>

          <!-- Форма подтверждения пароля -->
          <form @submit.prevent="handleSwitch" class="modal-form">
            <div class="form-field">
              <label for="switch-role-password" class="form-label">Пароль учетной записи</label>
              <div class="password-input-wrapper">
                <input
                  id="switch-role-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  class="form-input"
                  placeholder="Введите ваш пароль"
                  required
                  autocomplete="current-password"
                  autofocus
                />
                <button
                  type="button"
                  class="password-toggle-btn"
                  @click="showPassword = !showPassword"
                  :title="showPassword ? 'Скрыть пароль' : 'Показать пароль'"
                >
                  <svg v-if="!showPassword" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                  <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Сообщение об ошибке -->
            <div v-if="error" class="modal-alert modal-alert--error animate-shake">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>{{ error }}</span>
            </div>

            <!-- Сообщение об успехе -->
            <div v-if="successMessage" class="modal-alert modal-alert--success">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
              <span>{{ successMessage }}</span>
            </div>

            <!-- Кнопки действий -->
            <div class="modal-actions">
              <button
                type="button"
                id="cancel-role-switch"
                class="btn-cancel"
                @click="emit('close')"
                :disabled="isSubmitting"
              >
                Отмена
              </button>

              <button
                type="submit"
                id="confirm-role-switch"
                class="btn-confirm"
                :class="targetRole === 'teacher' ? 'btn-confirm--coral' : 'btn-confirm--teal'"
                :disabled="!password.trim() || isSubmitting"
              >
                <svg v-if="isSubmitting" class="spinner" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                <span>{{ isSubmitting ? 'Проверка пароля...' : `Переключить на «${targetRoleLabel}»` }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 60;
}

.modal-card {
  width: 100%;
  max-width: 460px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-dropdown);
  overflow: hidden;
  animation: scaleIn 220ms cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* Шапка */
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--color-border);
}

.modal-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.modal-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background: var(--color-primary-light);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.modal-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  margin: 2px 0 0 0;
}

.close-btn {
  width: 34px;
  height: 34px;
  border: none;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.close-btn:hover {
  background: var(--color-background);
  color: var(--color-text-primary);
}

/* Тело */
.modal-body {
  padding: 24px;
}

/* Схема ролей */
.role-switch-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 14px 18px;
  margin-bottom: 18px;
}

.role-pill {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.role-pill-label {
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--color-text-muted);
}

.role-pill-name {
  font-size: 14px;
  font-weight: 700;
}

.role-pill--teacher .role-pill-name {
  color: var(--color-coral);
}

.role-pill--student .role-pill-name {
  color: var(--color-teal);
}

.role-switch-arrow {
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
}

.modal-description {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin-bottom: 18px;
}

/* Поле ввода */
.form-field {
  margin-bottom: 18px;
}

.form-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
  margin-bottom: 6px;
}

.password-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.form-input {
  width: 100%;
  height: 44px;
  padding: 0 44px 0 14px;
  font-size: 14px;
  font-family: inherit;
  color: var(--color-text-primary);
  background: var(--color-surface);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-lg);
  outline: none;
  transition: all var(--transition-fast);
}

.form-input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(29, 114, 242, 0.15);
}

.password-toggle-btn {
  position: absolute;
  right: 8px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  transition: color var(--transition-fast);
}

.password-toggle-btn:hover {
  color: var(--color-text-primary);
}

/* Алерт */
.modal-alert {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 13px;
  margin-bottom: 18px;
}

.modal-alert--error {
  background: var(--color-coral-light);
  color: var(--color-coral);
  border: 1px solid rgba(255, 107, 107, 0.25);
}

.modal-alert--success {
  background: var(--color-teal-light);
  color: var(--color-teal);
  border: 1px solid rgba(6, 214, 160, 0.25);
}

/* Кнопки */
.modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 8px;
}

.btn-cancel {
  padding: 10px 18px;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-secondary);
  border-radius: var(--radius-lg);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-cancel:hover:not(:disabled) {
  background: var(--color-background);
  color: var(--color-text-primary);
}

.btn-confirm {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: none;
  border-radius: var(--radius-lg);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-confirm--coral {
  background: var(--color-coral);
  box-shadow: 0 4px 12px rgba(255, 107, 107, 0.25);
}

.btn-confirm--coral:hover:not(:disabled) {
  background: #ff5252;
  box-shadow: 0 6px 16px rgba(255, 107, 107, 0.35);
  transform: translateY(-1px);
}

.btn-confirm--teal {
  background: var(--color-teal);
  box-shadow: 0 4px 12px rgba(6, 214, 160, 0.25);
}

.btn-confirm--teal:hover:not(:disabled) {
  background: #05be8d;
  box-shadow: 0 6px 16px rgba(6, 214, 160, 0.35);
  transform: translateY(-1px);
}

.btn-confirm:disabled,
.btn-cancel:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Modal fade transition */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 200ms ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
