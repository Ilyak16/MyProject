<script setup lang="ts">
/* ================================================================
   Задача 9.2: Модальное окно «Добавить учащегося» (InviteStudentModal)
   Ввод Email учащегося, валидация, отправка приглашения,
   блок с кодом курса для быстрого ручного присоединения.
   ================================================================ */

import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useCourseMembersStore } from '@/stores/courseMembers';
import type { IInviteResult } from '@/types';

const props = defineProps<{
  isOpen: boolean;
  courseId: number;
  courseTitle: string;
  joinCode: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'invited', result: IInviteResult): void;
}>();

const courseMembersStore = useCourseMembersStore();

// Поля формы
const email = ref('');
const isSubmitting = ref(false);
const formError = ref('');
const isCodeCopied = ref(false);
const successResult = ref<IInviteResult | null>(null);

// Валидация email
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isEmailValid = computed(() => {
  return emailRegex.test(email.value.trim());
});

function resetForm() {
  email.value = '';
  formError.value = '';
  isSubmitting.value = false;
  successResult.value = null;
  isCodeCopied.value = false;
}

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      resetForm();
    }
  }
);

// Копирование кода доступа
async function copyJoinCode() {
  try {
    await navigator.clipboard.writeText(props.joinCode);
    isCodeCopied.value = true;
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  } catch {
    const input = document.createElement('input');
    input.value = props.joinCode;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    isCodeCopied.value = true;
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  }
}

// Отправка формы приглашения
async function handleInvite() {
  if (!isEmailValid.value || isSubmitting.value) return;

  isSubmitting.value = true;
  formError.value = '';

  try {
    const result = await courseMembersStore.inviteStudent(props.courseId, email.value);
    successResult.value = result;
    emit('invited', result);
  } catch (err: any) {
    formError.value = err.message || 'Ошибка при отправке приглашения';
  } finally {
    isSubmitting.value = false;
  }
}

function handleClose() {
  emit('close');
}

// Закрытие по клавише Escape
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.isOpen) {
    handleClose();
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
      @click="handleClose"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
    >
      <div class="modal-card animate-scale-in" @click.stop>
        <!-- Шапка модального окна -->
        <header class="modal-header">
          <div class="header-title-box">
            <div class="header-icon-box">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <line x1="20" y1="8" x2="20" y2="14"/>
                <line x1="23" y1="11" x2="17" y2="11"/>
              </svg>
            </div>
            <div>
              <h2 id="invite-modal-title" class="modal-title">
                Добавить учащегося
              </h2>
              <p class="modal-subtitle">
                Курс: <strong>{{ courseTitle }}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            class="btn-close-modal"
            @click="handleClose"
            aria-label="Закрыть окно"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </header>

        <!-- ТЕЛО: УСПЕШНОЕ ПРИГЛАШЕНИЕ -->
        <div v-if="successResult" class="modal-body success-state animate-fade-in">
          <div class="success-icon-badge">
            <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <h3 class="success-heading">Приглашение отправлено!</h3>
          <p class="success-text">
            Учащийся <strong>{{ successResult.studentEmail }}</strong> добавлен в список приглашенных и сможет принять приглашение в личном кабинете.
          </p>

          <div class="success-details-card">
            <div class="detail-row">
              <span class="detail-label">Имя:</span>
              <span class="detail-val">{{ successResult.studentName }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Статус:</span>
              <span class="status-pill status-pill--invited">Приглашен</span>
            </div>
          </div>

          <div class="modal-footer-success">
            <button
              type="button"
              class="btn-another"
              @click="resetForm"
            >
              Пригласить еще одного
            </button>
            <button
              type="button"
              class="btn-confirm-done"
              @click="handleClose"
            >
              Готово
            </button>
          </div>
        </div>

        <!-- ТЕЛО: ФОРМА ВВОДА EMAIL -->
        <form v-else class="modal-body" @submit.prevent="handleInvite">
          <!-- Ошибка отправки -->
          <div v-if="formError" class="error-banner animate-fade-in">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ formError }}</span>
          </div>

          <!-- Поле ввода Email -->
          <div class="form-group">
            <label for="input-invite-email" class="form-label">
              Адрес электронной почты учащегося <span class="required">*</span>
            </label>
            <div class="input-with-icon">
              <svg class="input-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
              <input
                id="input-invite-email"
                v-model="email"
                type="email"
                class="form-input"
                :class="{ 'form-input--valid': isEmailValid, 'form-input--has-val': email.trim() }"
                placeholder="student@edu.local"
                required
                autofocus
                autocomplete="email"
              />
            </div>
            <p class="form-hint">
              Введите email зарегистрированного учащегося или новый адрес — система автоматически создаст предзапись.
            </p>
          </div>

          <!-- Альтернативный блок с кодом курса -->
          <div class="code-share-box">
            <div class="code-share-info">
              <span class="code-share-title">Альтернативный способ присоединения</span>
              <p class="code-share-desc">
                Учащиеся также могут самостоятельно ввести уникальный код курса на главной странице:
              </p>
            </div>
            <div class="code-share-action" @click="copyJoinCode">
              <span class="code-badge-val">{{ joinCode }}</span>
              <button
                type="button"
                class="btn-copy-mini"
                :title="isCodeCopied ? 'Скопировано!' : 'Скопировать код'"
              >
                <svg v-if="isCodeCopied" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Подвал формы -->
          <footer class="modal-footer">
            <button
              type="button"
              class="btn-cancel"
              :disabled="isSubmitting"
              @click="handleClose"
            >
              Отмена
            </button>
            <button
              id="btn-submit-invite"
              type="submit"
              class="btn-submit-invite"
              :disabled="!isEmailValid || isSubmitting"
            >
              <span v-if="isSubmitting" class="spinner-small"></span>
              <span>{{ isSubmitting ? 'Отправка...' : 'Отправить приглашение' }}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
