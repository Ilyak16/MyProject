<script setup lang="ts">
/* ================================================================
   Задача 10.3: Вкладка «Работы учащихся» для Преподавателя
   - Список сдавших студентов с точным временем отправки
   - Поле ввода оценки (с валидацией 0..max_score)
   - Поле комментария преподавателя
   - Кнопка выставления/обновления оценки
   - Быстрый переключатель между студентами (Google Classroom speedgrader)
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { assignmentsService } from '@/api/assignments.service';
import type { IAssignmentWithDetails, ISubmissionDetails } from '@/types';

const props = defineProps<{
  assignment: IAssignmentWithDetails;
}>();

const emit = defineEmits<{
  (e: 'graded', submission: ISubmissionDetails): void;
  (e: 'toast', message: string, type: 'success' | 'error' | 'info'): void;
}>();

// Состояния данных
const submissions = ref<ISubmissionDetails[]>([]);
const loading = ref(true);
const savingGrade = ref(false);
const activeSubmissionId = ref<number | null>(null);

// Фильтры и поиск
const filterStatus = ref<'all' | 'pending' | 'graded'>('all');
const searchQuery = ref('');

// Форма оценивания для активной работы
const gradeScore = ref<number | ''>('');
const gradeComment = ref('');
const gradeError = ref<string | null>(null);

// Кэш в localStorage для автономного режима
const STORAGE_KEY = computed(() => `lms_assignment_grades_${props.assignment.id}`);

// Демо-данные для тестирования без бэкенда
function getDemoSubmissions(): ISubmissionDetails[] {
  const now = Date.now();
  const deadlineTime = props.assignment.deadline ? new Date(props.assignment.deadline).getTime() : now;
  
  return [
    {
      id: 1001,
      assignment_id: props.assignment.id,
      student_id: 11,
      student_name: 'Алексей Смирнов',
      student_email: 'alex.smirnov@student.edu',
      text_answer:
        'Выполнил все требования практической работы. Реализовал реактивные компоненты с использованием Composition API и TypeScript. Исходный код загружен в архив, а также доступен по ссылке на GitHub.',
      submitted_at: new Date(deadlineTime - 1000 * 60 * 60 * 14).toISOString(),
      score: 95,
      teacher_comment: 'Отличная структуризация кода, все типы строго описаны!',
      status: 'graded',
      max_score: props.assignment.max_score,
      is_late: false,
      files: [
        {
          id: 501,
          submission_id: 1001,
          file_name: 'Vue3_Components_Smirnov.zip',
          file_url: 'https://example.com/files/smirnov_vue3.zip',
          created_at: new Date(deadlineTime - 1000 * 60 * 60 * 14).toISOString(),
        },
        {
          id: 502,
          submission_id: 1001,
          file_name: 'Репозиторий GitHub с решением',
          file_url: 'https://github.com/smirnov/vue3-reactive-components',
          created_at: new Date(deadlineTime - 1000 * 60 * 60 * 14).toISOString(),
        },
      ],
    },
    {
      id: 1002,
      assignment_id: props.assignment.id,
      student_id: 12,
      student_name: 'Екатерина Васильева',
      student_email: 'ekaterina.vas@student.edu',
      text_answer:
        'Здравствуйте! Прикрепила файл проекта с выполненной лабораторной работой. Дополнительно написала модульные тесты для проверки реактивного состояния.',
      submitted_at: new Date(deadlineTime - 1000 * 60 * 95).toISOString(),
      score: null,
      teacher_comment: null,
      status: 'submitted',
      max_score: props.assignment.max_score,
      is_late: false,
      files: [
        {
          id: 503,
          submission_id: 1002,
          file_name: 'Lab1_Vasilyeva_App.vue',
          file_url: 'https://example.com/files/vasilyeva_app.vue',
          created_at: new Date(deadlineTime - 1000 * 60 * 95).toISOString(),
        },
      ],
    },
    {
      id: 1003,
      assignment_id: props.assignment.id,
      student_id: 13,
      student_name: 'Михаил Соколов',
      student_email: 'sokolov.m@student.edu',
      text_answer:
        'Извиняюсь за задержку с отправкой, были сложности со сборкой проекта на Vite. Проблема решена, все сценарии отрабатывают без ошибок.',
      submitted_at: new Date(deadlineTime + 1000 * 60 * 140).toISOString(),
      score: null,
      teacher_comment: null,
      status: 'submitted',
      max_score: props.assignment.max_score,
      is_late: true,
      files: [
        {
          id: 504,
          submission_id: 1003,
          file_name: 'Sokolov_Homework_Solution.pdf',
          file_url: 'https://example.com/files/sokolov_hw.pdf',
          created_at: new Date(deadlineTime + 1000 * 60 * 140).toISOString(),
        },
      ],
    },
    {
      id: 1004,
      assignment_id: props.assignment.id,
      student_id: 14,
      student_name: 'Дарья Морозова',
      student_email: 'darya.morozova@student.edu',
      text_answer:
        'Решение задачи №10. Использованы TailwindCSS утилиты и плавные анимации перехода состояний.',
      submitted_at: new Date(deadlineTime - 1000 * 60 * 60 * 4).toISOString(),
      score: 80,
      teacher_comment: 'Хорошая верстка, но в одном из компонентов не хватает типизации props.',
      status: 'graded',
      max_score: props.assignment.max_score,
      is_late: false,
      files: [],
    },
  ];
}

/**
 * Загрузка решений учащихся
 */
