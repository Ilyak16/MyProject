<script setup lang="ts">
/* ================================================================
   Задача 11.1: Раздел «Оценки / Журнал» и экспорт в CSV (CourseGradesTab)
   - Матрица успеваемости: список учащихся × список заданий
   - Выставленные баллы, статусы, даты сдачи, средние баллы
   - Кнопка экспорта в CSV (UTF-8 BOM для Microsoft Excel)
   - Поиск и сортировка учащихся
   - Быстрое редактирование оценки в модальном окне
   - Поддержка оффлайн-кэширования и пересчета суммарных показателей
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { gradebookService } from '@/api/gradebook.service';
import { assignmentsService } from '@/api/assignments.service';
import type {
  ICourseWithDetails,
  IGradebookResponse,
  IGradebookStudentRow,
  IGradebookAssignmentColumn,
  IGradebookItem,
} from '@/types';

const props = defineProps<{
  course: ICourseWithDetails;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toast', message: string, type: 'success' | 'error' | 'info'): void;
}>();

const router = useRouter();

// Состояния
const gradebook = ref<IGradebookResponse | null>(null);
const loading = ref(true);
const exportingCsv = ref(false);
const searchQuery = ref('');
const sortBy = ref<'name-asc' | 'name-desc' | 'score-desc' | 'score-asc' | 'percent-desc'>('name-asc');

// Модальное окно быстрого выставления/редактирования оценки
const selectedCell = ref<{
  student: IGradebookStudentRow;
  assignment: IGradebookAssignmentColumn;
  grade: IGradebookItem;
} | null>(null);

const editScore = ref<number | ''>('');
const editComment = ref('');
const savingGrade = ref(false);
const editError = ref<string | null>(null);

// Ключ кэша
const STORAGE_KEY = computed(() => `lms_course_gradebook_${props.course.id}`);

// Демо-данные журнала для тестирования без бэкенда
function getDemoGradebook(): IGradebookResponse {
  const assignments: IGradebookAssignmentColumn[] = [
    {
      id: 201,
      title: 'ПР №1: Компоненты Vue 3',
      max_score: 100,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3).toISOString(),
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    },
    {
      id: 202,
      title: 'Лаб №2: Хранилище Pinia',
      max_score: 100,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 8).toISOString(),
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    },
    {
      id: 203,
      title: 'Практикум: REST API и Axios',
      max_score: 50,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    },
  ];

  const students: IGradebookStudentRow[] = [
    {
      student_id: 11,
      student_name: 'Алексей Смирнов',
      student_email: 'alex.smirnov@student.edu',
      grades: [
        {
          assignment_id: 201,
          assignment_title: 'ПР №1: Компоненты Vue 3',
          submission_id: 1001,
          status: 'graded',
          score: 95,
          max_score: 100,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
          is_late: false,
        },
        {
          assignment_id: 202,
          assignment_title: 'Лаб №2: Хранилище Pinia',
          submission_id: 1005,
          status: 'graded',
          score: 88,
          max_score: 100,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
          is_late: false,
        },
        {
          assignment_id: 203,
          assignment_title: 'Практикум: REST API и Axios',
          submission_id: 1008,
          status: 'submitted',
          score: null,
          max_score: 50,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
          is_late: false,
        },
      ],
      total_score: 183,
      max_possible_score: 250,
      percentage: 73.2,
    },
    {
      student_id: 12,
      student_name: 'Екатерина Васильева',
      student_email: 'ekaterina.vas@student.edu',
      grades: [
        {
          assignment_id: 201,
          assignment_title: 'ПР №1: Компоненты Vue 3',
          submission_id: 1002,
          status: 'submitted',
          score: null,
          max_score: 100,
          submitted_at: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
          is_late: false,
        },
        {
          assignment_id: 202,
          assignment_title: 'Лаб №2: Хранилище Pinia',
          submission_id: 1006,
          status: 'graded',
          score: 100,
          max_score: 100,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
          is_late: false,
        },
        {
          assignment_id: 203,
          assignment_title: 'Практикум: REST API и Axios',
          submission_id: null,
          status: 'not_submitted',
          score: null,
          max_score: 50,
          submitted_at: null,
          is_late: false,
        },
      ],
      total_score: 100,
      max_possible_score: 250,
      percentage: 40.0,
    },
    {
      student_id: 13,
      student_name: 'Михаил Соколов',
      student_email: 'sokolov.m@student.edu',
      grades: [
        {
          assignment_id: 201,
          assignment_title: 'ПР №1: Компоненты Vue 3',
          submission_id: 1003,
          status: 'graded',
          score: 75,
          max_score: 100,
          submitted_at: new Date(Date.now() + 1000 * 60 * 140).toISOString(),
          is_late: true,
        },
        {
          assignment_id: 202,
          assignment_title: 'Лаб №2: Хранилище Pinia',
          submission_id: null,
          status: 'not_submitted',
          score: null,
          max_score: 100,
          submitted_at: null,
          is_late: false,
        },
        {
          assignment_id: 203,
          assignment_title: 'Практикум: REST API и Axios',
          submission_id: null,
          status: 'not_submitted',
          score: null,
          max_score: 50,
          submitted_at: null,
          is_late: false,
        },
      ],
      total_score: 75,
      max_possible_score: 250,
      percentage: 30.0,
    },
    {
      student_id: 14,
      student_name: 'Дарья Морозова',
      student_email: 'darya.morozova@student.edu',
      grades: [
        {
          assignment_id: 201,
          assignment_title: 'ПР №1: Компоненты Vue 3',
          submission_id: 1004,
          status: 'graded',
          score: 80,
          max_score: 100,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
          is_late: false,
        },
        {
          assignment_id: 202,
          assignment_title: 'Лаб №2: Хранилище Pinia',
          submission_id: 1007,
          status: 'graded',
          score: 90,
          max_score: 100,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 20).toISOString(),
          is_late: false,
        },
        {
          assignment_id: 203,
          assignment_title: 'Практикум: REST API и Axios',
          submission_id: 1009,
          status: 'graded',
          score: 50,
          max_score: 50,
          submitted_at: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
          is_late: false,
        },
      ],
      total_score: 220,
      max_possible_score: 250,
      percentage: 88.0,
    },
  ];

  const maxScore = assignments.reduce((s, a) => s + a.max_score, 0);
  const avgScore =
    students.length > 0
      ? Math.round((students.reduce((s, st) => s + st.total_score, 0) / students.length) * 10) / 10
      : 0;
  const avgPct = maxScore > 0 ? Math.round((avgScore / maxScore) * 1000) / 10 : 0;

  return {
    course: {
      id: props.course.id,
      title: props.course.title,
      subject: props.course.subject,
      teacher_id: props.course.teacher_id,
    },
    assignments,
    students,
    summary: {
      total_students: students.length,
      total_assignments: assignments.length,
      max_course_score: maxScore,
      average_score: avgScore,
      average_percentage: avgPct,
    },
  };
}

/**
 * Загрузка журнала успеваемости
 */