/* Модальное окно */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(4px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  width: 100%;
  max-width: 520px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* Шапка */
.modal-header {
  padding: 20px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-border);
}

.header-title-box {
  display: flex;
  align-items: center;
  gap: 14px;
}

.header-icon-box {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-xl);
  background: rgba(79, 70, 229, 0.12);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.modal-title {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  color: var(--color-text-primary);
}

.modal-subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 3px 0 0 0;
}

.btn-close-modal {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 6px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.btn-close-modal:hover {
  background: var(--color-surface-hover);
  color: var(--color-text-primary);
}

/* Тело формы */
.modal-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.error-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(239, 68, 68, 0.1);
  color: var(--color-danger);
  border: 1px solid rgba(239, 68, 68, 0.2);
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 13px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.required {
  color: var(--color-danger);
}

.input-with-icon {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 14px;
  color: var(--color-text-secondary);
  pointer-events: none;
}

.form-input {
  width: 100%;
  padding: 12px 14px 12px 42px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-variant);
  color: var(--color-text-primary);
  font-size: 14px;
  font-family: inherit;
  outline: none;
  transition: all var(--transition-fast);
  box-sizing: border-box;
}

.form-input:focus {
  border-color: var(--color-primary);
  background: var(--color-surface);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
}

.form-input--valid {
  border-color: #10b981;
}

.form-hint {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin: 0;
  line-height: 1.4;
}

/* Блок с кодом курса */
.code-share-box {
  background: var(--color-surface-variant);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.code-share-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 200px;
}

.code-share-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--color-text-primary);
}

.code-share-desc {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin: 0;
  line-height: 1.35;
}

.code-share-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 6px 12px;
  cursor: pointer;
  transition: all var(--transition-fast);
  user-select: none;
}

.code-share-action:hover {
  border-color: var(--color-primary);
  transform: translateY(-1px);
}

.code-badge-val {
  font-size: 14px;
  font-weight: 800;
  font-family: monospace;
  letter-spacing: 1px;
  color: var(--color-primary);
}

.btn-copy-mini {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

/* Подвал */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
}

.btn-cancel {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  font-size: 14px;
  font-weight: 600;
  padding: 10px 18px;
  cursor: pointer;
  border-radius: var(--radius-md);
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-cancel:hover {
  background: var(--color-surface-hover);
  color: var(--color-text-primary);
}

.btn-submit-invite {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 22px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
  box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
}

.btn-submit-invite:hover:not(:disabled) {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

.btn-submit-invite:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
}

/* Успешное состояние */
.success-state {
  text-align: center;
  align-items: center;
  padding: 32px 24px;
}

.success-icon-badge {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-full);
  background: rgba(16, 185, 129, 0.15);
  color: #10b981;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
}

.success-heading {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 6px 0;
}

.success-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  margin: 0 0 20px 0;
  line-height: 1.5;
  max-width: 400px;
}

.success-details-card {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 14px 20px;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;
}

.detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}

.detail-label {
  color: var(--color-text-secondary);
}

.detail-val {
  font-weight: 600;
  color: var(--color-text-primary);
}

.status-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: var(--radius-full);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.status-pill--invited {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
}

.modal-footer-success {
  display: flex;
  gap: 12px;
  width: 100%;
  justify-content: flex-end;
}

.btn-another {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 600;
  padding: 10px 16px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
}

.btn-confirm-done {
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 24px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
}

.spinner-small {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Анимации */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
