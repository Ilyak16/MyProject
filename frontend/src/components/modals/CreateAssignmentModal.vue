<script setup lang="ts">
/* ================================================================
   Задача 10.1: Модальное окно создания задания (CreateAssignmentModal)
   Поля: Название, Инструкция, Максимальный балл, Дедлайн,
   загрузка файлов и добавление внешних ссылок.
   ================================================================ */

import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useAssignmentsStore } from '@/stores/assignments';
import type { IAssignmentWithDetails, ICreateAssignmentAttachmentDto } from '@/types';

const props = defineProps<{
  isOpen: boolean;
  courseId: number;
  courseTitle: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'created', assignment: IAssignmentWithDetails): void;
}>();

const assignmentsStore = useAssignmentsStore();

// Поля формы
const title = ref('');
const description = ref('');
const maxScore = ref(100);
const hasDeadline = ref(true);
const deadlineDate = ref('');
const fileInputRef = ref<HTMLInputElement | null>(null);

// Прикрепленные файлы и ссылки
const attachedFiles = ref<File[]>([]);
const attachedLinks = ref<ICreateAssignmentAttachmentDto[]>([]);

// Мини-окно добавления ссылки
const showLinkInput = ref(false);
const linkUrl = ref('');
const linkTitle = ref('');

// Состояния отправки
const isSubmitting = ref(false);
const formError = ref('');

// Инициализация дедлайна по умолчанию (через 7 дней в 23:59)
function getDefaultDeadline(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(23, 59, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function setQuickDeadline(days: number) {
  hasDeadline.value = true;
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  deadlineDate.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function resetForm() {
  title.value = '';
  description.value = '';
  maxScore.value = 100;
  hasDeadline.value = true;
  deadlineDate.value = getDefaultDeadline();
  attachedFiles.value = [];
  attachedLinks.value = [];
  showLinkInput.value = false;
  linkUrl.value = '';
  linkTitle.value = '';
  formError.value = '';
  isSubmitting.value = false;
}

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      resetForm();
    }
  }
);

// Валидация
const isTitleValid = computed(() => title.value.trim().length >= 2);
const isScoreValid = computed(() => maxScore.value > 0 && maxScore.value <= 1000);
const isFormValid = computed(() => isTitleValid.value && isScoreValid.value);

// Работа с файлами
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

  const name = linkTitle.value.trim() || url;
  attachedLinks.value.push({
    file_name: name,
    file_url: url,
  });

  showLinkInput.value = false;
  linkUrl.value = '';
  linkTitle.value = '';
}

function removeLink(index: number) {
  attachedLinks.value.splice(index, 1);
}

// Отправка задания
async function handleSubmit() {
  if (!isFormValid.value || isSubmitting.value) return;

  isSubmitting.value = true;
  formError.value = '';

  let finalDeadline: string | null = null;
  if (hasDeadline.value && deadlineDate.value) {
    finalDeadline = new Date(deadlineDate.value).toISOString();
  }

  try {
    const created = await assignmentsStore.createAssignment(
      props.courseId,
      {
        title: title.value.trim(),
        description: description.value.trim() || undefined,
        max_score: maxScore.value,
        deadline: finalDeadline,
        attachments: attachedLinks.value,
      },
      attachedFiles.value
    );

    emit('created', created);
    handleClose();
  } catch (err: any) {
    formError.value = err.message || 'Ошибка создания учебного задания';
  } finally {
    isSubmitting.value = false;
  }
}