async function loadGradebook() {
  loading.value = true;
  try {
    try {
      const data = await gradebookService.getGradebook(props.course.id);
      if (data) {
        gradebook.value = data;
        saveGradebookLocal(data);
      } else {
        gradebook.value = loadLocalOrDefaultGradebook();
      }
    } catch {
      gradebook.value = loadLocalOrDefaultGradebook();
    }
  } finally {
    loading.value = false;
  }
}

function loadLocalOrDefaultGradebook(): IGradebookResponse {
  try {
    const raw = localStorage.getItem(STORAGE_KEY.value);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.students)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse cached gradebook:', e);
  }
  if (props.course.id < 0) {
    const def = getDemoGradebook();
    saveGradebookLocal(def);
    return def;
  }
  return {
    course: {
      id: props.course.id,
      title: props.course.title,
      subject: props.course.subject,
      teacher_id: props.course.teacher_id,
    },
    assignments: [],
    students: [],
    summary: {
      total_students: 0,
      total_assignments: 0,
      max_course_score: 0,
      average_score: 0,
      average_percentage: 0,
    },
  };
}

function saveGradebookLocal(data: IGradebookResponse) {
  try {
    localStorage.setItem(STORAGE_KEY.value, JSON.stringify(data));
  } catch (e) {
    console.warn('Failed to save gradebook cache:', e);
  }
}

// Отфильтрованные и отсортированные строки учащихся
const filteredStudents = computed(() => {
  if (!gradebook.value) return [];

  let list = [...gradebook.value.students];

  // Поиск
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase();
    list = list.filter(
      (s) => s.student_name.toLowerCase().includes(q) || s.student_email.toLowerCase().includes(q)
    );
  }

  // Сортировка
  list.sort((a, b) => {
    switch (sortBy.value) {
      case 'name-asc':
        return a.student_name.localeCompare(b.student_name, 'ru');
      case 'name-desc':
        return b.student_name.localeCompare(a.student_name, 'ru');
      case 'score-desc':
        return b.total_score - a.total_score;
      case 'score-asc':
        return a.total_score - b.total_score;
      case 'percent-desc':
        return b.percentage - a.percentage;
      default:
        return 0;
    }
  });

  return list;
});

