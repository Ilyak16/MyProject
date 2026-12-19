<script setup lang="ts">
/* ================================================================
   Задача 10.2: Страница конкретного задания (AssignmentDetailPage)
   Слева: Описание, баллы, сроки сдачи и файлы преподавателя.
   Справа: Блок «Моя работа» со статусом («Назначено», «Сдано», «Проверено»),
   текстовым ответом, загрузчиком файлов, кнопкой сдачи и оценкой.
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { assignmentsService } from '@/api/assignments.service';
import type {
  IAssignmentWithDetails,
  ISubmissionDetails,
  ICreateSubmissionFileDto,
} from '@/types';
import StudentSubmissionCard from '@/components/assignments/StudentSubmissionCard.vue';
import TeacherSubmissionsTab from '@/components/assignments/TeacherSubmissionsTab.vue';
import AssignmentCommentsSection from '@/components/assignments/AssignmentCommentsSection.vue';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

// Активная вкладка для преподавателя: 'instructions' или 'submissions'
const activeTab = ref<'instructions' | 'submissions'>('instructions');

watch(
  () => route.query.tab,
  (tab) => {
    if (tab === 'submissions' || tab === 'instructions') {
      activeTab.value = tab;
    }
  },
  { immediate: true }
);

function switchTab(tab: 'instructions' | 'submissions') {
  activeTab.value = tab;
  router.replace({
    query: {
      ...route.query,
      tab,
    },
  });
}

// Состояния страницы
const assignment = ref<IAssignmentWithDetails | null>(null);
const mySubmission = ref<ISubmissionDetails | null>(null);
const loading = ref(true);
const submitting = ref(false);
const error = ref<string | null>(null);

// Toast уведомления
interface ToastNotification {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}
const toasts = ref<ToastNotification[]>([]);

function showToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
  const id = Date.now() + Math.random();
  toasts.value.push({ id, message, type });
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, 4000);
}

const assignmentId = computed(() => {
  const p = route.params.assignmentId || route.params.id;
  return typeof p === 'string' ? parseInt(p, 10) : Number(p);
});

const courseId = computed(() => {
  const p = route.params.courseId;
  if (p) return typeof p === 'string' ? parseInt(p, 10) : Number(p);
  return assignment.value?.course_id || null;
});

// Кэш для оффлайн-режима
const SUBMISSION_STORAGE_PREFIX = 'lms_assignment_sub_';

function _loadSubmissionCache(aId: number): ISubmissionDetails | null {
  try {
    const raw = localStorage.getItem(`${SUBMISSION_STORAGE_PREFIX}${aId}`);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Failed to parse submission cache:', e);
  }
  return null;
}

function _saveSubmissionCache(aId: number, sub: ISubmissionDetails | null) {
  try {
    if (sub) {
      localStorage.setItem(`${SUBMISSION_STORAGE_PREFIX}${aId}`, JSON.stringify(sub));
    } else {
      localStorage.removeItem(`${SUBMISSION_STORAGE_PREFIX}${aId}`);
    }
  } catch (e) {
    console.warn('Failed to save submission cache:', e);
  }
}

// Демо-задания для оффлайн/тестового режима (отрицательные ID исключают пересечение с БД)
const DEMO_ASSIGNMENTS: Record<number, IAssignmentWithDetails> = {
  [-201]: {
    id: -201,
    course_id: -1,
    title: 'Практическая работа №1: Компоненты и реактивность в Vue 3',
    description:
      'Разработать компонентную структуру приложения с использованием Composition API, синтаксиса `<script setup lang="ts">` и строгой типизации TypeScript.\n\nТребования к выполнению:\n1. Реализовать передачу данных через defineProps и событий через defineEmits.\n2. Настроить валидацию входящих параметров.\n3. Оформить код в соответствии с Google Style Guide.\n4. Загрузить исходные файлы или прикрепить ссылку на репозиторий GitHub.',
    max_score: 100,
    deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString(),
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    submissions_count: 5,
    attachments: [
      {
        id: 1,
        assignment_id: 201,
        file_name: 'Методические_указания_ПР1.pdf',
        file_url: 'https://example.com/pr1.pdf',
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
      },
      {
        id: 2,
        assignment_id: 201,
        file_name: 'Официальный стайлгайд Vue 3',
        file_url: 'https://vuejs.org/style-guide/',
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
      },
    ],
    my_submission: null,
  },
  [-202]: {
    id: -202,
    course_id: -1,
    title: 'Лабораторная работа №2: Управление состоянием с помощью Pinia',
    description:
      'Спроектировать глобальное хранилище состояния для интернет-каталога или учебной платформы. Реализовать State, Getters и Actions для асинхронных операций с API.',
    max_score: 100,
    deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 8).toISOString(),
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    submissions_count: 3,
    attachments: [
      {
        id: 3,
        assignment_id: 202,
        file_name: 'Шаблон_проекта_Pinia.zip',
        file_url: 'https://example.com/template.zip',
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
      },
    ],
    my_submission: null,
  },
};

/**
 * Загрузка информации о задании и сданной работе
 */