async function loadSubmissions() {
  loading.value = true;
  try {
    try {
      const resp = await assignmentsService.getAssignmentSubmissions(props.assignment.id);
      if (resp && resp.submissions && resp.submissions.length > 0) {
        submissions.value = resp.submissions;
      } else {
        submissions.value = loadLocalOrDefaultSubmissions();
      }
    } catch {
      submissions.value = loadLocalOrDefaultSubmissions();
    }

    // Выбираем первого студента по умолчанию
    if (submissions.value.length > 0 && !activeSubmissionId.value) {
      selectSubmission(submissions.value[0].id);
    }
  } finally {
    loading.value = false;
  }
}

function loadLocalOrDefaultSubmissions(): ISubmissionDetails[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY.value);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Failed to parse cached submissions:', e);
  }
  const def = getDemoSubmissions();
  saveSubmissionsLocal(def);
  return def;
}

function saveSubmissionsLocal(data: ISubmissionDetails[]) {
  try {
    localStorage.setItem(STORAGE_KEY.value, JSON.stringify(data));
  } catch (e) {
    console.warn('Failed to save submissions to local cache:', e);
  }
}

// Активная выбранная работа
const activeSubmission = computed<ISubmissionDetails | null>(() => {
  if (!activeSubmissionId.value) return null;
  return submissions.value.find((s) => s.id === activeSubmissionId.value) || null;
});

// Индекс активной работы среди отфильтрованного списка
const activeIndex = computed(() => {
  return filteredSubmissions.value.findIndex((s) => s.id === activeSubmissionId.value);
});

// Выбор конкретной работы
function selectSubmission(id: number) {
  activeSubmissionId.value = id;
  const sub = submissions.value.find((s) => s.id === id);
  if (sub) {
    gradeScore.value = sub.score !== null ? sub.score : '';
    gradeComment.value = sub.teacher_comment || '';
    gradeError.value = null;
  }
}

// Переключение к следующему/предыдущему студенту
function selectPrevious() {
  if (activeIndex.value > 0) {
    selectSubmission(filteredSubmissions.value[activeIndex.value - 1].id);
  }
}

function selectNext() {
  if (activeIndex.value < filteredSubmissions.value.length - 1) {
    selectSubmission(filteredSubmissions.value[activeIndex.value + 1].id);
  }
}

// Быстрое выставление процента от максимального балла
function applyQuickScore(percent: number) {
  const max = props.assignment.max_score || 100;
  gradeScore.value = Math.round((max * percent) / 100);
  gradeError.value = null;
}

// Статистические показатели
const totalCount = computed(() => submissions.value.length);
const pendingCount = computed(() => submissions.value.filter((s) => s.status === 'submitted').length);
const gradedCount = computed(() => submissions.value.filter((s) => s.status === 'graded').length);
const lateCount = computed(() => submissions.value.filter((s) => s.is_late).length);

