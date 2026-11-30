<script setup lang="ts">
/* ================================================================
   Задача 9.1: Список материалов и объявлений ленты (CourseFeedList)
   Хронологический список постов с вложениями, скачиванием файлов,
   переходом по ссылкам и удалением для преподавателя.
   ================================================================ */

import type { IMaterialAttachment, IMaterialWithDetails } from '@/types';

const props = defineProps<{
  materials: IMaterialWithDetails[];
  loading?: boolean;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (e: 'delete', materialId: number): void;
}>();

// Форматирование даты
function formatDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return 'Недавно';

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

    if (diffHours < 1) {
      const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
      return `${diffMins} мин. назад`;
    }
    if (diffHours < 24) {
      return `${diffHours} ч. назад`;
    }

    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Недавно';
  }
}

function getAuthorInitials(name?: string): string {
  if (!name) return 'П';
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function isLink(attachment: IMaterialAttachment): boolean {
  return attachment.file_type === 'link' || attachment.file_url.startsWith('http');
}

function getFileTypeBadge(attachment: IMaterialAttachment): string {
  if (attachment.file_type === 'link') return 'Ссылка';
  if (attachment.file_name.endsWith('.pdf')) return 'PDF';
  if (attachment.file_name.endsWith('.doc') || attachment.file_name.endsWith('.docx')) return 'DOCX';
  if (attachment.file_name.endsWith('.zip') || attachment.file_name.endsWith('.rar')) return 'ZIP';
  if (attachment.file_name.endsWith('.png') || attachment.file_name.endsWith('.jpg')) return 'Изображение';
  return 'Файл';
}

function confirmDelete(id: number) {
  if (confirm('Вы уверены, что хотите удалить эту публикацию?')) {
    emit('delete', id);
  }
}
</script>

<template>
  <div class="course-feed-container">
    <!-- ИНДИКАТОР ЗАГРУЗКИ (SKELETONS) -->
    <div v-if="loading" class="feed-skeletons">
      <div v-for="i in 2" :key="i" class="post-card-skeleton animate-pulse">
        <div class="skeleton-header">
          <div class="skeleton-avatar"></div>
          <div class="skeleton-meta">
            <div class="skeleton-line line-short"></div>
            <div class="skeleton-line line-tiny"></div>
          </div>
        </div>
        <div class="skeleton-body">
          <div class="skeleton-line"></div>
          <div class="skeleton-line line-medium"></div>
        </div>
      </div>
    </div>

    <!-- ПУСТОЙ СПИСОК -->
    <div v-else-if="materials.length === 0" class="empty-feed-card animate-fade-in">
      <div class="empty-icon-box">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
      </div>
      <h3 class="empty-feed-title">В ленте пока нет записей</h3>
      <p class="empty-feed-desc">
        {{ isTeacher
          ? 'Опубликуйте первое объявление, лекционные материалы или полезные ссылки для учащихся.'
          : 'Преподаватель пока не опубликовал материалы или объявления для этого курса.'
        }}
      </p>
    </div>

    <!-- СПИСОК ПУБЛИКАЦИЙ -->
    <div v-else class="feed-list">
      <article
        v-for="post in materials"
        :key="post.id"
        class="feed-post-card animate-fade-in-up"
        :id="`post-${post.id}`"
      >
        <!-- Шапка публикации -->
        <header class="post-header">
          <div class="post-author-box">
            <div class="author-avatar">
              {{ getAuthorInitials(post.author_name) }}
            </div>
            <div class="author-details">
              <span class="author-name">{{ post.author_name || 'Преподаватель' }}</span>
              <time class="post-date">{{ formatDate(post.created_at) }}</time>
            </div>
          </div>

          <!-- Опции для преподавателя (Удалить) -->
          <div v-if="isTeacher" class="post-actions-menu">
            <button
              type="button"
              class="btn-delete-post"
              @click="confirmDelete(post.id)"
              title="Удалить публикацию"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
              </svg>
            </button>
          </div>
        </header>

        <!-- Текст публикации -->
        <div class="post-content">
          <p class="post-text">{{ post.content }}</p>
        </div>

        <!-- Прикрепленные материалы (файлы и ссылки) -->
        <div v-if="post.attachments && post.attachments.length > 0" class="post-attachments-grid">
          <template v-for="att in post.attachments" :key="att.id">
            <!-- Внешняя ссылка -->
            <a
              v-if="isLink(att)"
              :href="att.file_url"
              target="_blank"
              rel="noopener noreferrer"
              class="attachment-card attachment-card--link"
              :title="att.file_url"
            >
              <div class="attachment-icon-box link-icon-bg">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
              </div>
              <div class="attachment-info">
                <span class="attachment-name">{{ att.file_name }}</span>
                <span class="attachment-meta">
                  <span class="type-badge">Ссылка</span>
                  <span class="url-hint">{{ att.file_url.replace(/^https?:\/\//, '') }}</span>
                </span>
              </div>
              <div class="attachment-external-arrow">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="7" y1="17" x2="17" y2="7"/>
                  <polyline points="7 7 17 7 17 17"/>
                </svg>
              </div>
            </a>

            <!-- Локальный файл для скачивания -->
            <a
              v-else
              :href="att.file_url"
              :download="att.file_name"
              target="_blank"
              rel="noopener noreferrer"
              class="attachment-card attachment-card--file"
              :title="att.file_name"
            >
              <div class="attachment-icon-box file-icon-bg">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="12" y1="18" x2="12" y2="12"/>
                  <line x1="9" y1="15" x2="15" y2="15"/>
                </svg>
              </div>
              <div class="attachment-info">
                <span class="attachment-name">{{ att.file_name }}</span>
                <span class="attachment-meta">
                  <span class="type-badge">{{ getFileTypeBadge(att) }}</span>
                  <span class="download-hint">Нажмите для скачивания</span>
                </span>
              </div>
              <div class="attachment-external-arrow">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
              </div>
            </a>
          </template>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.course-feed-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Карточка публикации */
.feed-post-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 22px 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: all var(--transition-normal);
}

.feed-post-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

/* Шапка поста */
.post-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.post-author-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  color: #ffffff;
  font-weight: 700;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.author-details {
  display: flex;
  flex-direction: column;
}

.author-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.post-date {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.btn-delete-post {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 6px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.btn-delete-post:hover {
  color: var(--color-danger);
  background: rgba(239, 68, 68, 0.1);
}

/* Текст */
.post-content {
  margin-bottom: 16px;
}

.post-text {
  font-size: 14px;
  line-height: 1.65;
  color: var(--color-text-primary);
  white-space: pre-line;
  margin: 0;
}

/* Вложения */
.post-attachments-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  margin-top: 14px;
  border-top: 1px solid var(--color-border);
  padding-top: 14px;
}

.attachment-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface-variant);
  text-decoration: none;
  transition: all var(--transition-fast);
  overflow: hidden;
}

.attachment-card:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
  transform: translateY(-1px);
}

.attachment-icon-box {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.link-icon-bg {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
}

.file-icon-bg {
  background: rgba(59, 130, 246, 0.15);
  color: #2563eb;
}

.attachment-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.attachment-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attachment-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.type-badge {
  font-weight: 700;
  text-transform: uppercase;
  font-size: 10px;
  color: var(--color-text-secondary);
}

.url-hint,
.download-hint {
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attachment-external-arrow {
  color: var(--color-text-secondary);
  flex-shrink: 0;
}

/* Пустой экран */
.empty-feed-card {
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-xl);
  padding: 48px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon-box {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-full);
  background: var(--color-surface-variant);
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.empty-feed-title {
  font-size: 17px;
  font-weight: 700;
  margin: 0 0 8px 0;
  color: var(--color-text-primary);
}

.empty-feed-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  max-width: 420px;
  line-height: 1.5;
  margin: 0;
}

/* Skeletons */
.feed-skeletons {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.post-card-skeleton {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 22px 24px;
}

.skeleton-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.skeleton-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--color-surface-variant);
}

.skeleton-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.skeleton-line {
  height: 12px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-variant);
  width: 100%;
}

.line-short {
  width: 35%;
}

.line-tiny {
  width: 20%;
}

.line-medium {
  width: 70%;
}

.skeleton-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
