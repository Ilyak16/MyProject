<script setup lang="ts">
/* ================================================================
   Задача 10.2: Модуль «Моя работа» (StudentSubmissionCard)
   - Статус: «Назначено», «Сдано», «Проверено» (с опозданием)
   - Поле текстового ответа, загрузка файлов и добавление ссылок
   - Кнопка «Сдать задание» / «Отменить отправку»
   - Отображение выставленного балла и рецензии преподавателя
   ================================================================ */

import { ref, computed, watch } from 'vue';
import type {
  IAssignmentWithDetails,
  ISubmissionDetails,
  ICreateSubmissionFileDto,
} from '@/types';

const props = defineProps<{
  assignment: IAssignmentWithDetails;
  submission: ISubmissionDetails | null;
  loading?: boolean;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (
    e: 'submit',
    payload: { text: string; files: File[]; attachments: ICreateSubmissionFileDto[] }
  ): void;
  (e: 'unsubmit'): void;
}>();

// Поля ввода
const textAnswer = ref('');
const attachedFiles = ref<File[]>([]);
const attachedLinks = ref<ICreateSubmissionFileDto[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);

// Мини-окно добавления ссылки
const showLinkInput = ref(false);
const linkUrl = ref('');
const linkTitle = ref('');

// Инициализация при изменении сданной работы
watch(
  () => props.submission,
  (sub) => {
    if (sub) {
      textAnswer.value = sub.text_answer || '';
    } else {
      textAnswer.value = '';
      attachedFiles.value = [];
      attachedLinks.value = [];
    }
  },
  { immediate: true }
);

// Текущий статус выполнения
const currentStatus = computed<'assigned' | 'submitted' | 'graded'>(() => {
  if (!props.submission) return 'assigned';
  if (props.submission.status === 'graded') return 'graded';
  return 'submitted';
});

// Проверка дедлайна
const isDeadlinePassed = computed(() => {
  if (!props.assignment.deadline) return false;
  return new Date(props.assignment.deadline).getTime() < Date.now();
});

// Можно ли отправить работу
const canSubmit = computed(() => {
  const hasText = textAnswer.value.trim().length > 0;
  const hasFiles = attachedFiles.value.length > 0 || attachedLinks.value.length > 0;
  return (hasText || hasFiles) && !props.loading;
});

// Форматирование даты
function formatDateTime(isoString?: string): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString || '';
  }
}

// Работа с локальными файлами
function triggerFileInput() {
  fileInputRef.value?.click();
}

function handleFilesSelected(event: Event) {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files.length > 0) {
    const files = Array.from(target.files);
    attachedFiles.value.push(...files);
    target.value = '';
  }
}

function removeFile(index: number) {
  attachedFiles.value.splice(index, 1);
}

