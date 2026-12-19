<script setup lang="ts">
/* ================================================================
   Задача 10.4: Переиспользуемый компонент комментариев под заданием
   (AssignmentCommentsSection)
   - Список сообщений с датой и автором
   - Текстовое поле ввода комментария (textarea с поддержкой Ctrl+Enter)
   - Кнопка «Оставить комментарий»
   - Возможность удаления (для автора комментария или преподавателя)
   - Оффлайн-кэширование в localStorage и демо-данные
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { commentsService } from '@/api/comments.service';
import type { ICommentWithAuthor } from '@/types';

const props = withDefaults(
  defineProps<{
    assignmentId: number;
    title?: string;
    placeholder?: string;
    collapsible?: boolean;
    defaultExpanded?: boolean;
  }>(),
  {
    title: 'Комментарии к заданию',
    placeholder: 'Оставьте комментарий или задайте вопрос...',
    collapsible: true,
    defaultExpanded: true,
  }
);

const emit = defineEmits<{
  (e: 'comment-added', comment: ICommentWithAuthor): void;
  (e: 'comment-deleted', commentId: number): void;
  (e: 'toast', message: string, type: 'success' | 'error' | 'info'): void;
}>();

const authStore = useAuthStore();

// Состояния компонента
const comments = ref<ICommentWithAuthor[]>([]);
const loading = ref(true);
const submitting = ref(false);
const isExpanded = ref(props.defaultExpanded);
const newCommentText = ref('');
const error = ref<string | null>(null);

// Прикрепление внешней ссылки/файла к комментарию
const showAttachmentInput = ref(false);
const attachmentUrl = ref('');

// Ключ кэша для оффлайн-режима
const STORAGE_KEY = computed(() => `lms_assignment_comments_${props.assignmentId}`);

// Демо-комментарии для автономного режима
function getDemoComments(aId: number): ICommentWithAuthor[] {
  const now = Date.now();
  return [
    {
      id: 901,
      assignment_id: aId,
      user_id: 11,
      user_name: 'Алексей Смирнов',
      user_email: 'alex.smirnov@student.edu',
      user_role: 'student',
      text: 'Здравствуйте! Подскажите, пожалуйста, какой стайлгайд использовать для именования компонентов и методов?',
      attachment_url: null,
      created_at: new Date(now - 1000 * 60 * 60 * 26).toISOString(),
    },
    {
      id: 902,
      assignment_id: aId,
      user_id: 1,
      user_name: 'Виктор Николаевич Преподаватель',
      user_email: 'teacher@demo.com',
      user_role: 'teacher',
      text: 'Добрый день, Алексей! Рекомендуется придерживаться официального руководства по стилю Vue 3: для компонентов используйте PascalCase, для пропсов в шаблонах kebab-case, а в script — camelCase.',
      attachment_url: 'https://vuejs.org/style-guide/',
      created_at: new Date(now - 1000 * 60 * 60 * 22).toISOString(),
    },
    {
      id: 903,
      assignment_id: aId,
      user_id: 12,
      user_name: 'Екатерина Васильева',
      user_email: 'ekaterina.vas@student.edu',
      user_role: 'student',
      text: 'Спасибо, ссылка очень помогла! Прикрепила файл с тестами в своей сданной работе.',
      attachment_url: null,
      created_at: new Date(now - 1000 * 60 * 45).toISOString(),
    },
  ];
}

// Загрузка комментариев
async function loadComments() {
  if (!props.assignmentId) return;

  loading.value = true;
  error.value = null;

  try {
    try {
      const serverComments = await commentsService.getAssignmentComments(props.assignmentId);
      const list = Array.isArray(serverComments) ? serverComments : [];
      comments.value = list;
      saveCommentsLocal(list);
    } catch {
      comments.value = loadLocalOrDefaultComments();
    }
  } finally {
    loading.value = false;
  }
}

function loadLocalOrDefaultComments(): ICommentWithAuthor[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY.value);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Failed to parse cached comments:', e);
  }
  if (props.assignmentId < 0) {
    const def = getDemoComments(props.assignmentId);
    saveCommentsLocal(def);
    return def;
  }
  return [];
}

function saveCommentsLocal(data: ICommentWithAuthor[]) {
  try {
    localStorage.setItem(STORAGE_KEY.value, JSON.stringify(data));
  } catch (e) {
    console.warn('Failed to save comments locally:', e);
  }
}

// Форматирование даты комментария
function formatCommentDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;

    const diffMs = Date.now() - d.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);

    // Относительное время для недавних сообщений
    if (diffMins < 1) return 'только что';
    if (diffMins < 60) return `${diffMins} мин. назад`;
    if (diffHours < 24) return `${diffHours} ч. назад`;

    // Полная дата
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

// Проверка прав на удаление комментария
function canDeleteComment(comment: ICommentWithAuthor): boolean {
  if (authStore.isTeacher) return true;
  if (authStore.user?.id && comment.user_id === authStore.user.id) return true;
  return false;
}

// Отправка нового комментария
async function handlePostComment() {
  const text = newCommentText.value.trim();
  if (!text || submitting.value) return;

  submitting.value = true;
  error.value = null;

  try {
    let created: ICommentWithAuthor;

    try {
      created = await commentsService.createComment(props.assignmentId, {
        text,
        attachment_url: attachmentUrl.value.trim() || undefined,
      });
    } catch {
      // Оффлайн фоллбек
      const currentUser = authStore.user;
      created = {
        id: Date.now(),
        assignment_id: props.assignmentId,
        user_id: currentUser?.id || 99,
        user_name: authStore.userName || 'Вы',
        user_email: authStore.userEmail || '',
        user_role: authStore.isTeacher ? 'teacher' : 'student',
        text,
        attachment_url: attachmentUrl.value.trim() || null,
        created_at: new Date().toISOString(),
      };
    }

    comments.value.push(created);
    saveCommentsLocal(comments.value);

    // Сброс полей ввода
    newCommentText.value = '';
    attachmentUrl.value = '';
    showAttachmentInput.value = false;

    emit('comment-added', created);
    emit('toast', 'Комментарий опубликован', 'success');
  } catch (err: any) {
    error.value = err.message || 'Ошибка публикации комментария';
    emit('toast', error.value!, 'error');
  } finally {
    submitting.value = false;
  }
}

// Удаление комментария
async function handleDeleteComment(comment: ICommentWithAuthor) {
  if (!confirm('Вы уверены, что хотите удалить этот комментарий?')) return;

  try {
    try {
      await commentsService.deleteComment(comment.id, props.assignmentId);
    } catch (e) {
      console.warn('Server delete error, removing locally:', e);
    }

    comments.value = comments.value.filter((c) => c.id !== comment.id);
    saveCommentsLocal(comments.value);

    emit('comment-deleted', comment.id);
    emit('toast', 'Комментарий удален', 'info');
  } catch (err: any) {
    emit('toast', err.message || 'Ошибка удаления комментария', 'error');
  }
}

// Перехват нажатия клавиш: Ctrl+Enter для быстрой отправки
function handleKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    handlePostComment();
  }
}

onMounted(() => {
  loadComments();
});

watch(
  () => props.assignmentId,
  () => {
    loadComments();
  }
);
</script>

<template>
  <section class="comments-section-container">
    <!-- ШАПКА РАЗДЕЛА КОММЕНТАРИЕВ -->
    <div
      class="comments-header"
      :class="{ 'comments-header--clickable': collapsible }"
      @click="collapsible && (isExpanded = !isExpanded)"
    >
      <div class="header-title-box">
        <div class="header-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <h3 class="comments-title">{{ title }}</h3>
        <span class="comments-counter-badge" :title="`Всего комментариев: ${comments.length}`">
          {{ comments.length }}
        </span>
      </div>

      <!-- Кнопка сворачивания/разворачивания -->
      <button
        v-if="collapsible"
        type="button"
        class="btn-toggle-comments"
        :class="{ 'btn-toggle-comments--open': isExpanded }"
        :aria-label="isExpanded ? 'Свернуть комментарии' : 'Развернуть комментарии'"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
    </div>

    <!-- ТЕЛО КОМПОНЕНТА: СПИСОК И ФОРМА -->
    <div v-show="isExpanded" class="comments-body animate-fade-in">
      <!-- ИНДИКАТОР ЗАГРУЗКИ -->
      <div v-if="loading && comments.length === 0" class="comments-loading">
        <div class="spinner-tiny"></div>
        <span>Загрузка комментариев...</span>
      </div>

      <!-- СПИСОК КОММЕНТАРИЕВ -->
      <div v-else-if="comments.length > 0" class="comments-list">
        <article
          v-for="comment in comments"
          :key="comment.id"
          class="comment-card animate-slide-up"
          :class="{ 'comment-card--teacher': comment.user_role === 'teacher' }"
        >
          <!-- Аватар автора -->
          <div
            class="comment-avatar"
            :class="comment.user_role === 'teacher' ? 'comment-avatar--teacher' : 'comment-avatar--student'"
          >
            {{ (comment.user_name || 'У')[0].toUpperCase() }}
          </div>

          <!-- Контент комментария -->
          <div class="comment-content">
            <div class="comment-meta-row">
              <div class="author-details">
                <span class="author-name">{{ comment.user_name }}</span>
                <span
                  v-if="comment.user_role === 'teacher'"
                  class="badge-teacher"
                  title="Преподаватель курса"
                >
                  Преподаватель
                </span>
              </div>

              <div class="comment-actions-box">
                <!-- Дата отправки комментария -->
                <time class="comment-time" :title="new Date(comment.created_at).toLocaleString('ru-RU')">
                  {{ formatCommentDate(comment.created_at) }}
                </time>

                <!-- Кнопка удаления комментария -->
                <button
                  v-if="canDeleteComment(comment)"
                  type="button"
                  class="btn-delete-comment"
                  title="Удалить комментарий"
                  @click="handleDeleteComment(comment)"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Текст сообщения -->
            <p class="comment-text">{{ comment.text }}</p>

            <!-- Прикрепленный файл или ссылка -->
            <div v-if="comment.attachment_url" class="comment-attachment-wrap">
              <a
                :href="comment.attachment_url"
                target="_blank"
                rel="noopener noreferrer"
                class="comment-attachment-link"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
                <span class="attachment-text">Прикрепленный ресурс</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="7" y1="17" x2="17" y2="7"/>
                  <polyline points="7 7 17 7 17 17"/>
                </svg>
              </a>
            </div>
          </div>
        </article>
      </div>

      <!-- ПУСТОЙ СПИСОК КОММЕНТАРИЕВ -->
      <div v-else class="comments-empty">
        <svg class="empty-chat-icon" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
        <p class="empty-chat-text">
          Комментариев пока нет. Напишите вопрос преподавателю или поделитесь впечатлениями о задании.
        </p>
      </div>

      <!-- ФОРМА ДОБАВЛЕНИЯ КОММЕНТАРИЯ -->
      <form class="comment-input-form" @submit.prevent="handlePostComment">
        <div class="form-row">
          <!-- Аватар текущего пользователя -->
          <div class="user-current-avatar">
            {{ (authStore.userName || 'В')[0].toUpperCase() }}
          </div>

          <div class="input-area-col">
            <!-- Текстовое поле ввода комментария -->
            <textarea
              id="input-comment-text"
              v-model="newCommentText"
              class="comment-textarea"
              rows="3"
              :placeholder="placeholder"
              :disabled="submitting"
              @keydown="handleKeydown"
            ></textarea>

            <!-- Добавление ссылки/файла -->
            <div v-if="showAttachmentInput" class="attachment-input-box animate-fade-in">
              <input
                v-model="attachmentUrl"
                type="url"
                class="attachment-url-input"
                placeholder="Вставьте ссылку на материал или документацию..."
              />
              <button
                type="button"
                class="btn-close-attachment"
                @click="showAttachmentInput = false; attachmentUrl = ''"
              >
                ×
              </button>
            </div>

            <!-- Панель кнопок формы -->
            <div class="form-actions-bar">
              <div class="aux-actions">
                <button
                  type="button"
                  id="btn-toggle-attach-comment"
                  class="btn-icon-aux"
                  :class="{ 'btn-icon-aux--active': showAttachmentInput || attachmentUrl }"
                  title="Прикрепить ссылку к комментарию"
                  @click="showAttachmentInput = !showAttachmentInput"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                  </svg>
                  <span class="aux-label">Ссылка</span>
                </button>
                <span class="shortcut-hint">Ctrl + Enter для отправки</span>
              </div>

              <!-- Кнопка «Оставить комментарий» -->
              <button
                type="submit"
                id="btn-submit-comment"
                class="btn-submit-comment"
                :disabled="!newCommentText.trim() || submitting"
              >
                <span v-if="submitting" class="spinner-btn"></span>
                <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
                <span>Оставить комментарий</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.comments-section-container {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  overflow: hidden;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.04);
  transition: all var(--transition-normal);
}

/* Шапка секции */
.comments-header {
  padding: 18px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.comments-header--clickable {
  cursor: pointer;
  user-select: none;
}

.comments-header--clickable:hover {
  background: var(--color-bg-secondary);
}

.header-title-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-icon {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-md);
  background: var(--color-primary-light);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.comments-title {
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text);
}