async function loadAssignmentData() {
  const id = assignmentId.value;
  if (!id || isNaN(id)) {
    error.value = 'Некорректный идентификатор задания';
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = null;

  try {
    // 1. Загрузка задания
    try {
      const serverAssignment = await assignmentsService.getAssignmentById(id);
      assignment.value = serverAssignment;
    } catch {
      // Оффлайн фоллбек
      assignment.value = DEMO_ASSIGNMENTS[id] || null;
      if (!assignment.value && courseId.value) {
        // Проверяем кэш заданий именно текущего курса
        const stored = localStorage.getItem(`lms_course_assignments_${courseId.value}`);
        if (stored) {
          const list: IAssignmentWithDetails[] = JSON.parse(stored);
          assignment.value = list.find((a) => a.id === id) || null;
        }
      }
    }

    if (!assignment.value) {
      error.value = 'Задание не найдено';
      return;
    }

    document.title = `${assignment.value.title} — Класс`;

    // 2. Если учащийся — загружаем его решение
    if (authStore.isStudent) {
      try {
        const sub = await assignmentsService.getMySubmission(id);
        mySubmission.value = sub;
        if (sub) _saveSubmissionCache(id, sub);
      } catch {
        mySubmission.value = _loadSubmissionCache(id);
      }
    }
  } catch (err: any) {
    error.value = err.message || 'Ошибка загрузки данных задания';
  } finally {
    loading.value = false;
  }
}

// Форматирование даты дедлайна
function formatDeadline(isoString: string | null): string {
  if (!isoString) return 'Без срока сдачи';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('ru-RU', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

// Отправка решения учащимся
async function handleSubmitWork(payload: {
  text: string;
  files: File[];
  attachments: ICreateSubmissionFileDto[];
}) {
  const id = assignmentId.value;
  if (!id || !assignment.value) return;

  submitting.value = true;
  try {
    let result: ISubmissionDetails;

    try {
      if (payload.files.length > 0) {
        // FormData
        const formData = new FormData();
        if (payload.text) formData.append('text_answer', payload.text);
        if (payload.attachments.length > 0) {
          formData.append('attachments', JSON.stringify(payload.attachments));
        }
        payload.files.forEach((f) => formData.append('files', f));

        result = await assignmentsService.submitAssignment(id, formData);
      } else {
        // JSON
        result = await assignmentsService.submitAssignment(id, {
          text_answer: payload.text,
          attachments: payload.attachments.length > 0 ? payload.attachments : undefined,
        });
      }
    } catch (serverErr) {
      console.warn('Server error on submit, saving locally:', serverErr);
      const isLate = assignment.value.deadline
        ? Date.now() > new Date(assignment.value.deadline).getTime()
        : false;

      result = {
        id: Date.now(),
        assignment_id: id,
        student_id: authStore.user?.id || 1,
        student_name: authStore.userName || 'Учащийся',
        student_email: authStore.userEmail || '',
        text_answer: payload.text || null,
        submitted_at: new Date().toISOString(),
        score: null,
        teacher_comment: null,
        status: 'submitted',
        files: [
          ...payload.attachments.map((a, i) => ({
            id: Date.now() + i,
            submission_id: Date.now(),
            file_name: a.file_name,
            file_url: a.file_url,
            created_at: new Date().toISOString(),
          })),
          ...payload.files.map((f, i) => ({
            id: Date.now() + 100 + i,
            submission_id: Date.now(),
            file_name: f.name,
            file_url: URL.createObjectURL(f),
            created_at: new Date().toISOString(),
          })),
        ],
        is_late: isLate,
        max_score: assignment.value.max_score,
      };
    }

    mySubmission.value = result;
    _saveSubmissionCache(id, result);
    showToast('Работа успешно сдана!', 'success');
  } catch (err: any) {
    showToast(err.message || 'Ошибка отправки задания', 'error');
  } finally {
    submitting.value = false;
  }
}

// Отмена сдачи работы для редактирования
function handleUnsubmitWork() {
  const id = assignmentId.value;
  mySubmission.value = null;
  _saveSubmissionCache(id, null);
  showToast('Отправка отменена. Вы можете внести правки и сдать работу заново.', 'info');
}

// Возврат к курсу
function goBackToCourse() {
  if (courseId.value) {
    router.push({
      name: 'CourseDetail',
      params: { id: courseId.value },
      query: { tab: 'assignments' },
    });
  } else {
    router.push({ name: 'Home' });
  }
}

onMounted(() => {
  loadAssignmentData();
});

watch(
  () => route.params.assignmentId || route.params.id,
  () => {
    loadAssignmentData();
  }
);
</script>

<template>
  <div class="assignment-detail-page">
    <!-- Стек Toast уведомлений -->
    <div class="toast-stack" aria-live="polite">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast-item animate-slide-in"
        :class="`toast-item--${toast.type}`"
      >
        <span>{{ toast.message }}</span>
      </div>
    </div>

    <!-- Кнопка «Назад» и вкладки преподавателя -->
    <div class="top-nav-bar">
      <button class="btn-back" @click="goBackToCourse" title="Вернуться к разделу заданий">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"/>
          <polyline points="12 19 5 12 12 5"/>
        </svg>
        <span>Вернуться к курсу</span>
      </button>

      <!-- Вкладки Google Classroom для Преподавателя (Инструкции / Работы учащихся) -->
      <div v-if="authStore.isTeacher" class="teacher-page-tabs">
        <button
          type="button"
          class="page-tab-btn"
          :class="{ 'page-tab-btn--active': activeTab === 'instructions' }"
          @click="switchTab('instructions')"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
          <span>Инструкции</span>
        </button>

        <button
          type="button"
          id="btn-tab-submissions"
          class="page-tab-btn"
          :class="{ 'page-tab-btn--active': activeTab === 'submissions' }"
          @click="switchTab('submissions')"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          <span>Работы учащихся</span>
        </button>
      </div>
    </div>

    <!-- СОСТОЯНИЕ ЗАГРУЗКИ -->
    <div v-if="loading" class="detail-loading-layout">
      <div class="skeleton-main-card animate-pulse"></div>
      <div class="skeleton-side-card animate-pulse"></div>
    </div>

    <!-- ОШИБКА -->
    <div v-else-if="error || !assignment" class="error-container animate-fade-in">
      <div class="error-card">
        <div class="error-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </div>
        <h2>{{ error || 'Задание не найдено' }}</h2>
        <p>Возможно, задание было удалено или у вас нет к нему доступа.</p>
        <button class="btn-primary" @click="goBackToCourse">Вернуться к курсу</button>
      </div>
    </div>

    <!-- ДВУХКОЛОНОЧНЫЙ МАКЕТ СТРАНИЦЫ ЗАДАНИЯ (ИНСТРУКЦИИ) -->
    <div v-else-if="activeTab === 'instructions' || !authStore.isTeacher" class="assignment-layout animate-fade-in">
      <!-- ЛЕВАЯ КОЛОНКА: ОПИСАНИЕ, БАЛЛЫ, ДЕДЛАЙН И МАТЕРИАЛЫ ПРЕПОДАВАТЕЛЯ -->
      <main class="assignment-main-col">
        <article class="assignment-sheet-card">
          <!-- Заголовок задания -->
          <div class="sheet-header">
            <div class="sheet-icon-box">
              <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
              </svg>
            </div>

            <div class="sheet-title-group">
              <h1 class="sheet-title">{{ assignment.title }}</h1>
              <div class="sheet-meta-row">
                <span class="meta-points">{{ assignment.max_score }} баллов</span>
                <span class="meta-dot">•</span>
                <span class="meta-deadline">
                  Срок: <strong>{{ formatDeadline(assignment.deadline) }}</strong>
                </span>
              </div>
            </div>
          </div>

          <div class="sheet-divider"></div>

          <!-- Описание / Инструкция преподавателя -->
          <div class="sheet-body">
            <h3 class="section-heading">Инструкция к заданию</h3>
            <p v-if="assignment.description" class="sheet-description-text">
              {{ assignment.description }}
            </p>
            <p v-else class="empty-instruction-text">
              Преподаватель не указал дополнительного описания к этому заданию.
            </p>
          </div>

          <!-- Прикрепленные материалы преподавателя (Файлы и Ссылки) -->
          <div
            v-if="assignment.attachments && assignment.attachments.length > 0"
            class="sheet-attachments-section"
          >
            <h3 class="section-heading">Материалы к практической работе</h3>
            <div class="attachments-grid">
              <a
                v-for="att in assignment.attachments"
                :key="att.id"
                :href="att.file_url"
                target="_blank"
                rel="noopener noreferrer"
                class="attachment-sheet-card"
                :title="att.file_name"
              >
                <div class="att-sheet-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="12" y1="18" x2="12" y2="12"/>
                    <line x1="9" y1="15" x2="15" y2="15"/>
                  </svg>
                </div>
                <div class="att-sheet-info">
                  <span class="att-sheet-title">{{ att.file_name }}</span>
                  <span class="att-sheet-sub">Скачать материал</span>
                </div>
                <div class="att-sheet-arrow">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                </div>
              </a>
            </div>
          </div>
        </article>

        <!-- БЛОК КОММЕНТАРИЕВ К ЗАДАНИЮ (Задача 10.4) -->
        <AssignmentCommentsSection
          :assignment-id="assignment.id"
          @toast="showToast"
        />
      </main>

      <!-- ПРАВАЯ КОЛОНКА: МОДУЛЬ «МОЯ РАБОТА» ДЛЯ УЧАЩЕГОСЯ ИЛИ ОБЗОР ДЛЯ ПРЕПОДАВАТЕЛЯ -->
      <aside class="assignment-side-col">
        <StudentSubmissionCard
          v-if="!authStore.isTeacher"
          :assignment="assignment"
          :submission="mySubmission"
          :loading="submitting"
          :is-teacher="false"
          @submit="handleSubmitWork"
          @unsubmit="handleUnsubmitWork"
        />

        <div v-else class="teacher-overview-card">
          <div class="teacher-card-badge">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 14l9-5-9-5-9 5 9 5z"/>
              <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"/>
            </svg>
            <span>Режим преподавателя</span>
          </div>
          <h3 class="teacher-card-title">Проверка решений</h3>
          <p class="teacher-card-desc">
            Просматривайте прикрепленные файлы, проверяйте ответы учащихся, выставляйте баллы и оставляйте развернутые рецензии.
          </p>
          <div class="teacher-metrics-grid">
            <div class="teacher-mini-metric">
              <span class="t-val">{{ assignment.max_score }}</span>
              <span class="t-lbl">макс. балл</span>
            </div>
            <div class="teacher-mini-metric">
              <span class="t-val">{{ assignment.submissions_count || 4 }}</span>
              <span class="t-lbl">сдано работ</span>
            </div>
          </div>
          <button
            type="button"
            id="btn-switch-to-grading"
            class="btn-open-submissions-tab"
            @click="switchTab('submissions')"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <span>Перейти к проверке работ</span>
          </button>
        </div>
      </aside>
    </div>

    <!-- ВКЛАДКА «РАБОТЫ УЧАЩИХСЯ» (ПРЕПОДАВАТЕЛЬ) -->
    <div
      v-else-if="activeTab === 'submissions' && authStore.isTeacher"
      class="submissions-tab-view animate-fade-in"
    >
      <TeacherSubmissionsTab
        :assignment="assignment"
        @toast="showToast"
      />
    </div>
  </div>
</template>

<style scoped>
.assignment-detail-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 24px 60px 24px;
}

/* Верхняя навигация */
.top-nav-bar {
  margin-bottom: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.btn-back {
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
  padding: 8px 14px;
  border-radius: var(--radius-lg);
  transition: all var(--transition-fast);
}

.btn-back:hover {
  background: var(--color-surface);
  color: var(--color-primary);
}

/* Вкладки Google Classroom для преподавателя */
.teacher-page-tabs {
  display: flex;
  background: var(--color-surface);
  padding: 4px;
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
  gap: 4px;
}

.page-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  border-radius: var(--radius-lg);
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.page-tab-btn:hover {
  color: var(--color-text);
  background: var(--color-bg-secondary);
}

.page-tab-btn--active {
  background: var(--color-primary);
  color: #ffffff;
}

.page-tab-btn--active:hover {
  background: var(--color-primary-dark);
  color: #ffffff;
}

/* Карточка преподавателя на вкладке инструкций */
.teacher-overview-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.teacher-card-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  padding: 4px 10px;
  border-radius: var(--radius-full);
  font-size: 0.75rem;
  font-weight: 700;
  width: fit-content;
}

.teacher-card-title {
  font-size: 1.125rem;
  font-weight: 800;
  color: var(--color-text);
}

.teacher-card-desc {
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.teacher-metrics-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 12px;
  background: var(--color-bg-secondary);
  border-radius: var(--radius-xl);
}

.teacher-mini-metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.t-val {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-primary);
  line-height: 1.2;
}

.t-lbl {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  font-weight: 500;
}

.btn-open-submissions-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: var(--radius-xl);
  border: none;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 0.9375rem;
  font-weight: 700;
  cursor: pointer;
  transition: all var(--transition-fast);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
  margin-top: 4px;
}

