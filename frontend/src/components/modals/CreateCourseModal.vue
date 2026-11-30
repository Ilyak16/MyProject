<script setup lang="ts">
/* ================================================================
   Задача 8.1: Модальное окно «Создать курс» (Преподаватель)
   Поля: Название курса, Предмет, Описание
   Интерактивный предпросмотр обложки, выбор градиента, валидация
   ================================================================ */

import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useCoursesStore, COURSE_GRADIENTS, type CourseGradient } from '@/stores/courses';
import type { ICourseWithDetails } from '@/types';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'created', course: ICourseWithDetails): void;
}>();

const coursesStore = useCoursesStore();

// Поля формы
const title = ref('');
const subject = ref('');
const description = ref('');
const chosenGradient = ref<CourseGradient>('header-grad--blue');

// Состояние интерфейса
const isSubmitting = ref(false);
const formError = ref('');
const successCourse = ref<ICourseWithDetails | null>(null);
const isCodeCopied = ref(false);

// Быстрый выбор популярных предметов
const quickSubjects = [
  'Информатика и ИТ',
  'Программирование',
  'Математика',
  'Базы данных',
  'Веб-технологии',
  'Компьютерные сети',
];

// Палитра градиентов с понятными названиями и цветами
const gradientOptions: Array<{ id: CourseGradient; name: string; hex: string }> = [
  { id: 'header-grad--blue', name: 'Синий океан', hex: '#1d72f2' },
  { id: 'header-grad--green', name: 'Изумруд', hex: '#10b981' },
  { id: 'header-grad--purple', name: 'Фиолетовый', hex: '#8b5cf6' },
  { id: 'header-grad--coral', name: 'Коралл', hex: '#f25c5c' },
  { id: 'header-grad--amber', name: 'Янтарь', hex: '#f59e0b' },
  { id: 'header-grad--teal', name: 'Морская волна', hex: '#06b6d4' },
  { id: 'header-grad--indigo', name: 'Индиго', hex: '#6366f1' },
  { id: 'header-grad--pink', name: 'Малина', hex: '#ec4899' },
];

// Валидация полей
const isTitleValid = computed(() => title.value.trim().length >= 2);
const isSubjectValid = computed(() => subject.value.trim().length >= 2);
const isFormValid = computed(() => isTitleValid.value && isSubjectValid.value);

// Сброс формы при открытии
watch(
  () => props.isOpen,
  (val) => {
    if (val) {
      resetForm();
    }
  }
);

function resetForm() {
  title.value = '';
  subject.value = '';
  description.value = '';
  chosenGradient.value = COURSE_GRADIENTS[Math.floor(Math.random() * COURSE_GRADIENTS.length)];
  formError.value = '';
  successCourse.value = null;
  isCodeCopied.value = false;
  isSubmitting.value = false;
}

function selectQuickSubject(sub: string) {
  subject.value = sub;
}

async function handleSubmit() {
  if (!isFormValid.value || isSubmitting.value) {
    if (!title.value.trim()) {
      formError.value = 'Пожалуйста, укажите название курса';
    } else if (!subject.value.trim()) {
      formError.value = 'Пожалуйста, укажите предмет курса';
    }
    return;
  }

  isSubmitting.value = true;
  formError.value = '';

  try {
    const created = await coursesStore.createCourse(
      {
        title: title.value.trim(),
        subject: subject.value.trim(),
        description: description.value.trim() || undefined,
      },
      chosenGradient.value
    );

    successCourse.value = created;
    emit('created', created);

    // Даем возможность скопировать код или сразу закрыть
    setTimeout(() => {
      if (!isCodeCopied.value && props.isOpen) {
        emit('close');
      }
    }, 1800);
  } catch (err: any) {
    formError.value = err.message || 'Не удалось создать курс. Пожалуйста, попробуйте снова';
  } finally {
    isSubmitting.value = false;
  }
}