function handleClose() {
  emit('close');
}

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
      aria-labelledby="create-assignment-title"
    >
      <div class="modal-card animate-scale-in" @click.stop>
        <!-- Скрытый input для выбора файлов -->
        <input
          ref="fileInputRef"
          type="file"
          multiple
          class="hidden-file-input"
          @change="handleFilesSelected"
        />

        <!-- Шапка окна -->
        <header class="modal-header">
          <div class="header-title-box">
            <div class="header-icon-box">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="12" y1="18" x2="12" y2="12"/>
                <line x1="9" y1="15" x2="15" y2="15"/>
              </svg>
            </div>
            <div>
              <h2 id="create-assignment-title" class="modal-title">
                Создать учебное задание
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

        <!-- Тело формы -->
        <form class="modal-body" @submit.prevent="handleSubmit">
          <!-- Ошибка отправки -->
          <div v-if="formError" class="error-banner animate-fade-in">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ formError }}</span>
          </div>

          <!-- Название задания -->
          <div class="form-group">
            <label for="input-assignment-title" class="form-label">
              Название задания <span class="required">*</span>
            </label>
            <input
              id="input-assignment-title"
              v-model="title"
              type="text"
              class="form-input"
              placeholder="Например: Практическая работа №1: Компоненты Vue 3"
              required
              autofocus
            />
          </div>

          <!-- Описание / Инструкция -->
          <div class="form-group">
            <label for="input-assignment-desc" class="form-label">
              Инструкция и описание задания
            </label>
            <textarea
              id="input-assignment-desc"
              v-model="description"
              class="form-textarea"
              rows="4"
              placeholder="Опишите требования к выполнению, критерии оценивания или порядок отправки работы..."
            ></textarea>
          </div>

          <!-- Две колонки: Максимальный балл и Дедлайн -->
          <div class="form-row-cols">
            <!-- Максимальный балл -->
            <div class="form-group">
              <label for="input-assignment-score" class="form-label">
                Максимальный балл <span class="required">*</span>
              </label>
              <div class="score-input-wrap">
                <input
                  id="input-assignment-score"
                  v-model.number="maxScore"
                  type="number"
                  min="1"
                  max="1000"
                  class="form-input score-input"
                  required
                />
                <div class="quick-score-pills">
                  <button
                    type="button"
                    class="score-pill"
                    :class="{ 'score-pill--active': maxScore === 100 }"
                    @click="maxScore = 100"
                  >
                    100
                  </button>
                  <button
                    type="button"
                    class="score-pill"
                    :class="{ 'score-pill--active': maxScore === 50 }"
                    @click="maxScore = 50"
                  >
                    50
                  </button>
                  <button
                    type="button"
                    class="score-pill"
                    :class="{ 'score-pill--active': maxScore === 10 }"
                    @click="maxScore = 10"
                  >
                    10
                  </button>
                </div>
              </div>
            </div>

            <!-- Срок сдачи (Дедлайн) -->
            <div class="form-group">
              <div class="deadline-label-row">
                <label for="input-assignment-deadline" class="form-label">
                  Срок сдачи (Дедлайн)
                </label>
                <label class="no-deadline-toggle">
                  <input
                    type="checkbox"
                    v-model="hasDeadline"
                    class="custom-checkbox"
                  />
                  <span>Есть дедлайн</span>
                </label>
              </div>

              <div v-if="hasDeadline" class="deadline-input-group animate-fade-in">
                <input
                  id="input-assignment-deadline"
                  v-model="deadlineDate"
                  type="datetime-local"
                  class="form-input"
                  required
                />
                <div class="quick-deadline-shortcuts">
                  <button
                    type="button"
                    class="quick-date-btn"
                    @click="setQuickDeadline(1)"
                  >
                    Завтра (23:59)
                  </button>
                  <button
                    type="button"
                    class="quick-date-btn"
                    @click="setQuickDeadline(7)"
                  >
                    Через неделю
                  </button>
                </div>
              </div>
              <div v-else class="no-deadline-notice">
                <span>Задание без ограничения по сроку сдачи</span>
              </div>
            </div>
          </div>

          <!-- Прикрепленные материалы (файлы и ссылки) -->
          <div class="attachments-section">
            <span class="form-label">Материалы задания</span>

            <!-- Список уже прикрепленных элементов -->
            <div
              v-if="attachedFiles.length > 0 || attachedLinks.length > 0"
              class="attached-items-list"
            >
              <!-- Файлы -->
              <div
                v-for="(file, idx) in attachedFiles"
                :key="`file-${idx}`"
                class="attachment-chip file-chip"
              >
                <svg class="chip-icon" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                <span class="chip-title" :title="file.name">{{ file.name }}</span>
                <span class="chip-size">({{ Math.round(file.size / 1024) }} КБ)</span>
                <button
                  type="button"
                  class="btn-remove-chip"
                  @click="removeFile(idx)"
                  title="Удалить файл"
                >
                  ×
                </button>
              </div>

              <!-- Ссылки -->
              <div
                v-for="(link, idx) in attachedLinks"
                :key="`link-${idx}`"
                class="attachment-chip link-chip"
              >
                <svg class="chip-icon" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
                <span class="chip-title" :title="link.file_url">{{ link.file_name }}</span>
                <button
                  type="button"
                  class="btn-remove-chip"
                  @click="removeLink(idx)"
                  title="Удалить ссылку"
                >
                  ×
                </button>
              </div>
            </div>

            <!-- Встроенный диалог добавления ссылки -->
            <div v-if="showLinkInput" class="inline-link-input-box animate-fade-in">
              <input
                v-model="linkUrl"
                type="url"
                class="input-link"
                placeholder="Вставьте URL ссылки (например, https://example.com)..."
                @keyup.enter="addLink"
              />
              <input
                v-model="linkTitle"
                type="text"
                class="input-link"
                placeholder="Название ссылки (необязательно)..."
                @keyup.enter="addLink"
              />
              <div class="link-buttons-row">
                <button type="button" class="btn-cancel-link" @click="showLinkInput = false">
                  Отмена
                </button>
                <button
                  type="button"
                  class="btn-confirm-link"
                  :disabled="!linkUrl.trim()"
                  @click="addLink"
                >
                  Добавить ссылку
                </button>
              </div>
            </div>

            <!-- Кнопки добавления файлов/ссылок -->
            <div class="attachment-actions-row">
              <button
                type="button"
                class="btn-attach-action"
                @click="triggerFileInput"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                </svg>
                <span>Загрузить файл</span>
              </button>

              <button
                type="button"
                class="btn-attach-action"
                @click="showLinkInput = true"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
                <span>Ссылка</span>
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
              id="btn-submit-create-assignment"
              type="submit"
              class="btn-submit"
              :disabled="!isFormValid || isSubmitting"
            >
              <span v-if="isSubmitting" class="spinner-small"></span>
              <span>{{ isSubmitting ? 'Публикация...' : 'Опубликовать задание' }}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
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
  max-width: 620px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  display: flex;
  flex-direction: column;
}

