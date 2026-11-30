<script setup lang="ts">
/* ================================================================
   Задача 9.1: Форма публикации для преподавателя (CreatePostForm)
   Свернутое/развернутое состояние (в стиле Google Classroom),
   поле ввода текста, прикрепление файлов и внешних ссылок.
   ================================================================ */

import { ref, computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useMaterialsStore } from '@/stores/materials';
import type { ICreateMaterialAttachmentDto } from '@/types';

const props = defineProps<{
  courseId: number;
}>();

const emit = defineEmits<{
  (e: 'toast', message: string, type: 'success' | 'error' | 'info'): void;
}>();

const authStore = useAuthStore();
const materialsStore = useMaterialsStore();

// Состояния формы
const isExpanded = ref(false);
const content = ref('');
const isSubmitting = ref(false);
const fileInputRef = ref<HTMLInputElement | null>(null);

// Локальные файлы и ссылки
const attachedFiles = ref<File[]>([]);
const attachedLinks = ref<ICreateMaterialAttachmentDto[]>([]);

// Модальное / встроенное окно добавления ссылки
const showLinkInput = ref(false);
const linkUrl = ref('');
const linkTitle = ref('');

const authorInitials = computed(() => {
  const name = authStore.userName || 'Преподаватель';
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
});

const canSubmit = computed(() => {
  return content.value.trim().length > 0 && !isSubmitting.value;
});

function expand() {
  isExpanded.value = true;
}

function cancel() {
  if (content.value.trim() || attachedFiles.value.length || attachedLinks.value.length) {
    if (!confirm('Отменить публикацию? Введенный текст будет утерян.')) {
      return;
    }
  }
  resetForm();
}

function resetForm() {
  isExpanded.value = false;
  content.value = '';
  attachedFiles.value = [];
  attachedLinks.value = [];
  showLinkInput.value = false;
  linkUrl.value = '';
  linkTitle.value = '';
}

// Работа с файлами
function triggerFileInput() {
  fileInputRef.value?.click();
}

function handleFilesSelected(event: Event) {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files.length > 0) {
    const files = Array.from(target.files);
    attachedFiles.value.push(...files);
    // Сбрасываем input чтобы можно было повторно выбрать тот же файл
    target.value = '';
  }
}

function removeFile(index: number) {
  attachedFiles.value.splice(index, 1);
}

// Работа со ссылками
function openLinkModal() {
  showLinkInput.value = true;
  linkUrl.value = '';
  linkTitle.value = '';
}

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
    file_type: 'link',
  });

  showLinkInput.value = false;
  linkUrl.value = '';
  linkTitle.value = '';
}

function removeLink(index: number) {
  attachedLinks.value.splice(index, 1);
}