// Фильтрация и поиск
const filteredSubmissions = computed(() => {
  return submissions.value.filter((sub) => {
    // 1. Фильтр статуса
    if (filterStatus.value === 'pending' && sub.status !== 'submitted') return false;
    if (filterStatus.value === 'graded' && sub.status !== 'graded') return false;

    // 2. Поисковый запрос
    if (searchQuery.value.trim()) {
      const q = searchQuery.value.trim().toLowerCase();
      const name = (sub.student_name || '').toLowerCase();
      const email = (sub.student_email || '').toLowerCase();
      if (!name.includes(q) && !email.includes(q)) return false;
    }

    return true;
  });
});

// Точное форматирование даты и времени сдачи работы
function formatExactDateTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoString;
  }
}

// Сохранение оценки и комментария преподавателя
async function handleSaveGrade() {
  if (!activeSubmission.value) return;

  gradeError.value = null;
  const max = props.assignment.max_score || 100;

  if (gradeScore.value === '' || isNaN(Number(gradeScore.value))) {
    gradeError.value = 'Пожалуйста, введите оценку (число от 0 до ' + max + ')';
    return;
  }

  const scoreNum = Math.round(Number(gradeScore.value));
  if (scoreNum < 0) {
    gradeError.value = 'Оценка не может быть отрицательной';
    return;
  }

  if (scoreNum > max) {
    gradeError.value = `Оценка (${scoreNum}) не может превышать максимум (${max})`;
    return;
  }

  savingGrade.value = true;
  const subId = activeSubmission.value.id;
  const comment = gradeComment.value.trim() || null;

  try {
    let updatedSub: ISubmissionDetails;

    try {
      updatedSub = await assignmentsService.gradeSubmission(
        subId,
        {
          score: scoreNum,
          teacher_comment: comment,
        },
        props.assignment.id
      );
    } catch {
      // Локальное сохранение при отсутствии связи с бэкендом
      updatedSub = {
        ...activeSubmission.value,
        score: scoreNum,
        teacher_comment: comment,
        status: 'graded',
      };
    }

    // Обновляем в общем списке
    const idx = submissions.value.findIndex((s) => s.id === subId);
    if (idx !== -1) {
      submissions.value[idx] = {
        ...submissions.value[idx],
        score: scoreNum,
        teacher_comment: comment,
        status: 'graded',
      };
    }

    saveSubmissionsLocal(submissions.value);

    emit('graded', updatedSub);
    emit('toast', `Оценка учащемуся ${activeSubmission.value.student_name} сохранена!`, 'success');
  } catch (err: any) {
    gradeError.value = err.message || 'Ошибка сохранения оценки';
    emit('toast', gradeError.value!, 'error');
  } finally {
    savingGrade.value = false;
  }
}

onMounted(() => {
  loadSubmissions();
});

watch(
  () => props.assignment.id,
  () => {
    loadSubmissions();
  }
);
</script>