.hidden-file-input {
  display: none;
}

/* Шапка */
.modal-header {
  padding: 20px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  background: var(--color-surface);
  z-index: 2;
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

/* Тело */
.modal-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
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

.form-input {
  width: 100%;
  padding: 10px 14px;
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

.form-textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-variant);
  color: var(--color-text-primary);
  font-size: 14px;
  font-family: inherit;
  outline: none;
  resize: vertical;
  line-height: 1.5;
  box-sizing: border-box;
  transition: all var(--transition-fast);
}

.form-textarea:focus {
  border-color: var(--color-primary);
  background: var(--color-surface);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
}

/* Колонки */
.form-row-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.score-input-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.quick-score-pills {
  display: flex;
  gap: 6px;
}

.score-pill {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.score-pill:hover,
.score-pill--active {
  background: var(--color-primary);
  color: #ffffff;
  border-color: var(--color-primary);
}

/* Дедлайн */
.deadline-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.no-deadline-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.custom-checkbox {
  cursor: pointer;
}

.deadline-input-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.quick-deadline-shortcuts {
  display: flex;
  gap: 6px;
}

.quick-date-btn {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.quick-date-btn:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.no-deadline-notice {
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: var(--color-surface-variant);
  font-size: 12px;
  color: var(--color-text-secondary);
}

/* Вложения */
.attachments-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-top: 1px solid var(--color-border);
  padding-top: 16px;
}

.attached-items-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.attachment-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 500;
}

.file-chip {
  border-left: 3px solid #3b82f6;
}

.link-chip {
  border-left: 3px solid #10b981;
}

.chip-icon {
  color: var(--color-text-secondary);
}

.chip-title {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-primary);
}

.chip-size {
  color: var(--color-text-secondary);
  font-size: 11px;
}

.btn-remove-chip {
  background: transparent;
  border: none;
  font-size: 15px;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 0 2px;
}

.btn-remove-chip:hover {
  color: var(--color-danger);
}

/* Инлайн-ссылка */
.inline-link-input-box {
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

.link-buttons-row {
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

.attachment-actions-row {
  display: flex;
  gap: 10px;
}

.btn-attach-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid var(--color-border);
  padding: 6px 14px;
  border-radius: var(--radius-md);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-attach-action:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
  background: var(--color-surface-hover);
}

/* Подвал */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 10px;
  border-top: 1px solid var(--color-border);
  padding-top: 16px;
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

.btn-submit {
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

.btn-submit:hover:not(:disabled) {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

.btn-submit:disabled {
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

/* Анимации */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .form-row-cols {
    grid-template-columns: 1fr;
  }
}
</style>