// Публикация
async function handleSubmit() {
  if (!canSubmit.value) return;

  isSubmitting.value = true;
  try {
    await materialsStore.createMaterial(
      props.courseId,
      content.value,
      attachedLinks.value,
      attachedFiles.value
    );

    emit('toast', 'Запись успешно опубликована в ленте курса', 'success');
    resetForm();
  } catch (err: any) {
    emit('toast', err.message || 'Не удалось опубликовать запись', 'error');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="create-post-card" :class="{ 'create-post-card--expanded': isExpanded }">
    <!-- Скрытый input для выбора файлов -->
    <input
      ref="fileInputRef"
      type="file"
      multiple
      class="hidden-file-input"
      @change="handleFilesSelected"
    />

    <!-- СВЕРНУТОЕ СОСТОЯНИЕ -->
    <div
      v-if="!isExpanded"
      class="post-trigger"
      id="btn-expand-create-post"
      @click="expand"
      role="button"
      tabindex="0"
    >
      <div class="author-avatar-chip">
        {{ authorInitials }}
      </div>
      <div class="trigger-placeholder">
        <span>Объявите что-нибудь для своего курса...</span>
      </div>
      <button type="button" class="btn-pen-icon" aria-label="Создать запись">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9"/>
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
        </svg>
      </button>
    </div>

    <!-- РАЗВЕРНУТОЕ СОСТОЯНИЕ -->
    <div v-else class="post-editor-form">
      <!-- Заголовок / Автор -->
      <div class="editor-header">
        <div class="author-avatar-chip">
          {{ authorInitials }}
        </div>
        <div class="editor-author-meta">
          <span class="editor-author-name">{{ authStore.userName }}</span>
          <span class="editor-label">Публикация для всех учащихся</span>
        </div>
      </div>

      <!-- Поле ввода текста объявления -->
      <div class="editor-body">
        <textarea
          v-model="content"
          id="course-post-textarea"
          class="post-textarea"
          placeholder="Напишите объявление, полезный материал или информацию для курса..."
          rows="4"
          autofocus
        ></textarea>
      </div>

      <!-- Список уже прикрепленных вложений -->
      <div v-if="attachedFiles.length > 0 || attachedLinks.length > 0" class="attachments-preview">
        <!-- Файлы -->
        <div
          v-for="(file, idx) in attachedFiles"
          :key="`file-${idx}`"
          class="attachment-chip file-chip"
        >
          <svg class="chip-icon" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
          <span class="chip-title" :title="file.name">{{ file.name }}</span>
          <span class="chip-size">({{ Math.round(file.size / 1024) }} КБ)</span>
          <button
            type="button"
            class="btn-remove-chip"
            @click.stop="removeFile(idx)"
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
          <svg class="chip-icon" xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="2" y1="12" x2="22" y2="12"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
          </svg>
          <span class="chip-title" :title="link.file_url">{{ link.file_name }}</span>
          <button
            type="button"
            class="btn-remove-chip"
            @click.stop="removeLink(idx)"
            title="Удалить ссылку"
          >
            ×
          </button>
        </div>
      </div>

      <!-- Встроенная мини-форма добавления ссылки -->
      <div v-if="showLinkInput" class="inline-link-box animate-fade-in">
        <div class="link-inputs-row">
          <input
            v-model="linkUrl"
            type="url"
            class="input-link-field"
            placeholder="Вставьте URL (например, https://example.com)..."
            @keyup.enter="addLink"
          />
          <input
            v-model="linkTitle"
            type="text"
            class="input-link-field"
            placeholder="Название ссылки (необязательно)..."
            @keyup.enter="addLink"
          />
        </div>
        <div class="link-actions-row">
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

      <!-- Нижняя панель действий -->
      <div class="editor-footer">
        <div class="attachment-actions">
          <!-- Кнопка прикрепления файлов -->
          <button
            type="button"
            class="btn-attach"
            @click="triggerFileInput"
            title="Загрузить файл с компьютера"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
            </svg>
            <span>Загрузить файл</span>
          </button>

          <!-- Кнопка прикрепления ссылки -->
          <button
            type="button"
            class="btn-attach"
            @click="openLinkModal"
            title="Прикрепить внешнюю ссылку"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
            </svg>
            <span>Ссылка</span>
          </button>
        </div>

        <!-- Кнопки Отмена / Опубликовать -->
        <div class="submission-actions">
          <button
            type="button"
            class="btn-cancel"
            :disabled="isSubmitting"
            @click="cancel"
          >
            Отмена
          </button>
          <button
            type="button"
            class="btn-submit"
            id="btn-publish-material"
            :disabled="!canSubmit"
            @click="handleSubmit"
          >
            <span v-if="isSubmitting" class="spinner-small"></span>
            <span>{{ isSubmitting ? 'Публикация...' : 'Опубликовать' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-post-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: all var(--transition-normal);
  margin-bottom: 24px;
  overflow: hidden;
}

.create-post-card--expanded {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: var(--color-primary);
}

.hidden-file-input {
  display: none;
}

/* Свернутое состояние */
.post-trigger {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  cursor: pointer;
  user-select: none;
  transition: background var(--transition-fast);
}

.post-trigger:hover {
  background: var(--color-surface-hover);
}

.trigger-placeholder {
  flex: 1;
  color: var(--color-text-secondary);
  font-size: 14px;
  font-weight: 500;
}

.btn-pen-icon {
  background: transparent;
  border: none;
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  border-radius: var(--radius-full);
}

/* Аватар автора */
.author-avatar-chip {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #4f46e5, #7c3aed);
  color: #ffffff;
  font-weight: 700;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.25);
}

/* Развернутое состояние */
.post-editor-form {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.editor-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.editor-author-meta {
  display: flex;
  flex-direction: column;
}

.editor-author-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.editor-label {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.post-textarea {
  width: 100%;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
  background: var(--color-surface-variant);
  color: var(--color-text-primary);
  font-size: 14px;
  line-height: 1.6;
  font-family: inherit;
  resize: vertical;
  outline: none;
  transition: all var(--transition-fast);
  box-sizing: border-box;
}

.post-textarea:focus {
  border-color: var(--color-primary);
  background: var(--color-surface);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
}

/* Список прикреплений */
.attachments-preview {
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
  max-width: 100%;
}

.file-chip {
  border-left: 3px solid #2563eb;
}

.link-chip {
  border-left: 3px solid #059669;
}

.chip-icon {
  flex-shrink: 0;
  color: var(--color-text-secondary);
}

.chip-title {
  max-width: 200px;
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
  font-size: 16px;
  line-height: 1;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 0 2px;
  border-radius: var(--radius-sm);
}

.btn-remove-chip:hover {
  color: var(--color-danger);
}

/* Встроенный блок ссылок */
.inline-link-box {
  background: var(--color-surface-variant);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.link-inputs-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.input-link-field {
  flex: 1;
  min-width: 220px;
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.input-link-field:focus {
  border-color: var(--color-primary);
}

.link-actions-row {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.btn-cancel-link {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 4px 10px;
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
  transition: opacity var(--transition-fast);
}

.btn-confirm-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Подвал редактора */
.editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--color-border);
  padding-top: 14px;
  flex-wrap: wrap;
  gap: 12px;
}

.attachment-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-attach {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid var(--color-border);
  padding: 6px 12px;
  border-radius: var(--radius-md);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-attach:hover {
  background: var(--color-surface-hover);
  color: var(--color-text-primary);
  border-color: var(--color-primary);
}

.submission-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-cancel {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  padding: 8px 14px;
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
  font-size: 13px;
  font-weight: 600;
  padding: 8px 18px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.3);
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
</style>