async function copyJoinCode(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    isCodeCopied.value = true;
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  } catch {
    // Резервный метод копирования
    const input = document.createElement('input');
    input.value = code;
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

function handleBackdropClick(e: MouseEvent) {
  if (e.target === e.currentTarget && !isSubmitting.value) {
    emit('close');
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (!props.isOpen) return;
  if (e.key === 'Escape' && !isSubmitting.value) {
    emit('close');
  } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    handleSubmit();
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
      aria-labelledby="create-course-modal-title"
    >
      <div class="modal-card">
        <!-- Шапка модального окна -->
        <div class="modal-header">
          <div class="modal-title-group">
            <div class="modal-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
                <line x1="12" y1="7" x2="12" y2="13"/>
                <line x1="9" y1="10" x2="15" y2="10"/>
              </svg>
            </div>
            <div>
              <h2 id="create-course-modal-title" class="modal-title">Создать курс</h2>
              <p class="modal-subtitle">Параметры нового учебного курса (Преподаватель)</p>
            </div>
          </div>

          <button
            id="close-create-course-modal"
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

        <!-- Экран успеха после создания курса -->
        <div v-if="successCourse" class="modal-body modal-body--success animate-scale-in">
          <div class="success-icon-wrap">
            <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          </div>

          <h3 class="success-title">Курс успешно создан!</h3>
          <p class="success-desc">
            Курс <strong>«{{ successCourse.title }}»</strong> добавлен в вашу панель преподавателя.
          </p>

          <!-- Блок кода курса для отправки учащимся -->
          <div class="join-code-box">
            <div class="join-code-label">Уникальный код для учащихся:</div>
            <div class="join-code-value">
              <span>{{ successCourse.join_code }}</span>
              <button
                type="button"
                id="copy-created-code-btn"
                class="btn-copy-code"
                :class="{ 'btn-copy-code--copied': isCodeCopied }"
                @click="copyJoinCode(successCourse.join_code)"
                :title="isCodeCopied ? 'Скопировано!' : 'Скопировать код'"
              >
                <svg v-if="!isCodeCopied" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>{{ isCodeCopied ? 'Скопировано!' : 'Копировать' }}</span>
              </button>
            </div>
            <div class="join-code-hint">Учащиеся смогут присоединиться к курсу по этому коду</div>
          </div>

          <div class="modal-actions modal-actions--center">
            <button
              type="button"
              id="finish-course-creation-btn"
              class="btn-primary-finish"
              @click="emit('close')"
            >
              Перейти к курсам
            </button>
          </div>
        </div>

        <!-- Основное тело модального окна (Форма) -->
        <div v-else class="modal-body">
          <!-- Интерактивный мини-предпросмотр шапки карточки -->
          <div class="live-preview-wrap">
            <div class="preview-label">
              <span>Предпросмотр карточки курса</span>
              <span class="preview-badge">Живой вид</span>
            </div>
            <div class="mini-card-header" :class="chosenGradient">
              <div class="mini-header-content">
                <span class="mini-subject">{{ subject.trim() || 'ПРЕДМЕТ КУРСА' }}</span>
                <h4 class="mini-title">{{ title.trim() || 'Название нового курса' }}</h4>
              </div>
              <span class="mini-code-badge" title="Код будет сгенерирован автоматически">
                ●●●●●●●
              </span>
            </div>
          </div>

          <!-- Форма создания курса -->
          <form @submit.prevent="handleSubmit" class="modal-form">
            <!-- Поле: Название курса -->
            <div class="form-field">
              <div class="field-label-group">
                <label for="course-title-input" class="form-label">
                  Название курса <span class="required-star">*</span>
                </label>
                <span class="char-count" :class="{ 'char-count--warn': title.length > 80 }">
                  {{ title.length }}/100
                </span>
              </div>
              <input
                id="course-title-input"
                v-model="title"
                type="text"
                class="form-input"
                :class="{ 'form-input--valid': isTitleValid && title.length > 0 }"
                placeholder="например: Веб-разработка на Vue 3"
                maxlength="100"
                required
                autofocus
                autocomplete="off"
              />
            </div>

            <!-- Поле: Предмет -->
            <div class="form-field">
              <div class="field-label-group">
                <label for="course-subject-input" class="form-label">
                  Предмет <span class="required-star">*</span>
                </label>
                <span class="char-count" :class="{ 'char-count--warn': subject.length > 60 }">
                  {{ subject.length }}/80
                </span>
              </div>
              <input
                id="course-subject-input"
                v-model="subject"
                type="text"
                class="form-input"
                :class="{ 'form-input--valid': isSubjectValid && subject.length > 0 }"
                placeholder="например: Информатика и ИТ"
                maxlength="80"
                required
                autocomplete="off"
              />

              <!-- Быстрые теги предметов -->
              <div class="quick-tags">
                <button
                  v-for="sub in quickSubjects"
                  :key="sub"
                  type="button"
                  class="quick-tag-btn"
                  :class="{ 'quick-tag-btn--active': subject === sub }"
                  @click="selectQuickSubject(sub)"
                >
                  {{ sub }}
                </button>
              </div>
            </div>

            <!-- Поле: Описание курса -->
            <div class="form-field">
              <div class="field-label-group">
                <label for="course-desc-input" class="form-label">
                  Описание курса <span class="optional-tag">(необязательно)</span>
                </label>
                <span class="char-count">
                  {{ description.length }}/500
                </span>
              </div>
              <textarea
                id="course-desc-input"
                v-model="description"
                class="form-textarea"
                rows="3"
                maxlength="500"
                placeholder="Краткое описание программы курса, цели обучения, требования к студентам..."
              ></textarea>
            </div>

            <!-- Выбор темы / обложки карточки -->
            <div class="form-field">
              <label class="form-label">Цветовая тема обложки</label>
              <div class="gradient-palette">
                <button
                  v-for="opt in gradientOptions"
                  :key="opt.id"
                  type="button"
                  class="palette-item"
                  :class="[opt.id, { 'palette-item--selected': chosenGradient === opt.id }]"
                  :title="opt.name"
                  @click="chosenGradient = opt.id"
                >
                  <svg
                    v-if="chosenGradient === opt.id"
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#ffffff"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </button>
              </div>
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
                id="cancel-create-course-btn"
                class="btn-cancel"
                @click="emit('close')"
                :disabled="isSubmitting"
              >
                Отмена
              </button>

              <button
                type="submit"
                id="submit-create-course-btn"
                class="btn-confirm btn-confirm--primary"
                :disabled="!isFormValid || isSubmitting"
              >
                <svg v-if="isSubmitting" class="spinner" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                <span>{{ isSubmitting ? 'Создание курса...' : 'Создать курс' }}</span>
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
  overflow-y: auto;
}

.modal-card {
  width: 100%;
  max-width: 540px;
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
  background: var(--color-primary-light);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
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

/* Предпросмотр карточки */
.live-preview-wrap {
  margin-bottom: 20px;
}

.preview-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--color-text-muted);
  margin-bottom: 8px;
}

.preview-badge {
  background: var(--color-primary-light);
  color: var(--color-primary);
  padding: 2px 6px;
  border-radius: var(--radius-sm);
  font-size: 10px;
}

.mini-card-header {
  border-radius: var(--radius-lg);
  padding: 16px 18px;
  color: #ffffff;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  min-height: 85px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  transition: background 300ms ease;
}

.mini-header-content {
  flex: 1;
  padding-right: 12px;
}

.mini-subject {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  opacity: 0.9;
  display: block;
  margin-bottom: 4px;
}

.mini-title {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mini-code-badge {
  font-size: 11px;
  font-weight: 700;
  font-family: monospace;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(4px);
  letter-spacing: 1px;
}

/* Поля формы */
.form-field {
  margin-bottom: 18px;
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

.optional-tag {
  font-size: 11px;
  font-weight: 400;
  color: var(--color-text-muted);
}

.char-count {
  font-size: 11px;
  color: var(--color-text-muted);
  font-family: monospace;
}

.char-count--warn {
  color: var(--color-coral);
  font-weight: 600;
}

.form-input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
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

.form-input--valid {
  border-color: rgba(16, 185, 129, 0.4);
}

.form-textarea {
  width: 100%;
  padding: 10px 14px;
  font-size: 13px;
  font-family: inherit;
  color: var(--color-text-primary);
  background: var(--color-surface);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-lg);
  outline: none;
  resize: vertical;
  min-height: 72px;
  transition: all var(--transition-fast);
}

.form-textarea:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(29, 114, 242, 0.15);
}

/* Быстрые теги предметов */
.quick-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.quick-tag-btn {
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 500;
  font-family: inherit;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-background);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.quick-tag-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
  background: var(--color-surface);
}