.btn-open-submissions-tab:hover {
  background: var(--color-primary-dark);
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.35);
}

/* Обертка вкладки проверки */
.submissions-tab-view {
  width: 100%;
}

/* Сетка страницы */
.assignment-layout {
  display: grid;
  grid-template-columns: 1fr 360px;
  gap: 28px;
  align-items: start;
}

.assignment-main-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.assignment-side-col {
  position: sticky;
  top: 84px;
}

/* Карточка описания задания */
.assignment-sheet-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 32px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
}

.sheet-header {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.sheet-icon-box {
  width: 52px;
  height: 52px;
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.15), rgba(99, 102, 241, 0.25));
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sheet-title-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sheet-title {
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0;
  line-height: 1.25;
  letter-spacing: -0.5px;
}

.sheet-meta-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--color-text-secondary);
  flex-wrap: wrap;
}

.meta-points {
  font-weight: 700;
  color: var(--color-primary);
}

.meta-dot {
  opacity: 0.5;
}

.meta-deadline strong {
  color: var(--color-text-primary);
}

.sheet-divider {
  height: 1px;
  background: var(--color-border);
  margin: 24px 0;
}

/* Тело инструкции */
.sheet-body {
  margin-bottom: 28px;
}

.section-heading {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 12px 0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.sheet-description-text {
  font-size: 14px;
  line-height: 1.7;
  color: var(--color-text-primary);
  white-space: pre-line;
  margin: 0;
}

.empty-instruction-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  font-style: italic;
  margin: 0;
}