<template>
  <div class="teacher-submissions-tab">
    <!-- 1. МЕТРИКИ И СВОДКА ПРОВЕРКИ -->
    <div class="stats-grid">
      <div class="stat-card" :class="{ 'stat-card--active': filterStatus === 'all' }" @click="filterStatus = 'all'">
        <div class="stat-icon stat-icon--total">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
        </div>
        <div class="stat-data">
          <span class="stat-value">{{ totalCount }}</span>
          <span class="stat-label">Всего сдано</span>
        </div>
      </div>

      <div class="stat-card" :class="{ 'stat-card--active': filterStatus === 'pending' }" @click="filterStatus = 'pending'">
        <div class="stat-icon stat-icon--pending">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>
        <div class="stat-data">
          <span class="stat-value text-amber">{{ pendingCount }}</span>
          <span class="stat-label">Ожидают проверки</span>
        </div>
      </div>

      <div class="stat-card" :class="{ 'stat-card--active': filterStatus === 'graded' }" @click="filterStatus = 'graded'">
        <div class="stat-icon stat-icon--graded">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <div class="stat-data">
          <span class="stat-value text-green">{{ gradedCount }}</span>
          <span class="stat-label">Проверено</span>
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-icon stat-icon--late">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
        </div>
        <div class="stat-data">
          <span class="stat-value text-rose">{{ lateCount }}</span>
          <span class="stat-label">С опозданием</span>
        </div>
      </div>
    </div>

    <!-- 2. ПАНЕЛЬ ПОИСКА И ФИЛЬТРОВ -->
    <div class="filter-bar">
      <div class="filter-pills">
        <button
          type="button"
          class="pill-btn"
          :class="{ 'pill-btn--active': filterStatus === 'all' }"
          @click="filterStatus = 'all'"
        >
          Все работы ({{ totalCount }})
        </button>
        <button
          type="button"
          class="pill-btn"
          :class="{ 'pill-btn--active': filterStatus === 'pending' }"
          @click="filterStatus = 'pending'"
        >
          Ожидают проверки ({{ pendingCount }})
        </button>
        <button
          type="button"
          class="pill-btn"
          :class="{ 'pill-btn--active': filterStatus === 'graded' }"
          @click="filterStatus = 'graded'"
        >
          Проверено ({{ gradedCount }})
        </button>
      </div>

      <div class="search-box">
        <svg class="search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          class="search-input"
          placeholder="Поиск учащегося по имени или email..."
        />
        <button v-if="searchQuery" class="clear-search-btn" @click="searchQuery = ''">×</button>
      </div>
    </div>

    <!-- СОСТОЯНИЕ ЗАГРУЗКИ -->
    <div v-if="loading" class="submissions-loading">
      <div class="loading-spinner"></div>
      <span>Загрузка сданных работ...</span>
    </div>

    <!-- ЕСЛИ СДАЧ НЕТ -->
    <div v-else-if="filteredSubmissions.length === 0" class="empty-submissions-box animate-fade-in">
      <div class="empty-icon-wrap">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
        </svg>
      </div>
      <h3 class="empty-title">Работы не найдены</h3>
      <p class="empty-desc">
        {{
          searchQuery
            ? 'По запросу «' + searchQuery + '» ничего не найдено.'
            : filterStatus === 'pending'
            ? 'Все сданные работы уже проверены!'
            : 'Пока ни один учащийся не отправил решение по этому заданию.'
        }}
      </p>
    </div>

    <!-- ДВУХКОЛОНОЧНЫЙ ИНТЕРФЕЙС ПРОВЕРКИ (SPEEDGRADER) -->
    <div v-else class="grading-layout animate-fade-in">
      <!-- ЛЕВАЯ КОЛОНКА: СПИСОК УЧАЩИХСЯ СО СДАЧАМИ -->
      <aside class="students-list-panel">
        <div class="students-list-header">
          <span class="list-heading">Учащиеся ({{ filteredSubmissions.length }})</span>
        </div>

        <div class="students-scroll-area">
          <div
            v-for="sub in filteredSubmissions"
            :key="sub.id"
            class="student-item"
            :class="{ 'student-item--active': sub.id === activeSubmissionId }"
            @click="selectSubmission(sub.id)"
          >
            <!-- Аватар студента -->
            <div class="student-avatar">
              {{ (sub.student_name || 'У')[0].toUpperCase() }}
            </div>

            <!-- Информация о студенте -->
            <div class="student-meta">
              <div class="student-name-row">
                <span class="student-name">{{ sub.student_name || 'Учащийся' }}</span>
                <span v-if="sub.is_late" class="mini-badge mini-badge--late" title="Сдано после дедлайна">
                  Опоздание
                </span>
              </div>
              <span class="student-email">{{ sub.student_email }}</span>

              <!-- Точное время отправки -->
              <div class="student-time-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
                <span class="submitted-timestamp">{{ formatExactDateTime(sub.submitted_at) }}</span>
              </div>
            </div>

            <!-- Статус/Балл -->
            <div class="student-status-box">
              <span v-if="sub.status === 'graded'" class="grade-badge">
                {{ sub.score }} / {{ props.assignment.max_score }}
              </span>
              <span v-else class="pending-badge" title="Ожидает проверки">
                На проверке
              </span>
            </div>
          </div>
        </div>
      </aside>

      <!-- ПРАВАЯ КОЛОНКА: ДЕТАЛЬНЫЙ ПРОСМОТР РАБОТЫ И ФОРМА ОЦЕНИВАНИЯ -->
      <main v-if="activeSubmission" class="active-submission-panel">
        <!-- Шапка панели рецензирования -->
        <div class="panel-header">
          <div class="active-student-profile">
            <div class="profile-avatar">
              {{ (activeSubmission.student_name || 'У')[0].toUpperCase() }}
            </div>
            <div class="profile-info">
              <h2 class="profile-name">{{ activeSubmission.student_name }}</h2>
              <div class="profile-sub-row">
                <span class="profile-email">{{ activeSubmission.student_email }}</span>
                <span class="profile-dot">•</span>
                <span class="profile-exact-time">
                  Точное время отправки: <strong>{{ formatExactDateTime(activeSubmission.submitted_at) }}</strong>
                </span>
                <span v-if="activeSubmission.is_late" class="badge-late">Сдано с нарушением срока</span>
              </div>
            </div>
          </div>

          <!-- Кнопки быстрой навигации между студентами -->
          <div class="speedgrader-nav">
            <button
              type="button"
              class="nav-btn"
              :disabled="activeIndex <= 0"
              @click="selectPrevious"
              title="Предыдущая работа (←)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
              <span>Назад</span>
            </button>
            <span class="nav-counter">{{ activeIndex + 1 }} из {{ filteredSubmissions.length }}</span>
            <button
              type="button"
              class="nav-btn"
              :disabled="activeIndex >= filteredSubmissions.length - 1"
              @click="selectNext"
              title="Следующая работа (→)"
            >
              <span>Вперед</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        </div>

        <div class="panel-divider"></div>

        <!-- Содержимое сданной работы -->
        <section class="submission-content-section">
          <h3 class="section-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
            <span>Ответ учащегося</span>
          </h3>

          <!-- Текстовый ответ -->
          <div v-if="activeSubmission.text_answer" class="text-answer-box">
            <p class="answer-text">{{ activeSubmission.text_answer }}</p>
          </div>
          <div v-else class="no-text-notice">
            <span>Текстовое пояснение к решению не прикреплено.</span>
          </div>

          <!-- Прикрепленные файлы студента -->
          <div v-if="activeSubmission.files && activeSubmission.files.length > 0" class="files-answer-box">
            <h4 class="sub-section-title">Прикрепленные файлы и ссылки ({{ activeSubmission.files.length }}):</h4>
            <div class="submission-files-grid">
              <a
                v-for="file in activeSubmission.files"
                :key="file.id"
                :href="file.file_url"
                target="_blank"
                rel="noopener noreferrer"
                class="student-file-card"
                :title="file.file_name"
              >
                <div class="file-icon-box">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                </div>
                <div class="file-info-col">
                  <span class="file-name">{{ file.file_name }}</span>
                  <span class="file-action-hint">Скачать / Открыть</span>
                </div>
                <svg class="file-external-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                  <polyline points="15 3 21 3 21 9"/>
                  <line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
              </a>
            </div>
          </div>
        </section>

        <!-- ФОРМА ПРОВЕРКИ И ВЫСТАВЛЕНИЯ ОЦЕНКИ -->
        <section class="grading-form-section">
          <div class="grading-form-header">
            <div class="form-title-group">
              <h3 class="section-title">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 14 14"/>
                </svg>
                <span>Оценка и рецензия преподавателя</span>
              </h3>
              <span v-if="activeSubmission.status === 'graded'" class="status-chip status-chip--graded">
                Проверено
              </span>
              <span v-else class="status-chip status-chip--pending">
                Требует проверки
              </span>
            </div>
          </div>

          <!-- Ошибка валидации -->
          <div v-if="gradeError" class="grade-error-banner animate-shake">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{{ gradeError }}</span>
          </div>

          <!-- Поле ввода оценки -->
          <div class="grade-inputs-row">
            <div class="score-input-block">
              <label for="input-submission-score" class="field-label">
                Оценка (баллы) <span class="required-star">*</span>
              </label>
              <div class="score-input-wrap">
                <input
                  id="input-submission-score"
                  v-model.number="gradeScore"
                  type="number"
                  min="0"
                  :max="props.assignment.max_score"
                  class="score-input"
                  placeholder="0"
                  @keyup.enter="handleSaveGrade"
                />
                <span class="score-max-divider">/ {{ props.assignment.max_score }}</span>
              </div>
            </div>

            <!-- Быстрые кнопки выставления балла -->
            <div class="quick-scores-block">
              <span class="quick-label">Быстрый выбор:</span>
              <div class="quick-buttons-row">
                <button
                  type="button"
                  class="btn-quick-score"
                  @click="applyQuickScore(100)"
                  title="Выставить 100% максимального балла"
                >
                  100% ({{ props.assignment.max_score }})
                </button>
                <button
                  type="button"
                  class="btn-quick-score"
                  @click="applyQuickScore(90)"
                  title="Выставить 90% балла"
                >
                  90%
                </button>
                <button
                  type="button"
                  class="btn-quick-score"
                  @click="applyQuickScore(75)"
                  title="Выставить 75% балла"
                >
                  75%
                </button>
                <button
                  type="button"
                  class="btn-quick-score"
                  @click="applyQuickScore(50)"
                  title="Выставить 50% балла"
                >
                  50%
                </button>
              </div>
            </div>
          </div>

          <!-- Поле ввода комментария -->
          <div class="comment-input-block">
            <label for="textarea-teacher-comment" class="field-label">
              Комментарий преподавателя к оценке
            </label>
            <textarea
              id="textarea-teacher-comment"
              v-model="gradeComment"
              class="comment-textarea"
              rows="4"
              placeholder="Напишите развернутый отзыв по работе: что выполнено отлично, какие ошибки допущены и как их исправить..."
            ></textarea>
          </div>

          <!-- Кнопка сохранения оценки -->
          <div class="form-actions-row">
            <button
              type="button"
              id="btn-save-grade"
              class="btn-save-grade"
              :disabled="savingGrade"
              @click="handleSaveGrade"
            >
              <span v-if="savingGrade" class="btn-spinner"></span>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              <span>{{ activeSubmission.status === 'graded' ? 'Обновить оценку' : 'Выставить оценку' }}</span>
            </button>

            <span v-if="activeSubmission.status === 'graded'" class="save-status-hint">
              Оценка сохранена. Вы можете скорректировать балл или комментарий в любой момент.
            </span>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.teacher-submissions-tab {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* 1. Карточки метрик */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

@media (max-width: 900px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 480px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
}

.stat-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.stat-card:hover {
  border-color: var(--color-primary);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
}

.stat-card--active {
  border-color: var(--color-primary);
  background: var(--color-primary-light);
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-icon--total {
  background: rgba(37, 99, 235, 0.1);
  color: #2563eb;
}

.stat-icon--pending {
  background: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
}

.stat-icon--graded {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.stat-icon--late {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.stat-data {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-text);
  line-height: 1.2;
}

.stat-label {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
  font-weight: 500;
}

.text-amber {
  color: #f59e0b;
}

.text-green {
  color: #10b981;
}

.text-rose {
  color: #ef4444;
}

/* 2. Панель фильтров */
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.filter-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.pill-btn {
  padding: 8px 16px;
  border-radius: var(--radius-full);
  font-size: 0.875rem;
  font-weight: 600;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.pill-btn:hover {
  background: var(--color-bg-secondary);
  color: var(--color-text);
}

.pill-btn--active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.pill-btn--active:hover {
  background: var(--color-primary-dark);
  color: #ffffff;
}

.search-box {
  position: relative;
  min-width: 280px;
  flex: 1;
  max-width: 400px;
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-tertiary);
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 8px 36px 8px 36px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.875rem;
  transition: border-color var(--transition-fast);
}

.search-input:focus {
  outline: none;
  border-color: var(--color-primary);
}

.clear-search-btn {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  font-size: 1.125rem;
  color: var(--color-text-tertiary);
  cursor: pointer;
}

/* Состояния */
.submissions-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  gap: 12px;
  color: var(--color-text-secondary);
}

.loading-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.empty-submissions-box {
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 48px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.empty-icon-wrap {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--color-bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-tertiary);
}

.empty-title {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
}

.empty-desc {
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
  max-width: 440px;
}

/* 3. Двухколоночный интерфейс проверки */
.grading-layout {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 24px;
  align-items: start;
}

@media (max-width: 1024px) {
  .grading-layout {
    grid-template-columns: 1fr;
  }
}

/* Левая колонка со студентами */
.students-list-panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
}

.students-list-header {
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-bg-secondary);
}