// Средние баллы по каждому заданию
const assignmentAverages = computed(() => {
  if (!gradebook.value) return new Map<number, number>();

  const map = new Map<number, number>();
  for (const a of gradebook.value.assignments) {
    const scores: number[] = [];
    for (const s of gradebook.value.students) {
      const gr = s.grades.find((g) => g.assignment_id === a.id);
      if (gr && gr.score !== null && gr.score !== undefined) {
        scores.push(Number(gr.score));
      }
    }
    const avg =
      scores.length > 0 ? Math.round((scores.reduce((sum, v) => sum + v, 0) / scores.length) * 10) / 10 : 0;
    map.set(a.id, avg);
  }
  return map;
});

// Экспорт журнала в CSV
async function handleExportCsv() {
  if (!gradebook.value) return;

  exportingCsv.value = true;
  try {
    await gradebookService.downloadGradebookCsv(props.course.id, props.course.title);
    emit('toast', 'Журнал успеваемости успешно экспортирован в CSV (Excel)', 'success');
  } catch (err: any) {
    emit('toast', err.message || 'Ошибка экспорта журнала', 'error');
  } finally {
    exportingCsv.value = false;
  }
}

// Открытие модального окна редактирования оценки
function openGradeModal(student: IGradebookStudentRow, assignment: IGradebookAssignmentColumn) {
  const grade = student.grades.find((g) => g.assignment_id === assignment.id);
  if (!grade) return;

  selectedCell.value = {
    student,
    assignment,
    grade,
  };

  editScore.value = grade.score !== null ? grade.score : '';
  editComment.value = '';
  editError.value = null;
}

function closeGradeModal() {
  selectedCell.value = null;
  editScore.value = '';
  editComment.value = '';
  editError.value = null;
}

// Быстрый выбор процентов
function applyQuickScore(percent: number) {
  if (!selectedCell.value) return;
  const max = selectedCell.value.assignment.max_score || 100;
  editScore.value = Math.round((max * percent) / 100);
  editError.value = null;
}

// Сохранение оценки из модального окна
async function handleSaveGrade() {
  if (!selectedCell.value || !gradebook.value) return;

  editError.value = null;
  const max = selectedCell.value.assignment.max_score || 100;

  if (editScore.value === '' || isNaN(Number(editScore.value))) {
    editError.value = `Пожалуйста, укажите балл (число от 0 до ${max})`;
    return;
  }

  const scoreNum = Math.round(Number(editScore.value));
  if (scoreNum < 0 || scoreNum > max) {
    editError.value = `Оценка должна быть в диапазоне от 0 до ${max}`;
    return;
  }

  savingGrade.value = true;
  const cell = selectedCell.value;

  try {
    if (cell.grade.submission_id) {
      try {
        await assignmentsService.gradeSubmission(
          cell.grade.submission_id,
          {
            score: scoreNum,
            teacher_comment: editComment.value.trim() || undefined,
          },
          cell.assignment.id
        );
      } catch (e) {
        console.warn('API error on grade submission, updating locally:', e);
      }
    }

    // Локальное обновление матрицы журнала
    const student = gradebook.value.students.find((s) => s.student_id === cell.student.student_id);
    if (student) {
      const gItem = student.grades.find((g) => g.assignment_id === cell.assignment.id);
      if (gItem) {
        gItem.score = scoreNum;
        gItem.status = 'graded';
      }

      // Пересчитываем суммарный балл студента
      student.total_score = student.grades.reduce((sum, g) => sum + (g.score || 0), 0);
      student.percentage =
        student.max_possible_score > 0
          ? Math.round((student.total_score / student.max_possible_score) * 1000) / 10
          : 0;
    }

    // Пересчитываем общую сводку курса
    const totalStudents = gradebook.value.students.length;
    const maxCourseScore = gradebook.value.summary.max_course_score;
    const sumAll = gradebook.value.students.reduce((sum, s) => sum + s.total_score, 0);
    const avgScore = totalStudents > 0 ? Math.round((sumAll / totalStudents) * 10) / 10 : 0;
    const avgPct = maxCourseScore > 0 ? Math.round((avgScore / maxCourseScore) * 1000) / 10 : 0;

    gradebook.value.summary.average_score = avgScore;
    gradebook.value.summary.average_percentage = avgPct;

    saveGradebookLocal(gradebook.value);

    emit('toast', `Оценка учащемуся ${cell.student.student_name} обновлена: ${scoreNum}/${max}`, 'success');
    closeGradeModal();
  } catch (err: any) {
    editError.value = err.message || 'Ошибка сохранения оценки';
  } finally {
    savingGrade.value = false;
  }
}