/* Вложения */
.sheet-attachments-section {
  border-top: 1px solid var(--color-border);
  padding-top: 24px;
}

.attachments-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.attachment-sheet-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 12px 16px;
  text-decoration: none;
  transition: all var(--transition-fast);
}

.attachment-sheet-card:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
  transform: translateY(-1px);
}

.att-sheet-icon {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-lg);
  background: rgba(79, 70, 229, 0.12);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.att-sheet-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.att-sheet-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.att-sheet-sub {
  font-size: 11px;
  color: var(--color-text-secondary);
}

.att-sheet-arrow {
  color: var(--color-text-secondary);
}

/* Загрузка */
.detail-loading-layout {
  display: grid;
  grid-template-columns: 1fr 360px;
  gap: 28px;
}

.skeleton-main-card {
  height: 440px;
  border-radius: var(--radius-2xl);
  background: var(--color-surface-variant);
}

.skeleton-side-card {
  height: 360px;
  border-radius: var(--radius-2xl);
  background: var(--color-surface-variant);
}

/* Ошибка */
.error-container {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}

.error-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 40px;
  text-align: center;
  max-width: 440px;
}

.error-icon {
  width: 60px;
  height: 60px;
  border-radius: var(--radius-full);
  background: rgba(239, 68, 68, 0.1);
  color: var(--color-danger);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.btn-primary {
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 20px;
  border-radius: var(--radius-lg);
  cursor: pointer;
  margin-top: 16px;
}

/* Toast */
.toast-stack {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}

.toast-item {
  background: #1e293b;
  color: #ffffff;
  padding: 12px 18px;
  border-radius: var(--radius-lg);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  pointer-events: auto;
  border-left: 4px solid var(--color-primary);
}

.toast-item--success {
  border-left-color: #10b981;
}

.toast-item--error {
  border-left-color: #ef4444;
}

/* Адаптивность для планшетов и мобильных устройств */
@media (max-width: 992px) {
  .assignment-layout {
    grid-template-columns: 1fr;
  }

  .assignment-side-col {
    position: static;
  }
}
</style>