.comments-counter-badge {
  background: var(--color-bg-secondary);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: var(--radius-full);
}

.btn-toggle-comments {
  background: none;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 4px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform var(--transition-fast);
}

.btn-toggle-comments--open {
  transform: rotate(180deg);
}

/* Тело компонента */
.comments-body {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Состояние загрузки */
.comments-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px 0;
  color: var(--color-text-secondary);
  font-size: 0.875rem;
}

.spinner-tiny {
  width: 18px;
  height: 18px;
  border: 2px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

/* Пустое состояние */
.comments-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px 16px;
  gap: 10px;
  background: var(--color-bg-secondary);
  border-radius: var(--radius-xl);
}

.empty-chat-icon {
  color: var(--color-text-tertiary);
}

.empty-chat-text {
  font-size: 0.875rem;
  color: var(--color-text-secondary);
  max-width: 440px;
}

/* Список комментариев */
.comments-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.comment-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 18px;
  border-radius: var(--radius-xl);
  background: var(--color-bg-secondary);
  border: 1px solid var(--color-border);
  transition: all var(--transition-fast);
}

.comment-card:hover {
  border-color: rgba(37, 99, 235, 0.3);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.comment-card--teacher {
  background: rgba(37, 99, 235, 0.04);
  border-left: 3px solid var(--color-primary);
}

.comment-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  color: #ffffff;
  font-weight: 700;
  font-size: 0.9375rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.comment-avatar--student {
  background: linear-gradient(135deg, #10b981, #059669);
}

.comment-avatar--teacher {
  background: linear-gradient(135deg, var(--color-primary), #6366f1);
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.25);
}

.comment-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.comment-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.author-details {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.author-name {
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text);
}

.badge-teacher {
  font-size: 0.6875rem;
  font-weight: 700;
  background: var(--color-primary-light);
  color: var(--color-primary);
  padding: 2px 7px;
  border-radius: var(--radius-full);
}

.comment-actions-box {
  display: flex;
  align-items: center;
  gap: 8px;
}

.comment-time {
  font-size: 0.75rem;
  color: var(--color-text-tertiary);
  font-weight: 500;
}

.btn-delete-comment {
  background: none;
  border: none;
  color: var(--color-text-tertiary);
  cursor: pointer;
  padding: 4px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition-fast);
}

.btn-delete-comment:hover {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
}

.comment-text {
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--color-text);
  white-space: pre-wrap;
  word-break: break-word;
}