// Переход к странице проверки конкретного задания
function goToAssignment(assignmentId: number) {
  router.push({
    name: 'AssignmentDetail',
    params: { courseId: props.course.id, assignmentId },
    query: { tab: 'submissions' },
  });
}

// Форматирование даты дедлайна
function formatDate(isoString: string | null): string {
  if (!isoString) return 'Без срока';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return isoString;
  }
}

onMounted(() => {
  loadGradebook();
});

watch(
  () => props.course.id,
  () => {
    loadGradebook();
  }
);
</script>

<template>
  <div class="course-grades-tab">
    <!-- 1. ВЕРХНЯЯ СВОДКА И ИНСТРУМЕНТАЛЬНАЯ ПАНЕЛЬ -->
    <section class="grades-header-card">
      <div class="header-main-row">
        <div class="header-info">
          <h2 class="grades-title">Электронный журнал успеваемости</h2>
          <p class="grades-desc">
            Сводная матрица баллов учащихся по всем заданиям курса с возможностью оперативного редактирования и выгрузки в Excel.
          </p>
        </div>

        <!-- Кнопка экспорта в CSV -->
        <button
          type="button"
          id="btn-export-gradebook-csv"
          class="btn-export-csv"
          :disabled="exportingCsv || loading || !gradebook || gradebook.students.length === 0"
          @click="handleExportCsv"
          title="Скачать ведомость в формате CSV для Microsoft Excel"
        >
          <span v-if="exportingCsv" class="spinner-small"></span>
          <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          <span>{{ exportingCsv ? 'Формирование...' : 'Экспорт в CSV (Excel)' }}</span>
        </button>
      </div>

      <!-- Метрики курса -->
      <div v-if="gradebook" class="summary-metrics-grid">
        <div class="metric-card">
          <div class="metric-icon metric-icon--avg">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2v20"/>
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <div class="metric-details">
            <span class="metric-value">{{ gradebook.summary.average_percentage }}%</span>
            <span class="metric-label">Средняя успеваемость</span>
          </div>
        </div>

        <div class="metric-card">
          <div class="metric-icon metric-icon--students">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          </div>
          <div class="metric-details">
            <span class="metric-value">{{ gradebook.summary.total_students }}</span>
            <span class="metric-label">Всего учащихся</span>
          </div>
        </div>

        <div class="metric-card">
          <div class="metric-icon metric-icon--assignments">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
          </div>
          <div class="metric-details">
            <span class="metric-value">{{ gradebook.summary.total_assignments }}</span>
            <span class="metric-label">Заданий в курсе</span>
          </div>
        </div>

        <div class="metric-card">
          <div class="metric-icon metric-icon--max">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 6v6l4 2"/>
            </svg>
          </div>
          <div class="metric-details">
            <span class="metric-value">{{ gradebook.summary.max_course_score }}</span>
            <span class="metric-label">Макс. балл за курс</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. ПАНЕЛЬ ПОИСКА И СОРТИРОВКИ -->
    <div class="controls-bar">
      <div class="search-wrap">
        <svg class="search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          id="input-search-student"
          v-model="searchQuery"
          type="text"
          class="search-input"
          placeholder="Поиск учащегося по имени или email..."
        />
        <button v-if="searchQuery" class="clear-search-btn" @click="searchQuery = ''">×</button>
      </div>

      <div class="sort-wrap">
        <label for="select-sort-gradebook" class="sort-label">Сортировка:</label>
        <select id="select-sort-gradebook" v-model="sortBy" class="sort-select">
          <option value="name-asc">По имени (А → Я)</option>
          <option value="name-desc">По имени (Я → А)</option>
          <option value="score-desc">По сумме баллов (убывание)</option>
          <option value="score-asc">По сумме баллов (возрастание)</option>
          <option value="percent-desc">По успеваемости (%)</option>
        </select>
      </div>
    </div>

    <!-- 3. СОСТОЯНИЕ ЗАГРУЗКИ -->
    <div v-if="loading" class="gradebook-loading-box">
      <div class="spinner-large"></div>
      <span>Загрузка журнала оценок...</span>
    </div>

    <!-- 4. ПУСТОЙ ЖУРНАЛ -->
    <div v-else-if="!gradebook || gradebook.students.length === 0" class="empty-gradebook-card animate-fade-in">
      <div class="empty-icon">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <line x1="18" y1="20" x2="18" y2="10"/>
          <line x1="12" y1="20" x2="12" y2="4"/>
          <line x1="6" y1="20" x2="6" y2="14"/>
        </svg>
      </div>
      <h3>В курсе пока нет данных для журнала</h3>
      <p>
        Журнал оценок формируется автоматически, когда в курс вступают учащиеся и создаются задания.
      </p>
    </div>

    <!-- 5. ТАБЛИЦА-МАТРИЦА ЖУРНАЛА УСПЕВАЕМОСТИ -->
    <div v-else class="gradebook-table-container animate-fade-in">
      <div class="table-scroll-wrapper">
        <table class="gradebook-table">
          <thead>
            <tr>
              <!-- Фиксированная колонка: Учащийся -->
              <th class="th-sticky-student">
                <div class="th-student-cell">
                  <span>Учащийся ({{ filteredStudents.length }})</span>
                </div>
              </th>

              <!-- Колонки заданий -->
              <th
                v-for="assignment in gradebook.assignments"
                :key="assignment.id"
                class="th-assignment"
              >
                <div class="th-assignment-box" @click="goToAssignment(assignment.id)" :title="`Открыть задание: ${assignment.title}`">
                  <span class="assignment-col-title">{{ assignment.title }}</span>
                  <div class="assignment-col-meta">
                    <span class="col-deadline">{{ formatDate(assignment.deadline) }}</span>
                    <span class="col-max-score">макс. {{ assignment.max_score }}</span>
                  </div>
                </div>
              </th>

              <!-- Итоговые колонки -->
              <th class="th-summary-col">
                <div class="th-summary-box">
                  <span>Итого баллов</span>
                  <span class="th-sub">из {{ gradebook.summary.max_course_score }}</span>
                </div>
              </th>

              <th class="th-summary-col th-percent">
                <div class="th-summary-box">
                  <span>Успеваемость</span>
                  <span class="th-sub">% выполнения</span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody>
            <!-- Строки учащихся -->
            <tr v-for="student in filteredStudents" :key="student.student_id" class="table-row">
              <!-- Фиксированная ячейка учащегося -->
              <td class="td-sticky-student">
                <div class="student-info-cell">
                  <div class="student-avatar">
                    {{ (student.student_name || 'У')[0].toUpperCase() }}
                  </div>
                  <div class="student-text-group">
                    <span class="student-name" :title="student.student_name">{{ student.student_name }}</span>
                    <span class="student-email" :title="student.student_email">{{ student.student_email }}</span>
                  </div>
                </div>
              </td>

              <!-- Ячейки оценок по каждому заданию -->
              <td
                v-for="assignment in gradebook.assignments"
                :key="`grade-${student.student_id}-${assignment.id}`"
                class="td-grade-cell"
                @click="openGradeModal(student, assignment)"
                :title="`Нажмите для редактирования оценки (${student.student_name})`"
              >
                <div class="grade-cell-content">
                  <!-- 1. Проверено с баллом -->
                  <div
                    v-if="student.grades.find((g) => g.assignment_id === assignment.id)?.status === 'graded'"
                    class="cell-score-pill cell-score-pill--graded"
                    :class="{ 'cell-score-pill--late': student.grades.find((g) => g.assignment_id === assignment.id)?.is_late }"
                  >
                    <span class="score-val">
                      {{ student.grades.find((g) => g.assignment_id === assignment.id)?.score }}
                    </span>
                    <span class="score-slash">/</span>
                    <span class="score-max">{{ assignment.max_score }}</span>
                    <span
                      v-if="student.grades.find((g) => g.assignment_id === assignment.id)?.is_late"
                      class="late-dot"
                      title="Сдано с опозданием"
                    ></span>
                  </div>

                  <!-- 2. Сдано (требует проверки) -->
                  <div
                    v-else-if="student.grades.find((g) => g.assignment_id === assignment.id)?.status === 'submitted'"
                    class="cell-score-pill cell-score-pill--submitted"
                    :class="{ 'cell-score-pill--late': student.grades.find((g) => g.assignment_id === assignment.id)?.is_late }"
                  >
                    <span>Сдано</span>
                    <span
                      v-if="student.grades.find((g) => g.assignment_id === assignment.id)?.is_late"
                      class="late-dot"
                      title="Сдано с опозданием"
                    ></span>
                  </div>

                  <!-- 3. Не сдано -->
                  <div v-else class="cell-score-pill cell-score-pill--none">
                    <span>—</span>
                  </div>

                  <!-- Иконка редактирования при наведении -->
                  <div class="cell-hover-hint">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                  </div>
                </div>
              </td>

              <!-- Итоговый балл студента -->
              <td class="td-summary-val">
                <span class="student-total-score">
                  {{ student.total_score }}
                </span>
                <span class="student-total-max">/ {{ student.max_possible_score }}</span>
              </td>

              <!-- Процент успеваемости с индикатором -->
              <td class="td-summary-val td-percent">
                <div class="percentage-box">
                  <div class="progress-bar-wrap">
                    <div
                      class="progress-bar-fill"
                      :style="{ width: `${Math.min(100, student.percentage)}%` }"
                      :class="{
                        'bg-emerald': student.percentage >= 75,
                        'bg-amber': student.percentage >= 50 && student.percentage < 75,
                        'bg-rose': student.percentage < 50,
                      }"
                    ></div>
                  </div>
                  <span class="percentage-text">{{ student.percentage }}%</span>
                </div>
              </td>
            </tr>
          </tbody>

          <!-- Подвал таблицы со средними показателями -->
          <tfoot>
            <tr class="tfoot-row">
              <td class="td-sticky-student tfoot-label-cell">
                <span class="tfoot-main-label">Средний балл по курсу</span>
              </td>

              <!-- Средние баллы по каждому заданию -->
              <td
                v-for="assignment in gradebook.assignments"
                :key="`avg-${assignment.id}`"
                class="td-avg-assignment"
              >
                <div class="avg-assignment-box">
                  <span class="avg-number">{{ assignmentAverages.get(assignment.id) || 0 }}</span>
                  <span class="avg-sub">из {{ assignment.max_score }}</span>
                </div>
              </td>

              <!-- Общий средний балл -->
              <td class="td-summary-val td-avg-total">
                <span class="avg-total-val">{{ gradebook.summary.average_score }}</span>
              </td>

              <!-- Средний процент успеваемости -->
              <td class="td-summary-val td-avg-total td-percent">
                <span class="avg-total-percent">{{ gradebook.summary.average_percentage }}%</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- 6. МОДАЛЬНОЕ ОКНО БЫСТРОГО ВЫСТАВЛЕНИЯ ОЦЕНКИ -->
    <Transition name="modal-fade">
      <div v-if="selectedCell" class="modal-backdrop" @click="closeGradeModal">
        <div class="grade-modal-card animate-scale-in" @click.stop>
          <div class="modal-header">
            <div class="modal-title-group">
              <h3 class="modal-title">Выставление оценки</h3>
              <p class="modal-subtitle">
                {{ selectedCell.student.student_name }} • {{ selectedCell.assignment.title }}
              </p>
            </div>
            <button type="button" class="btn-close-modal" @click="closeGradeModal">×</button>
          </div>

          <!-- Ошибка валидации -->
          <div v-if="editError" class="modal-error-box animate-shake">
            <span>{{ editError }}</span>
          </div>

          <!-- Форма ввода оценки -->
          <div class="modal-body">
            <div class="form-group">
              <label for="modal-input-score" class="form-label">
                Балл за работу (максимум {{ selectedCell.assignment.max_score }}):
              </label>
              <div class="score-input-wrapper">
                <input
                  id="modal-input-score"
                  v-model.number="editScore"
                  type="number"
                  min="0"
                  :max="selectedCell.assignment.max_score"
                  class="modal-score-input"
                  placeholder="0"
                  autofocus
                  @keyup.enter="handleSaveGrade"
                />
                <span class="score-limit-text">/ {{ selectedCell.assignment.max_score }}</span>
              </div>
            </div>

            <!-- Быстрые проценты -->
            <div class="quick-percentages-row">
              <button type="button" class="btn-quick-pct" @click="applyQuickScore(100)">100%</button>
              <button type="button" class="btn-quick-pct" @click="applyQuickScore(90)">90%</button>
              <button type="button" class="btn-quick-pct" @click="applyQuickScore(75)">75%</button>
              <button type="button" class="btn-quick-pct" @click="applyQuickScore(50)">50%</button>
              <button type="button" class="btn-quick-pct" @click="applyQuickScore(0)">0%</button>
            </div>

            <!-- Поле комментария -->
            <div class="form-group">
              <label for="modal-input-comment" class="form-label">
                Личный комментарий учащемуся (необязательно):
              </label>
              <textarea
                id="modal-input-comment"
                v-model="editComment"
                class="modal-comment-textarea"
                rows="3"
                placeholder="Напишите пояснение к выставленной оценке..."
              ></textarea>
            </div>
          </div>

          <!-- Кнопки действий -->
          <div class="modal-actions-bar">
            <button
              type="button"
              class="btn-open-full-work"
              @click="goToAssignment(selectedCell.assignment.id)"
            >
              Перейти к проверке работы →
            </button>

            <div class="action-buttons-right">
              <button type="button" class="btn-cancel" @click="closeGradeModal">Отмена</button>
              <button
                type="button"
                id="btn-confirm-save-grade"
                class="btn-confirm-save"
                :disabled="savingGrade"
                @click="handleSaveGrade"
              >
                <span v-if="savingGrade" class="spinner-small"></span>
                <span>{{ savingGrade ? 'Сохранение...' : 'Сохранить балл' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.course-grades-tab {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* 1. Карточка шапки */
.grades-header-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 24px 28px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.header-main-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.header-info {
  flex: 1;
  min-width: 280px;
}

.grades-title {
  font-size: 1.375rem;
  font-weight: 800;
  color: var(--color-text);
  margin-bottom: 6px;
}

.grades-desc {
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
  line-height: 1.5;
  max-width: 680px;
}

.btn-export-csv {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: var(--radius-xl);
  border: 1px solid #10b981;
  background: rgba(16, 185, 129, 0.1);
  color: #059669;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  transition: all var(--transition-fast);
  white-space: nowrap;
}

.btn-export-csv:hover:not(:disabled) {
  background: #10b981;
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.3);
  transform: translateY(-1px);
}

.btn-export-csv:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Метрики */
.summary-metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

@media (max-width: 900px) {
  .summary-metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 500px) {
  .summary-metrics-grid {
    grid-template-columns: 1fr;
  }
}

.metric-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--color-bg-secondary);
  padding: 12px 16px;
  border-radius: var(--radius-xl);
  border: 1px solid var(--color-border);
}