// Работа со ссылками
function addLink() {
  let url = linkUrl.value.trim();
  if (!url) return;

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}`;
  }

  const title = linkTitle.value.trim() || url;
  attachedLinks.value.push({
    file_name: title,
    file_url: url,
  });

  showLinkInput.value = false;
  linkUrl.value = '';
  linkTitle.value = '';
}

function removeLink(index: number) {
  attachedLinks.value.splice(index, 1);
}

// Отправка решения
function handleSubmit() {
  if (!canSubmit.value) return;

  emit('submit', {
    text: textAnswer.value.trim(),
    files: attachedFiles.value,
    attachments: attachedLinks.value,
  });
}

// Отмена отправки для редактирования
function handleUnsubmit() {
  if (confirm('Отменить отправку задания? Вы сможете внести изменения и сдать работу заново.')) {
    emit('unsubmit');
  }
}
</script>

<template>
  <div class="submission-card" :class="`submission-card--${currentStatus}`">
    <!-- Скрытый инпут для выбора файлов решения -->
    <input
      ref="fileInputRef"
      type="file"
      multiple
      class="hidden-file-input"
      @change="handleFilesSelected"
    />

    <!-- ШАПКА КАРТОЧКИ: ЗАГОЛОВОК И СТАТУС -->
    <div class="card-header">
      <div class="header-title-box">
        <h3 class="header-title">Моя работа</h3>
      </div>

      <!-- Бейдж статуса работы -->
      <div class="status-badge-wrap">
        <!-- 1. Проверено -->
        <span
          v-if="currentStatus === 'graded'"
          class="badge badge--graded"
          title="Работа проверена преподавателем"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          <span>Проверено</span>
        </span>

        <!-- 2. Сдано (с опозданием или вовремя) -->
        <span
          v-else-if="currentStatus === 'submitted'"
          class="badge"
          :class="submission?.is_late ? 'badge--late' : 'badge--submitted'"
          :title="submission?.is_late ? 'Сдано с нарушением срока сдачи' : 'Сдано в срок'"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          <span>{{ submission?.is_late ? 'Сдано с опозданием' : 'Сдано' }}</span>
        </span>

        <!-- 3. Назначено -->
        <span
          v-else
          class="badge"
          :class="isDeadlinePassed ? 'badge--overdue' : 'badge--assigned'"
        >
          <span>{{ isDeadlinePassed ? 'Просрочено' : 'Назначено' }}</span>
        </span>
      </div>
    </div>

    <!-- ТЕЛО КАРТОЧКИ -->
    <div class="card-body">
      <!-- 1. СОСТОЯНИЕ: ПРОВЕРЕНО (GRADED) -->
      <div v-if="currentStatus === 'graded' && submission" class="graded-view animate-fade-in">
        <!-- Крупная плашка с оценкой -->
        <div class="score-display-card">
          <div class="score-circle">
            <span class="score-number">{{ submission.score ?? 0 }}</span>
            <span class="score-divider">/</span>
            <span class="score-max">{{ assignment.max_score }}</span>
          </div>
          <div class="score-meta-text">
            <span class="score-caption">Итоговая оценка</span>
            <span class="score-percent">
              {{ Math.round(((submission.score || 0) / assignment.max_score) * 100) }}% выполнения
            </span>
          </div>
        </div>

        <!-- Комментарий / Рецензия преподавателя -->
        <div v-if="submission.teacher_comment" class="teacher-feedback-box">
          <div class="feedback-header">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span class="feedback-title">Рецензия преподавателя</span>
          </div>
          <p class="feedback-text">{{ submission.teacher_comment }}</p>
        </div>

        <!-- Детали отправленного ответа -->
        <div class="graded-work-summary">
          <span class="summary-label">Сдано {{ formatDateTime(submission.submitted_at) }}:</span>
          <p v-if="submission.text_answer" class="summary-text">{{ submission.text_answer }}</p>

          <!-- Прикрепленные файлы -->
          <div v-if="submission.files && submission.files.length > 0" class="submitted-files-grid">
            <a
              v-for="file in submission.files"
              :key="file.id"
              :href="file.file_url"
              target="_blank"
              rel="noopener noreferrer"
              class="submitted-file-item"
              :title="file.file_name"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <span class="file-title">{{ file.file_name }}</span>
            </a>
          </div>
        </div>
      </div>

      <!-- 2. СОСТОЯНИЕ: СДАНО (SUBMITTED - ОЖИДАЕТ ПРОВЕРКИ) -->
      <div v-else-if="currentStatus === 'submitted' && submission" class="submitted-view animate-fade-in">
        <div class="submitted-banner">
          <div class="banner-check-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <div class="banner-texts">
            <span class="banner-main-text">Работа отправлена на проверку</span>
            <span class="banner-time-text">
              Время сдачи: {{ formatDateTime(submission.submitted_at) }}
            </span>
          </div>
        </div>

        <!-- Текстовый ответ -->
        <div v-if="submission.text_answer" class="submitted-content-box">
          <span class="content-box-label">Ваш текстовый ответ:</span>
          <p class="submitted-text-content">{{ submission.text_answer }}</p>
        </div>

        <!-- Прикрепленные файлы -->
        <div v-if="submission.files && submission.files.length > 0" class="submitted-files-section">
          <span class="content-box-label">Прикрепленные файлы:</span>
          <div class="submitted-files-grid">
            <a
              v-for="file in submission.files"
              :key="file.id"
              :href="file.file_url"
              target="_blank"
              rel="noopener noreferrer"
              class="submitted-file-item"
              :title="file.file_name"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <span class="file-title">{{ file.file_name }}</span>
            </a>
          </div>
        </div>

        <!-- Кнопка «Отменить отправку» для внесения правок -->
        <button
          type="button"
          id="btn-unsubmit-work"
          class="btn-unsubmit"
          :disabled="loading"
          @click="handleUnsubmit"
        >
          Отменить отправку
        </button>
      </div>

      <!-- 3. СОСТОЯНИЕ: НАЗНАЧЕНО (ASSIGNED - ФОРМА СДАЧИ) -->
      <div v-else class="assign-form-view">
        <!-- Поле текстового ответа -->
        <div class="form-group">
          <label for="submission-text-answer" class="form-label">
            Текстовый ответ на задание
          </label>
          <textarea
            id="submission-text-answer"
            v-model="textAnswer"
            class="form-textarea"
            rows="4"
            placeholder="Введите решение, ссылку на внешний проект или пояснительную записку к работе..."
          ></textarea>
        </div>

        <!-- Список прикрепленных файлов и ссылок -->
        <div
          v-if="attachedFiles.length > 0 || attachedLinks.length > 0"
          class="submission-attachments-list"
        >
          <!-- Файлы -->
          <div
            v-for="(file, idx) in attachedFiles"
            :key="`file-${idx}`"
            class="att-chip file-chip"
          >
            <svg class="att-icon" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
            <span class="att-name" :title="file.name">{{ file.name }}</span>
            <span class="att-size">({{ Math.round(file.size / 1024) }} КБ)</span>
            <button
              type="button"
              class="btn-remove-att"
              @click="removeFile(idx)"
              title="Удалить"
            >
              ×
            </button>
          </div>

          <!-- Ссылки -->
          <div
            v-for="(link, idx) in attachedLinks"
            :key="`link-${idx}`"
            class="att-chip link-chip"
          >
            <svg class="att-icon" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="2" y1="12" x2="22" y2="12"/>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
            </svg>
            <span class="att-name" :title="link.file_url">{{ link.file_name }}</span>
            <button
              type="button"
              class="btn-remove-att"
              @click="removeLink(idx)"
              title="Удалить"
            >
              ×
            </button>
          </div>
        </div>

        <!-- Встроенный блок добавления ссылки -->
        <div v-if="showLinkInput" class="inline-link-box animate-fade-in">
          <input
            v-model="linkUrl"
            type="url"
            class="input-link"
            placeholder="Вставьте ссылку на репозиторий или документ..."
            @keyup.enter="addLink"
          />
          <input
            v-model="linkTitle"
            type="text"
            class="input-link"
            placeholder="Название ссылки (необязательно)..."
            @keyup.enter="addLink"
          />
          <div class="link-actions">
            <button type="button" class="btn-cancel-link" @click="showLinkInput = false">
              Отмена
            </button>
            <button
              type="button"
              class="btn-confirm-link"
              :disabled="!linkUrl.trim()"
              @click="addLink"
            >
              Прикрепить
            </button>
          </div>
        </div>

        <!-- Кнопки добавления материалов -->
        <div class="attach-buttons-row">
          <button
            type="button"
            id="btn-add-submission-file"
            class="btn-attach"
            @click="triggerFileInput"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
            </svg>
            <span>+ Добавить файл</span>
          </button>

          <button
            type="button"
            id="btn-add-submission-link"
            class="btn-attach"
            @click="showLinkInput = true"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
            </svg>
            <span>+ Ссылка</span>
          </button>
        </div>

        <!-- Главная кнопка «Сдать задание» -->
        <button
          type="button"
          id="btn-submit-work"
          class="btn-submit-work"
          :disabled="!canSubmit || loading"
          @click="handleSubmit"
        >
          <span v-if="loading" class="spinner-small"></span>
          <span>{{ loading ? 'Отправка...' : 'Сдать задание' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.submission-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  gap: 18px;
  transition: all var(--transition-normal);
}

.hidden-file-input {
  display: none;
}

/* Шапка */
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 16px;
  flex-wrap: wrap;
  gap: 10px;
}

.header-title {
  font-size: 18px;
  font-weight: 800;
  margin: 0;
  color: var(--color-text-primary);
}

/* Бейджи статуса */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: var(--radius-full);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.badge--assigned {
  background: var(--color-surface-variant);
  color: var(--color-text-secondary);
}

.badge--overdue {
  background: rgba(239, 68, 68, 0.15);
  color: #ef4444;
}

.badge--submitted {
  background: rgba(59, 130, 246, 0.15);
  color: #2563eb;
}

.badge--late {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
}

.badge--graded {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
}

/* Тело */
.card-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Состояние: Проверено (Graded) */
.graded-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.score-display-card {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(6, 182, 212, 0.12));
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: var(--radius-xl);
  padding: 18px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.score-circle {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.score-number {
  font-size: 32px;
  font-weight: 800;
  color: #059669;
  line-height: 1;
}

.score-divider {
  font-size: 20px;
  color: var(--color-text-secondary);
  margin: 0 2px;
}

.score-max {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-secondary);
}

.score-meta-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.score-caption {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-text-secondary);
  letter-spacing: 0.5px;
}

.score-percent {
  font-size: 13px;
  font-weight: 600;
  color: #059669;
}

.teacher-feedback-box {
  background: var(--color-surface-variant);
  border-left: 4px solid var(--color-primary);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.feedback-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--color-primary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.feedback-text {
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-primary);
  margin: 0;
}

.graded-work-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid var(--color-border);
  padding-top: 14px;
}

.summary-label {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.summary-text {
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-primary);
  margin: 0;
  background: var(--color-surface-variant);
  padding: 10px 12px;
  border-radius: var(--radius-md);
}

/* Состояние: Сдано (Submitted) */
.submitted-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.submitted-banner {
  background: rgba(59, 130, 246, 0.1);
  border: 1px solid rgba(59, 130, 246, 0.25);
  border-radius: var(--radius-xl);
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 14px;
}

.banner-check-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background: #3b82f6;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.banner-texts {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.banner-main-text {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.banner-time-text {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.submitted-content-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.content-box-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.submitted-text-content {
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-primary);
  background: var(--color-surface-variant);
  padding: 12px 14px;
  border-radius: var(--radius-md);
  margin: 0;
}

.submitted-files-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.submitted-file-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  padding: 8px 12px;
  border-radius: var(--radius-md);
  text-decoration: none;
  color: var(--color-primary);
  font-size: 13px;
  font-weight: 500;
  transition: all var(--transition-fast);
}

.submitted-file-item:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
}

.file-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.btn-unsubmit {
  width: 100%;
  padding: 10px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 600;
  border-radius: var(--radius-lg);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-unsubmit:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.08);
  border-color: var(--color-danger);
  color: var(--color-danger);
}

/* Состояние: Форма сдачи */
.assign-form-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.form-textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-variant);
  color: var(--color-text-primary);
  font-size: 13px;
  font-family: inherit;
  line-height: 1.5;
  outline: none;
  resize: vertical;
  box-sizing: border-box;
  transition: all var(--transition-fast);
}

.form-textarea:focus {
  border-color: var(--color-primary);
  background: var(--color-surface);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
}

/* Прикрепленные чипы */
.submission-attachments-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.att-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  font-size: 12px;
}

.file-chip {
  border-left: 3px solid #3b82f6;
}

.link-chip {
  border-left: 3px solid #10b981;
}

.att-icon {
  color: var(--color-text-secondary);
  flex-shrink: 0;
}

.att-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  color: var(--color-text-primary);
}

.att-size {
  color: var(--color-text-secondary);
  font-size: 11px;
}

.btn-remove-att {
  background: transparent;
  border: none;
  font-size: 16px;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 0 4px;
}

.btn-remove-att:hover {
  color: var(--color-danger);
}

/* Инлайн-ссылка */
.inline-link-box {
  background: var(--color-surface-variant);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.input-link {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}

.link-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.btn-cancel-link {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  font-size: 12px;
  cursor: pointer;
  padding: 4px 8px;
}

.btn-confirm-link {
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  border-radius: var(--radius-md);
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  cursor: pointer;
}

.btn-confirm-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Кнопки прикрепления */
.attach-buttons-row {
  display: flex;
  gap: 10px;
}

.btn-attach {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--color-surface-variant);
  border: 1px dashed var(--color-border);
  padding: 8px 12px;
  border-radius: var(--radius-lg);
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-attach:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

/* Главная кнопка сдачи */
.btn-submit-work {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 700;
  padding: 12px 24px;
  border-radius: var(--radius-xl);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
  box-shadow: 0 4px 14px rgba(79, 70, 229, 0.3);
}

.btn-submit-work:hover:not(:disabled) {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

.btn-submit-work:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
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
</style>