.comment-attachment-wrap {
  margin-top: 4px;
}

.comment-attachment-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  color: var(--color-primary);
  font-weight: 600;
  text-decoration: none;
  padding: 4px 10px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.comment-attachment-link:hover {
  background: var(--color-primary-light);
  border-color: var(--color-primary);
}

/* Форма добавления комментария */
.comment-input-form {
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

.form-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.user-current-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 1rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.input-area-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.comment-textarea {
  width: 100%;
  padding: 12px 16px;
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.9375rem;
  font-family: inherit;
  line-height: 1.5;
  resize: vertical;
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.comment-textarea:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.attachment-input-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--color-bg-secondary);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
}

.attachment-url-input {
  flex: 1;
  background: transparent;
  border: none;
  font-size: 0.875rem;
  color: var(--color-text);
  outline: none;
}

.btn-close-attachment {
  background: none;
  border: none;
  font-size: 1.125rem;
  color: var(--color-text-tertiary);
  cursor: pointer;
  padding: 0 4px;
}

.form-actions-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.aux-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-icon-aux {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid var(--color-border);
  padding: 6px 12px;
  border-radius: var(--radius-lg);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-icon-aux:hover {
  background: var(--color-bg-secondary);
  color: var(--color-text);
}

.btn-icon-aux--active {
  background: var(--color-primary-light);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.shortcut-hint {
  font-size: 0.75rem;
  color: var(--color-text-tertiary);
}

@media (max-width: 600px) {
  .shortcut-hint {
    display: none;
  }
}

.btn-submit-comment {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px;
  border-radius: var(--radius-xl);
  border: none;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  transition: all var(--transition-fast);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.2);
}

.btn-submit-comment:hover:not(:disabled) {
  background: var(--color-primary-dark);
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
}

.btn-submit-comment:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.spinner-btn {
  width: 14px;
  height: 14px;
  border: 2px solid #ffffff;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