.metric-icon {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.metric-icon--avg {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
}

.metric-icon--students {
  background: rgba(37, 99, 235, 0.15);
  color: var(--color-primary);
}

.metric-icon--assignments {
  background: rgba(139, 92, 246, 0.15);
  color: #8b5cf6;
}

.metric-icon--max {
  background: rgba(245, 158, 11, 0.15);
  color: #f59e0b;
}

.metric-details {
  display: flex;
  flex-direction: column;
}

.metric-value {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--color-text);
  line-height: 1.2;
}

.metric-label {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  font-weight: 500;
}

/* 2. Панель управления */
.controls-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.search-wrap {
  position: relative;
  flex: 1;
  min-width: 280px;
  max-width: 420px;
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

.sort-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.sort-select {
  padding: 8px 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.875rem;
  cursor: pointer;
  outline: none;
}

/* Состояния */
.gradebook-loading-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  gap: 12px;
  color: var(--color-text-secondary);
}

.spinner-large {
  width: 40px;
  height: 40px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.empty-gradebook-card {
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-2xl);
  padding: 60px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.empty-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--color-bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-tertiary);
}

/* 5. Таблица журнала успеваемости */
.gradebook-table-container {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
}

.table-scroll-wrapper {
  overflow-x: auto;
  max-width: 100%;
}