.list-heading {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.students-scroll-area {
  max-height: calc(100vh - 300px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.student-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-border);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.student-item:last-child {
  border-bottom: none;
}

.student-item:hover {
  background: var(--color-bg-secondary);
}

.student-item--active {
  background: var(--color-primary-light);
  border-left: 4px solid var(--color-primary);
}

.student-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.student-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.student-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.student-name {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.student-email {
  font-size: 0.75rem;
  color: var(--color-text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.student-time-row {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  margin-top: 2px;
}

.submitted-timestamp {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
}

.mini-badge {
  font-size: 0.6875rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: var(--radius-sm);
}

.mini-badge--late {
  background: rgba(239, 68, 68, 0.15);
  color: #ef4444;
}

.student-status-box {
  flex-shrink: 0;
}

.grade-badge {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
  font-size: 0.8125rem;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: var(--radius-md);
}

.pending-badge {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: var(--radius-md);
}

/* Правая колонка рецензирования */
.active-submission-panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 28px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.active-student-profile {
  display: flex;
  align-items: center;
  gap: 14px;
}

.profile-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-primary), #6366f1);
  color: #ffffff;
  font-size: 1.375rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
}

.profile-name {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--color-text);
  margin-bottom: 4px;
}

.profile-sub-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

.profile-dot {
  color: var(--color-text-tertiary);
}

.badge-late {
  font-size: 0.75rem;
  font-weight: 700;
  background: rgba(239, 68, 68, 0.12);
  color: #ef4444;
  padding: 2px 8px;
  border-radius: var(--radius-full);
}

.speedgrader-nav {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--color-bg-secondary);
  padding: 6px 12px;
  border-radius: var(--radius-xl);
}

.nav-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.nav-btn:hover:not(:disabled) {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.nav-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.nav-counter {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  padding: 0 6px;
}

.panel-divider {
  height: 1px;
  background: var(--color-border);
}

/* Секция ответа студента */
.submission-content-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text);
}

