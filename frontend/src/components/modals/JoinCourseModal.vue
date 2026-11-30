<script setup lang="ts">
/* ================================================================
   Задача 8.2: Модальное окно «Присоединиться к курсу» (Учащийся)
   Ввод уникального кода курса, валидация, Google Classroom Style
   ================================================================ */

import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useCoursesStore } from '@/stores/courses';
import type { ICourseWithDetails } from '@/types';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'joined', course: ICourseWithDetails): void;
}>();

const authStore = useAuthStore();
const coursesStore = useCoursesStore();

// Ввод кода
const joinCode = ref('');
const isSubmitting = ref(false);
const formError = ref('');
const joinedCourse = ref<ICourseWithDetails | null>(null);

// Валидация кода
const sanitizedCode = computed(() => {
  return joinCode.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
});

const isCodeValid = computed(() => {
  return sanitizedCode.value.length >= 4 && sanitizedCode.value.length <= 10;
});

// Сброс формы при открытии
watch(
  () => props.isOpen,
  (val) => {
    if (val) {
      joinCode.value = '';
      formError.value = '';
      joinedCourse.value = null;
      isSubmitting.value = false;
    }
  }
);

function onInputCode(e: Event) {
  const target = e.target as HTMLInputElement;
  joinCode.value = target.value.toUpperCase();
  if (formError.value) {
    formError.value = '';
  }
}

async function handlePasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      joinCode.value = text.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    }
  } catch {
    // В некоторых браузерах чтение буфера требует разрешения
  }
}

async function handleSubmit() {
  if (!isCodeValid.value || isSubmitting.value) {
    if (!sanitizedCode.value) {
      formError.value = 'Пожалуйста, введите код курса';
    } else {
      formError.value = 'Код курса должен содержать от 4 до 10 символов';
    }
    return;
  }

  isSubmitting.value = true;
  formError.value = '';

  try {
    const result = await coursesStore.joinByCode(sanitizedCode.value);
    joinedCourse.value = result;
    emit('joined', result);

    // Автоматическое закрытие через 2 секунды
    setTimeout(() => {
      if (props.isOpen) {
        emit('close');
      }
    }, 2000);
  } catch (err: any) {
    formError.value = err.message || 'Курс с таким кодом не найден. Проверьте правильность ввода';
  } finally {
    isSubmitting.value = false;
  }
}