.gradebook-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.875rem;
}

/* Заголовки */
.gradebook-table thead th {
  background: var(--color-bg-secondary);
  padding: 14px 16px;
  font-weight: 700;
  border-bottom: 2px solid var(--color-border);
  text-align: left;
  vertical-align: bottom;
}

/* Фиксированная колонка учащегося */
.th-sticky-student,
.td-sticky-student {
  position: sticky;
  left: 0;
  background: var(--color-surface);
  z-index: 5;
  min-width: 240px;
  max-width: 280px;
  border-right: 2px solid var(--color-border);
}

.th-sticky-student {
  background: var(--color-bg-secondary);
  z-index: 10;
}

.student-info-cell {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 0;
}

.student-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.student-text-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.student-name {
  font-weight: 700;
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

/* Колонки заданий */
.th-assignment {
  min-width: 160px;
  max-width: 220px;
  border-right: 1px solid var(--color-border);
}

.th-assignment-box {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.th-assignment-box:hover {
  background: rgba(37, 99, 235, 0.08);
}

.assignment-col-title {
  font-size: 0.875rem;
  color: var(--color-text);
  font-weight: 700;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.assignment-col-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--color-text-tertiary);
}

.col-max-score {
  font-weight: 600;
  color: var(--color-primary);
}

/* Итоговые колонки */
.th-summary-col {
  min-width: 120px;
  text-align: center;
  border-right: 1px solid var(--color-border);
}

.th-summary-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.th-sub {
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--color-text-tertiary);
}

