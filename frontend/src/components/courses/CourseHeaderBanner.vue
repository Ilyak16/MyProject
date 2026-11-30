<script setup lang="ts">
/* ================================================================
   Задача 9.1: Шапка курса (CourseHeaderBanner)
   Крупный верхний баннер с названием курса, контрастным фоном
   и блоком отображения кода («Код доступа: XXXXXXX»)
   ================================================================ */

import { ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ICourseWithDetails } from '@/types';

const props = defineProps<{
  course: ICourseWithDetails;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toast', message: string, type: 'success' | 'info'): void;
}>();

const router = useRouter();
const isCodeCopied = ref(false);

async function copyJoinCode() {
  if (!props.course.join_code) return;

  try {
    await navigator.clipboard.writeText(props.course.join_code);
    isCodeCopied.value = true;
    emit('toast', `Код курса ${props.course.join_code} скопирован в буфер`, 'success');
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  } catch {
    const input = document.createElement('input');
    input.value = props.course.join_code;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    isCodeCopied.value = true;
    emit('toast', `Код курса ${props.course.join_code} скопирован`, 'success');
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  }
}

function goBack() {
  router.push({ name: 'Home' });
}
</script>

<template>
  <div class="course-banner-wrap animate-fade-in-down">
    <!-- Кнопка «Назад ко всем курсам» -->
    <button class="btn-back-courses" @click="goBack" title="Вернуться к списку курсов">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="19" y1="12" x2="5" y2="12"/>
        <polyline points="12 19 5 12 12 5"/>
      </svg>
      <span>Все курсы</span>
    </button>

    <!-- Главный баннер -->
    <div
      class="course-banner"
      :class="course.gradient_class || 'header-grad--blue'"
    >
      <!-- Декоративная фоновая текстура -->
      <div class="banner-pattern-decor"></div>

      <div class="banner-inner">
        <!-- Верхняя строка: Предмет курса -->
        <div class="banner-top-row">
          <span class="banner-subject-pill">{{ course.subject }}</span>
        </div>

        <!-- Центральный заголовок: Название курса -->
        <h1 class="banner-title">
          {{ course.title }}
        </h1>

        <!-- Описание курса (если указано) -->
        <p v-if="course.description" class="banner-description">
          {{ course.description }}
        </p>

        <!-- Нижняя панель баннера: Код доступа и автор -->
        <div class="banner-bottom-row">
          <!-- Блок отображения кода курса -->
          <div
            id="course-banner-code-badge"
            class="banner-code-box"
            :class="{ 'banner-code-box--copied': isCodeCopied }"
            @click="copyJoinCode"
            title="Нажмите, чтобы скопировать код курса"
          >
            <span class="code-label">Код доступа:</span>
            <span class="code-val">{{ course.join_code }}</span>
            <button
              type="button"
              class="btn-copy-icon"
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

          <!-- Преподаватель курса -->
          <div class="banner-teacher-info" v-if="course.teacher_name">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>Преподаватель: {{ course.teacher_name }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.course-banner-wrap {
  margin-bottom: 20px;
}

.btn-back-courses {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  padding: 6px 10px;
  margin-bottom: 12px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.btn-back-courses:hover {
  background: var(--color-surface);
  color: var(--color-primary);
}

/* Баннер курса */
.course-banner {
  border-radius: var(--radius-2xl);
  color: #ffffff;
  position: relative;
  overflow: hidden;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
  min-height: 220px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.banner-pattern-decor {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.18) 1.5px, transparent 1.5px);
  background-size: 18px 18px;
  opacity: 0.65;
  pointer-events: none;
}

.banner-inner {
  position: relative;
  z-index: 2;
  padding: 32px 36px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.banner-top-row {
  display: flex;
  align-items: center;
}

.banner-subject-pill {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  background: rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(6px);
  padding: 4px 12px;
  border-radius: var(--radius-full);
  display: inline-block;
}

.banner-title {
  font-size: 32px;
  font-weight: 800;
  margin: 0;
  line-height: 1.25;
  letter-spacing: -0.5px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.banner-description {
  font-size: 15px;
  line-height: 1.5;
  margin: 0;
  max-width: 800px;
  opacity: 0.95;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
}

.banner-bottom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 10px;
  flex-wrap: wrap;
}

/* Код доступа */
.banner-code-box {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.25);
  padding: 7px 14px;
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: all var(--transition-fast);
  user-select: none;
}

.banner-code-box:hover {
  background: rgba(0, 0, 0, 0.4);
  transform: translateY(-1px);
  border-color: rgba(255, 255, 255, 0.5);
}

.banner-code-box--copied {
  background: #ffffff !important;
  color: #059669 !important;
  border-color: #ffffff !important;
}

.banner-code-box--copied .code-label,
.banner-code-box--copied .code-val {
  color: #059669 !important;
}

.code-label {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  opacity: 0.85;
}

.code-val {
  font-size: 17px;
  font-weight: 800;
  font-family: monospace;
  letter-spacing: 1.5px;
}

.btn-copy-icon {
  background: transparent;
  border: none;
  color: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

/* Преподаватель */
.banner-teacher-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(6px);
  padding: 6px 14px;
  border-radius: var(--radius-full);
}

@media (max-width: 768px) {
  .banner-inner {
    padding: 24px 20px;
  }

  .banner-title {
    font-size: 24px;
  }

  .banner-bottom-row {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