.quick-tag-btn--active {
  background: var(--color-primary-light);
  border-color: var(--color-primary);
  color: var(--color-primary);
  font-weight: 600;
}

/* Палитра градиентов */
.gradient-palette {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 4px 0;
}

.palette-item {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-full);
  border: 2px solid transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition-fast);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.palette-item:hover {
  transform: scale(1.12);
}

.palette-item--selected {
  transform: scale(1.15);
  border-color: var(--color-surface);
  outline: 2px solid var(--color-primary);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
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

/* Кнопки действий */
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

.btn-confirm--primary {
  background: var(--color-primary);
  box-shadow: 0 4px 14px rgba(29, 114, 242, 0.3);
}

.btn-confirm--primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(29, 114, 242, 0.4);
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

.join-code-box {
  background: var(--color-background);
  border: 1.5px dashed var(--color-border);
  border-radius: var(--radius-xl);
  padding: 16px 20px;
  margin-bottom: 24px;
  text-align: center;
}

.join-code-label {
  font-size: 12px;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-weight: 600;
  margin-bottom: 8px;
}

.join-code-value {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.join-code-value span {
  font-size: 26px;
  font-weight: 800;
  font-family: monospace;
  letter-spacing: 2px;
  color: var(--color-primary);
}

.btn-copy-code {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-copy-code:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.btn-copy-code--copied {
  background: var(--color-teal-light) !important;
  color: var(--color-teal) !important;
  border-color: var(--color-teal) !important;
}

.join-code-hint {
  font-size: 11px;
  color: var(--color-text-muted);
  margin-top: 8px;
}

.btn-primary-finish {
  padding: 12px 28px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-lg);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-primary-finish:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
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