function handleBackdropClick(e: MouseEvent) {
  if (e.target === e.currentTarget && !isSubmitting.value) {
    emit('close');
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (!props.isOpen) return;
  if (e.key === 'Escape' && !isSubmitting.value) {
    emit('close');
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <Transition name="modal-fade">
    <div
      v-if="isOpen"
      class="modal-backdrop"
      @click="handleBackdropClick"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-modal-title"
    >
      <div class="modal-card">
        <!-- Шапка модального окна -->
        <div class="modal-header">
          <div class="modal-title-group">
            <div class="modal-icon modal-icon--teal">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                <polyline points="10 17 15 12 10 7"/>
                <line x1="15" y1="12" x2="3" y2="12"/>
              </svg>
            </div>
            <div>
              <h2 id="join-modal-title" class="modal-title">Присоединиться к курсу</h2>
              <p class="modal-subtitle">Вход по коду приглашения преподавателя</p>
            </div>
          </div>

          <button
            id="close-join-course-modal"
            class="close-btn"
            @click="emit('close')"
            :disabled="isSubmitting"
            title="Закрыть (Esc)"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Экран успеха -->
        <div v-if="joinedCourse" class="modal-body modal-body--success animate-scale-in">
          <div class="success-icon-wrap">
            <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>

          <h3 class="success-title">Вы успешно записаны!</h3>
          <p class="success-desc">
            Вы добавлены в курс <strong>«{{ joinedCourse.title }}»</strong>
            <span v-if="joinedCourse.teacher_name"> (Преподаватель: {{ joinedCourse.teacher_name }})</span>.
          </p>

          <div class="modal-actions modal-actions--center">
            <button
              type="button"
              id="finish-join-course-btn"
              class="btn-primary-finish"
              @click="emit('close')"
            >
              Перейти к моим курсам
            </button>
          </div>
        </div>

        <!-- Основное тело модального окна -->
        <div v-else class="modal-body">
          <!-- Карточка текущего аккаунта (Google Classroom Style) -->
          <div class="user-account-badge">
            <div class="user-avatar-mini">
              <span>{{ authStore.userInitials }}</span>
            </div>
            <div class="user-account-info">
              <span class="account-label">Вы вошли как:</span>
              <span class="account-name">{{ authStore.userName || 'Учащийся' }}</span>
              <span class="account-email">{{ authStore.userEmail }}</span>
            </div>
          </div>

          <!-- Форма ввода кода -->
          <form @submit.prevent="handleSubmit" class="modal-form">
            <div class="form-field">
              <div class="field-label-group">
                <label for="join-course-code-input" class="form-label">
                  Код курса <span class="required-star">*</span>
                </label>
                <button
                  type="button"
                  class="btn-paste-code"
                  @click="handlePasteFromClipboard"
                  title="Вставить из буфера обмена"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                  </svg>
                  <span>Вставить</span>
                </button>
              </div>

              <div class="code-input-wrapper">
                <input
                  id="join-course-code-input"
                  :value="joinCode"
                  @input="onInputCode"
                  type="text"
                  class="form-input form-input--code"
                  placeholder="например: VUE301"
                  maxlength="10"
                  required
                  autofocus
                  autocomplete="off"
                  spellcheck="false"
                />
                <button
                  v-if="joinCode"
                  type="button"
                  class="btn-clear-code"
                  @click="joinCode = ''"
                  title="Очистить"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
              <p class="field-hint">
                Код курса состоит из 5–8 латинских букв или цифр без пробелов.
              </p>
            </div>

            <!-- Блок подсказок Google Classroom -->
            <div class="guide-box">
              <h4 class="guide-title">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="16" x2="12" y2="12"/>
                  <line x1="12" y1="8" x2="12.01" y2="8"/>
                </svg>
                <span>Инструкция для входа по коду:</span>
              </h4>
              <ul class="guide-list">
                <li>Используйте учетную запись учащегося для вступления;</li>
                <li>Введите точный код, переданный преподавателем (регистр букв не имеет значения);</li>
                <li>Если код не подходит, обратитесь к преподавателю курса.</li>
              </ul>
            </div>

            <!-- Сообщение об ошибке -->
            <div v-if="formError" class="modal-alert modal-alert--error animate-fade-in">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>{{ formError }}</span>
            </div>

            <!-- Кнопки действий -->
            <div class="modal-actions">
              <button
                type="button"
                id="cancel-join-course-btn"
                class="btn-cancel"
                @click="emit('close')"
                :disabled="isSubmitting"
              >
                Отмена
              </button>

              <button
                type="submit"
                id="submit-join-course-btn"
                class="btn-confirm btn-confirm--teal"
                :disabled="!isCodeValid || isSubmitting"
              >
                <svg v-if="isSubmitting" class="spinner" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>{{ isSubmitting ? 'Вступление...' : 'Присоединиться' }}</span>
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
  max-width: 500px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-modal);
  overflow: hidden;
  animation: scaleIn 220ms cubic-bezier(0.16, 1, 0.3, 1);
  margin: auto;
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

/* Шапка модала */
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
  width: 42px;
  height: 42px;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.modal-icon--teal {
  background: var(--color-teal-light);
  color: var(--color-teal);
}

.modal-title {
  font-size: 19px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -0.3px;
}

.modal-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  margin: 2px 0 0 0;
}

.close-btn {
  width: 36px;
  height: 36px;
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

.close-btn:hover:not(:disabled) {
  background: var(--color-background);
  color: var(--color-text-primary);
}

/* Тело модала */
.modal-body {
  padding: 24px;
}

/* Плашка аккаунта */
.user-account-badge {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 12px 16px;
  margin-bottom: 20px;
}

.user-avatar-mini {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--color-teal), #059669);
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.user-account-info {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.account-label {
  font-size: 10px;
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: var(--color-text-muted);
}

.account-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-email {
  font-size: 12px;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Поля формы */
.form-field {
  margin-bottom: 20px;
}

.field-label-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.form-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.required-star {
  color: var(--color-coral);
}

.btn-paste-code {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: var(--radius-sm);
  transition: background var(--transition-fast);
}

.btn-paste-code:hover {
  background: var(--color-primary-light);
}

.code-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.form-input--code {
  width: 100%;
  height: 52px;
  padding: 0 42px 0 16px;
  font-size: 19px;
  font-family: monospace;
  font-weight: 700;
  letter-spacing: 3px;
  text-transform: uppercase;
  color: var(--color-text-primary);
  background: var(--color-surface);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-lg);
  outline: none;
  transition: all var(--transition-fast);
}

.form-input--code:focus {
  border-color: var(--color-teal);
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.18);
}

.btn-clear-code {
  position: absolute;
  right: 12px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
}

.btn-clear-code:hover {
  color: var(--color-text-primary);
}

.field-hint {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 6px;
}

/* Инструкция */
.guide-box {
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
  margin-bottom: 20px;
}

.guide-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--color-text-secondary);
  margin: 0 0 8px 0;
}

.guide-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.guide-list li {
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.4;
  position: relative;
  padding-left: 14px;
}

.guide-list li::before {
  content: '•';
  position: absolute;
  left: 2px;
  color: var(--color-teal);
  font-weight: 700;
}

/* Сообщение об ошибке */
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

/* Кнопки */
.modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 10px;
}

.modal-actions--center {
  justify-content: center;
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
  padding: 10px 22px;
  border: none;
  border-radius: var(--radius-lg);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-confirm--teal {
  background: var(--color-teal);
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.3);
}

.btn-confirm--teal:hover:not(:disabled) {
  background: #059669;
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.4);
}

.btn-confirm:disabled,
.btn-cancel:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Экран успеха */
.modal-body--success {
  text-align: center;
  padding: 36px 28px;
}

.success-icon-wrap {
  width: 68px;
  height: 68px;
  border-radius: var(--radius-full);
  background: var(--color-teal-light);
  color: var(--color-teal);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 18px auto;
  box-shadow: 0 6px 20px rgba(16, 185, 129, 0.2);
}

.success-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.success-desc {
  font-size: 14px;
  color: var(--color-text-secondary);
  margin: 0 0 24px 0;
  line-height: 1.5;
}

.btn-primary-finish {
  padding: 12px 28px;
  background: var(--color-teal);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-lg);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-primary-finish:hover {
  background: #059669;
  transform: translateY(-1px);
}

.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 200ms ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