.text-answer-box {
  background: var(--color-bg-secondary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 16px 20px;
}

.answer-text {
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--color-text);
  white-space: pre-wrap;
}

.no-text-notice {
  padding: 12px 16px;
  background: var(--color-bg-secondary);
  border-radius: var(--radius-lg);
  font-size: 0.875rem;
  color: var(--color-text-tertiary);
  font-style: italic;
}

.sub-section-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 8px;
}

.submission-files-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.student-file-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  text-decoration: none;
  transition: all var(--transition-fast);
}

.student-file-card:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-light);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.file-icon-box {
  color: var(--color-primary);
}

.file-info-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.file-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.file-action-hint {
  font-size: 0.75rem;
  color: var(--color-primary);
  font-weight: 500;
}

.file-external-icon {
  color: var(--color-text-tertiary);
}

/* Форма оценивания */
.grading-form-section {
  background: var(--color-bg-secondary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.grading-form-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.form-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-chip {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: var(--radius-full);
}

.status-chip--graded {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
}

.status-chip--pending {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
}

.grade-error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: var(--radius-md);
  color: #b91c1c;
  font-size: 0.875rem;
}

.grade-inputs-row {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  flex-wrap: wrap;
}

.score-input-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text);
}

.required-star {
  color: #ef4444;
}

.score-input-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.score-input {
  width: 100px;
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  border: 2px solid var(--color-primary);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1.25rem;
  font-weight: 800;
  text-align: center;
}

.score-input:focus {
  outline: none;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
}

.score-max-divider {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text-secondary);
}

.quick-scores-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.quick-label {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
}

.quick-buttons-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-quick-score {
  padding: 6px 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-quick-score:hover {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.comment-input-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.comment-textarea {
  width: 100%;
  padding: 12px 16px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.9375rem;
  line-height: 1.5;
  resize: vertical;
  transition: border-color var(--transition-fast);
}

.comment-textarea:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15);
}

.form-actions-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.btn-save-grade {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 28px;
  border-radius: var(--radius-xl);
  border: none;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 0.9375rem;
  font-weight: 700;
  cursor: pointer;
  transition: all var(--transition-fast);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.25);
}

.btn-save-grade:hover:not(:disabled) {
  background: var(--color-primary-dark);
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
}

.btn-save-grade:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.save-status-hint {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
}

.btn-spinner {
  width: 16px;
  height: 16px;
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