/* Тело таблицы */
.table-row td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border);
  transition: background var(--transition-fast);
}

.table-row:hover td {
  background: rgba(37, 99, 235, 0.03);
}

.table-row:hover .td-sticky-student {
  background: var(--color-bg-secondary);
}

/* Ячейка оценки */
.td-grade-cell {
  border-right: 1px solid var(--color-border);
  text-align: center;
  cursor: pointer;
  position: relative;
}

.grade-cell-content {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  padding: 4px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.td-grade-cell:hover .grade-cell-content {
  background: rgba(37, 99, 235, 0.08);
}

.cell-score-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 0.875rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: var(--radius-md);
  position: relative;
}

.cell-score-pill--graded {
  background: rgba(16, 185, 129, 0.12);
  color: #059669;
}

.cell-score-pill--submitted {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
  font-size: 0.75rem;
}

.cell-score-pill--none {
  color: var(--color-text-tertiary);
  font-weight: 400;
}

.cell-score-pill--late {
  border: 1px solid #ef4444;
}

.late-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ef4444;
  margin-left: 4px;
}

.score-slash {
  color: var(--color-text-tertiary);
  font-weight: 400;
}

.score-max {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  font-weight: 500;
}

.cell-hover-hint {
  position: absolute;
  right: 2px;
  top: 2px;
  color: var(--color-primary);
  opacity: 0;
  transition: opacity var(--transition-fast);
}

.td-grade-cell:hover .cell-hover-hint {
  opacity: 1;
}

/* Итоговые ячейки */
.td-summary-val {
  text-align: center;
  border-right: 1px solid var(--color-border);
  font-weight: 700;
}

.student-total-score {
  font-size: 0.9375rem;
  color: var(--color-text);
}

.student-total-max {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  font-weight: 500;
}

.percentage-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.progress-bar-wrap {
  width: 80px;
  height: 6px;
  background: var(--color-border);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  border-radius: var(--radius-full);
  transition: width 0.3s ease;
}

.bg-emerald {
  background: #10b981;
}

.bg-amber {
  background: #f59e0b;
}

.bg-rose {
  background: #ef4444;
}

.percentage-text {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--color-text);
}

/* Подвал таблицы */
.tfoot-row td {
  background: var(--color-bg-secondary);
  padding: 14px 16px;
  border-top: 2px solid var(--color-border);
  font-weight: 700;
}

.tfoot-label-cell {
  background: var(--color-bg-secondary);
}

.tfoot-main-label {
  font-weight: 700;
  color: var(--color-text);
}

.td-avg-assignment {
  text-align: center;
  border-right: 1px solid var(--color-border);
}

.avg-assignment-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.avg-number {
  font-size: 0.9375rem;
  color: var(--color-primary);
  font-weight: 800;
}

.avg-sub {
  font-size: 0.6875rem;
  color: var(--color-text-tertiary);
  font-weight: 500;
}

.td-avg-total {
  font-size: 1rem;
  color: var(--color-text);
}

.avg-total-percent {
  color: #10b981;
  font-weight: 800;
}

/* 6. Модальное окно */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.grade-modal-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  width: 100%;
  max-width: 480px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.2);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 20px 24px;
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.modal-title {
  font-size: 1.125rem;
  font-weight: 800;
  color: var(--color-text);
}

.modal-subtitle {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
  margin-top: 4px;
}

.btn-close-modal {
  background: none;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  color: var(--color-text-tertiary);
  cursor: pointer;
}

.modal-body {
  padding: 20px 24px;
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
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text);
}

.score-input-wrapper {
  display: flex;
  align-items: center;
  gap: 10px;
}

.modal-score-input {
  width: 100px;
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  border: 2px solid var(--color-primary);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1.25rem;
  font-weight: 800;
  text-align: center;
  outline: none;
}

.score-limit-text {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.quick-percentages-row {
  display: flex;
  gap: 8px;
}

.btn-quick-pct {
  padding: 6px 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-bg-secondary);
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--color-text);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-quick-pct:hover {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
}

.modal-comment-textarea {
  width: 100%;
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.875rem;
  resize: vertical;
  outline: none;
}

.modal-error-box {
  background: rgba(239, 68, 68, 0.1);
  border-left: 4px solid #ef4444;
  padding: 10px 16px;
  color: #b91c1c;
  font-size: 0.875rem;
  margin: 12px 24px 0 24px;
  border-radius: var(--radius-md);
}

.modal-actions-bar {
  padding: 16px 24px;
  border-top: 1px solid var(--color-border);
  background: var(--color-bg-secondary);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.btn-open-full-work {
  background: none;
  border: none;
  color: var(--color-primary);
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.btn-open-full-work:hover {
  text-decoration: underline;
}

.action-buttons-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-cancel {
  padding: 8px 16px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-confirm-save {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 20px;
  border-radius: var(--radius-lg);
  border: none;
  background: var(--color-primary);
  color: #ffffff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-confirm-save:hover:not(:disabled) {
  background: var(--color-primary-dark);
}

.btn-confirm-save:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinner-small {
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
