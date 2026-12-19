<script setup lang="ts">
/* ================================================================
   Задача 10.1: Вкладка «Задания» (CourseAssignmentsTab)
   - Список учебных заданий курса в стиле Google Classroom
   - Кнопка «+ Создать задание» для преподавателя
   - Модальное окно создания задания с дедлайном, баллами и файлами
   - Поиск, фильтры и удаление заданий преподавателем
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAssignmentsStore } from '@/stores/assignments';
import type { ICourseWithDetails, IAssignmentWithDetails } from '@/types';
import CreateAssignmentModal from '@/components/modals/CreateAssignmentModal.vue';
import AssignmentCommentsSection from '@/components/assignments/AssignmentCommentsSection.vue';

const props = defineProps<{
  course: ICourseWithDetails;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toast', message: string, type: 'success' | 'error' | 'info'): void;
  (e: 'open-assignment', assignmentId: number): void;
}>();

const router = useRouter();
const assignmentsStore = useAssignmentsStore();

// Состояния вкладки
const searchQuery = ref('');
const activeFilter = ref<'all' | 'with-deadline' | 'no-deadline'>('all');
const expandedAssignmentId = ref<number | null>(null);
const openCommentsAssignmentId = ref<number | null>(null);
const assignmentToDelete = ref<IAssignmentWithDetails | null>(null);
const isDeleting = ref(false);

function toggleComments(id: number) {
  openCommentsAssignmentId.value = openCommentsAssignmentId.value === id ? null : id;
}

onMounted(() => {
  assignmentsStore.fetchAssignments(props.course.id);
});

watch(
  () => props.course.id,
  (newId) => {
    if (newId) {
      assignmentsStore.fetchAssignments(newId);
    }
  }
);

// Отфильтрованные задания
const filteredAssignments = computed(() => {
  let list = assignmentsStore.assignments;

  // Фильтр по типу дедлайна
  if (activeFilter.value === 'with-deadline') {
    list = list.filter((a) => a.deadline !== null);
  } else if (activeFilter.value === 'no-deadline') {
    list = list.filter((a) => a.deadline === null);
  }

  // Фильтр по поисковому запросу
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter((a) => {
      const titleMatch = a.title.toLowerCase().includes(q);
      const descMatch = (a.description || '').toLowerCase().includes(q);
      return titleMatch || descMatch;
    });
  }

  return list;
});

// Форматирование дедлайна
function formatDeadline(isoString: string | null): string {
  if (!isoString) return 'Без срока сдачи';

  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;

    return d.toLocaleDateString('ru-RU', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

// Статус дедлайна (просрочен, скоро, обычный)
function getDeadlineStatus(isoString: string | null): 'normal' | 'soon' | 'overdue' | 'none' {
  if (!isoString) return 'none';

  try {
    const deadlineTime = new Date(isoString).getTime();
    const now = Date.now();
    const diffHours = (deadlineTime - now) / (1000 * 60 * 60);

    if (diffHours < 0) return 'overdue';
    if (diffHours <= 24) return 'soon';
    return 'normal';
  } catch {
    return 'normal';
  }
}

// Разворачивание карточки задания
function toggleExpand(id: number) {
  expandedAssignmentId.value = expandedAssignmentId.value === id ? null : id;
}

// Переход к конкретному заданию (Блоки 10.2 и 10.3)
function goToAssignment(id: number) {
  emit('open-assignment', id);
  router.push({
    name: 'AssignmentDetail',
    params: { courseId: props.course.id, assignmentId: id },
    query: props.isTeacher ? { tab: 'submissions' } : undefined,
  });
}

// Обработка успешного создания задания
function handleAssignmentCreated(newAssignment: IAssignmentWithDetails) {
  emit('toast', `Задание «${newAssignment.title}» успешно создано!`, 'success');
}

// Удаление задания преподавателем
function confirmDelete(assignment: IAssignmentWithDetails) {
  assignmentToDelete.value = assignment;
}

async function handleDeleteAssignment() {
  if (!assignmentToDelete.value || isDeleting.value) return;

  isDeleting.value = true;
  const assignment = assignmentToDelete.value;

  try {
    await assignmentsStore.deleteAssignment(props.course.id, assignment.id);
    emit('toast', `Задание «${assignment.title}» удалено`, 'info');
    assignmentToDelete.value = null;
  } catch (err: any) {
    emit('toast', err.message || 'Ошибка удаления задания', 'error');
  } finally {
    isDeleting.value = false;
  }
}
</script>

<template>
  <div class="assignments-tab animate-fade-in">
    <!-- ВЕРХНЯЯ ПАНЕЛЬ С ДЕЙСТВИЯМИ -->
    <div class="assignments-header">
      <div class="header-left">
        <div class="title-with-pill">
          <h2 class="section-title">Задания курса</h2>
          <span class="count-pill">{{ assignmentsStore.totalCount }}</span>
        </div>
        <p class="section-subtitle">
          Практические работы, лабораторные практикумы и контрольные задания с критериями оценивания.
        </p>
      </div>

      <!-- Кнопка «+ Создать задание» (Преподаватель) -->
      <div v-if="isTeacher" class="header-actions">
        <button
          id="btn-create-assignment"
          type="button"
          class="btn-create-task"
          @click="assignmentsStore.openCreateModal"
          title="Создать новое учебное задание"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Создать задание</span>
        </button>
      </div>
    </div>

    <!-- ПАНЕЛЬ ПОИСКА И ФИЛЬТРОВ -->
    <div class="filter-controls-row">
      <!-- Поиск -->
      <div class="search-input-wrap">
        <svg class="search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          class="search-input"
          placeholder="Поиск заданий по названию или описанию..."
        />
        <button
          v-if="searchQuery"
          type="button"
          class="btn-clear-search"
          @click="searchQuery = ''"
        >
          ×
        </button>
      </div>

      <!-- Фильтры по дедлайну -->
      <div class="filter-chips">
        <button
          type="button"
          class="filter-chip"
          :class="{ 'filter-chip--active': activeFilter === 'all' }"
          @click="activeFilter = 'all'"
        >
          Все ({{ assignmentsStore.totalCount }})
        </button>
        <button
          type="button"
          class="filter-chip"
          :class="{ 'filter-chip--active': activeFilter === 'with-deadline' }"
          @click="activeFilter = 'with-deadline'"
        >
          С дедлайном
        </button>
        <button
          type="button"
          class="filter-chip"
          :class="{ 'filter-chip--active': activeFilter === 'no-deadline' }"
          @click="activeFilter = 'no-deadline'"
        >
          Без срока
        </button>
      </div>
    </div>

    <!-- СОСТОЯНИЕ ЗАГРУЗКИ (SKELETONS) -->
    <div v-if="assignmentsStore.loading && assignmentsStore.assignments.length === 0" class="assignments-list">
      <div v-for="i in 3" :key="i" class="assignment-card-skeleton animate-pulse">
        <div class="skeleton-icon"></div>
        <div class="skeleton-meta">
          <div class="skeleton-line line-title"></div>
          <div class="skeleton-line line-desc"></div>
        </div>
      </div>
    </div>

    <!-- ПУСТОЙ СПИСОК -->
    <div v-else-if="filteredAssignments.length === 0" class="empty-assignments-card animate-fade-in">
      <div class="empty-icon-wrap">
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
          <polyline points="10 9 9 9 8 9"/>
        </svg>
      </div>
      <h3 class="empty-title">
        {{ searchQuery ? 'Ничего не найдено' : 'В этом курсе пока нет заданий' }}
      </h3>
      <p class="empty-desc">
        {{ searchQuery
          ? 'Попробуйте изменить поисковый запрос или сбросить фильтры.'
          : (isTeacher
            ? 'Создайте первое задание с инструкциями, файлами и сроком сдачи для учащихся.'
            : 'Преподаватель еще не опубликовал задания для этого курса.')
        }}
      </p>
      <button
        v-if="isTeacher && !searchQuery"
        type="button"
        id="btn-create-first-assignment"
        class="btn-empty-create"
        @click="assignmentsStore.openCreateModal"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        <span>Создать первое задание</span>
      </button>
    </div>

    <!-- СПИСОК ЗАДАНИЙ -->
    <div v-else class="assignments-list">
      <article
        v-for="assignment in filteredAssignments"
        :key="assignment.id"
        class="assignment-card animate-fade-in-up"
        :class="{ 'assignment-card--expanded': expandedAssignmentId === assignment.id }"
        :id="`assignment-card-${assignment.id}`"
      >
        <!-- Верхняя интерактивная строка карточки -->
        <div class="assignment-card-header" @click="toggleExpand(assignment.id)">
          <!-- Иконка задания -->
          <div class="assignment-icon-box">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
          </div>

          <!-- Основная информация о задании -->
          <div class="assignment-meta-col">
            <div class="assignment-title-row">
              <h3 class="assignment-title">{{ assignment.title }}</h3>
            </div>

            <div class="assignment-sub-row">
              <!-- Срок сдачи (Дедлайн) -->
              <div
                class="deadline-chip"
                :class="`deadline-chip--${getDeadlineStatus(assignment.deadline)}`"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
                <span>Срок: {{ formatDeadline(assignment.deadline) }}</span>
              </div>

              <!-- Максимальный балл -->
              <span class="score-badge">
                {{ assignment.max_score }} баллов
              </span>

              <!-- Количество прикрепленных файлов -->
              <span
                v-if="assignment.attachments && assignment.attachments.length > 0"
                class="attachments-count-badge"
                :title="`Прикреплено вложений: ${assignment.attachments.length}`"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                </svg>
                <span>{{ assignment.attachments.length }}</span>
              </span>
            </div>
          </div>

          <!-- Правая колонка: счетчик сданных работ / статус студента -->
          <div class="assignment-status-col">
            <!-- Для преподавателя: счетчик сдач -->
            <div
              v-if="isTeacher"
              class="submissions-counter-badge"
              title="Количество сданных учащимися работ"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
              </svg>
              <span>Сдано: <strong>{{ assignment.submissions_count || 0 }}</strong></span>
            </div>

            <!-- Для учащегося: статус выполнения -->
            <div v-else class="student-status-box">
              <span
                v-if="assignment.my_submission?.status === 'graded'"
                class="status-pill status-pill--graded"
              >
                Оценка: {{ assignment.my_submission.score }}/{{ assignment.max_score }}
              </span>
              <span
                v-else-if="assignment.my_submission?.status === 'submitted'"
                class="status-pill status-pill--submitted"
              >
                Сдано
              </span>
              <span v-else class="status-pill status-pill--assigned">
                Назначено
              </span>
            </div>

            <!-- Стрелка раскрытия -->
            <button
              type="button"
              class="btn-toggle-expand"
              :class="{ 'btn-toggle-expand--open': expandedAssignmentId === assignment.id }"
              aria-label="Подробнее о задании"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Развернутое превью задания -->
        <div v-if="expandedAssignmentId === assignment.id" class="assignment-card-body animate-fade-in">
          <!-- Описание / Инструкция -->
          <div v-if="assignment.description" class="assignment-desc-box">
            <p class="desc-text">{{ assignment.description }}</p>
          </div>

          <!-- Прикрепленные материалы -->
          <div
            v-if="assignment.attachments && assignment.attachments.length > 0"
            class="assignment-attachments-box"
          >
            <span class="attachments-label">Материалы задания:</span>
            <div class="attachments-pills">
              <a
                v-for="att in assignment.attachments"
                :key="att.id"
                :href="att.file_url"
                target="_blank"
                rel="noopener noreferrer"
                class="attachment-download-chip"
                :title="att.file_name"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                <span class="att-name">{{ att.file_name }}</span>
              </a>
            </div>
          </div>

          <!-- Панель действий карточки -->
          <div class="assignment-footer-actions">
            <!-- Кнопка удаления для преподавателя -->
            <button
              v-if="isTeacher"
              type="button"
              :id="`btn-delete-assignment-${assignment.id}`"
              class="btn-delete-assignment"
              @click.stop="confirmDelete(assignment)"
              title="Удалить задание"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
              <span>Удалить</span>
            </button>

            <!-- Кнопка обсуждения задания (Задача 10.4) -->
            <button
              type="button"
              :id="`btn-toggle-comments-${assignment.id}`"
              class="btn-task-comments"
              :class="{ 'btn-task-comments--active': openCommentsAssignmentId === assignment.id }"
              @click.stop="toggleComments(assignment.id)"
              title="Обсуждение задания"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              <span>{{ openCommentsAssignmentId === assignment.id ? 'Скрыть обсуждение' : 'Комментарии' }}</span>
            </button>

            <!-- Кнопка открытия задания (переход на экран сдачи / проверки) -->
            <button
              type="button"
              :id="`btn-open-assignment-${assignment.id}`"
              class="btn-open-task"
              @click.stop="goToAssignment(assignment.id)"
            >
              <span>{{ isTeacher ? 'Проверить работы' : 'Открыть задание' }}</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>

          <!-- Встроенный переиспользуемый компонент комментариев (Задача 10.4) -->
          <div
            v-if="openCommentsAssignmentId === assignment.id"
            class="assignment-inline-comments animate-fade-in"
            @click.stop
          >
            <AssignmentCommentsSection
              :assignment-id="assignment.id"
              :collapsible="false"
              @toast="(msg, type) => emit('toast', msg, type)"
            />
          </div>
        </div>
      </article>
    </div>

    <!-- МОДАЛЬНОЕ ОКНО СОЗДАНИЯ ЗАДАНИЯ -->
    <CreateAssignmentModal
      :is-open="assignmentsStore.isCreateModalOpen"
      :course-id="course.id"
      :course-title="course.title"
      @close="assignmentsStore.closeCreateModal"
      @created="handleAssignmentCreated"
    />

    <!-- ДИАЛОГ ПОДТВЕРЖДЕНИЯ УДАЛЕНИЯ ЗАДАНИЯ -->
    <Transition name="modal-fade">
      <div
        v-if="assignmentToDelete"
        class="modal-backdrop"
        @click="assignmentToDelete = null"
      >
        <div class="confirm-card animate-scale-in" @click.stop>
          <div class="confirm-icon-box">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <h3 class="confirm-title">Удалить задание?</h3>
          <p class="confirm-desc">
            Вы уверены, что хотите удалить задание <strong>«{{ assignmentToDelete.title }}»</strong>? Все связанные ответы учащихся и оценки будут также удалены.
          </p>
          <div class="confirm-actions">
            <button
              type="button"
              class="btn-cancel-dialog"
              @click="assignmentToDelete = null"
              :disabled="isDeleting"
            >
              Отмена
            </button>
            <button
              type="button"
              class="btn-confirm-delete"
              @click="handleDeleteAssignment"
              :disabled="isDeleting"
            >
              <span>{{ isDeleting ? 'Удаление...' : 'Да, удалить' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.assignments-tab {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 960px;
  margin: 0 auto;
}

/* Шапка раздела */
.assignments-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border-bottom: 2px solid var(--color-primary);
  padding-bottom: 16px;
  flex-wrap: wrap;
  gap: 16px;
}

.title-with-pill {
  display: flex;
  align-items: center;
  gap: 12px;
}

.section-title {
  font-size: 24px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -0.4px;
}

.count-pill {
  font-size: 13px;
  font-weight: 700;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  padding: 2px 10px;
  border-radius: var(--radius-full);
}

.section-subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 4px 0 0 0;
}

.btn-create-task {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 20px;
  border-radius: var(--radius-xl);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
  box-shadow: 0 4px 14px rgba(79, 70, 229, 0.3);
}

.btn-create-task:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

/* Фильтры и поиск */
.filter-controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 260px;
}

.search-icon {
  position: absolute;
  left: 12px;
  color: var(--color-text-secondary);
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 8px 32px 8px 36px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 13px;
  font-family: inherit;
  outline: none;
  transition: all var(--transition-fast);
}

.search-input:focus {
  border-color: var(--color-primary);
}

.btn-clear-search {
  position: absolute;
  right: 10px;
  background: transparent;
  border: none;
  font-size: 16px;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.filter-chips {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-chip {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.filter-chip:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.filter-chip--active {
  background: var(--color-primary);
  color: #ffffff;
  border-color: var(--color-primary);
}

.filter-chip--active:hover {
  background: var(--color-primary-hover);
}

/* Карточки заданий */
.assignments-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.assignment-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  overflow: hidden;
  transition: all var(--transition-normal);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.assignment-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  border-color: var(--color-border-hover);
}

.assignment-card--expanded {
  border-color: var(--color-primary);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
}

.assignment-card-header {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  user-select: none;
}

.assignment-icon-box {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.15), rgba(99, 102, 241, 0.25));
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.assignment-meta-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.assignment-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
  line-height: 1.35;
}

.assignment-sub-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.deadline-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-variant);
  color: var(--color-text-secondary);
}

.deadline-chip--overdue {
  background: rgba(239, 68, 68, 0.12);
  color: #ef4444;
}

.deadline-chip--soon {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
}

.score-badge {
  font-size: 11px;
  font-weight: 700;
  color: var(--color-text-secondary);
  background: var(--color-surface-variant);
  padding: 2px 8px;
  border-radius: var(--radius-sm);
}

.attachments-count-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-secondary);
  background: var(--color-surface-variant);
  padding: 2px 6px;
  border-radius: var(--radius-sm);
}

.assignment-status-col {
  display: flex;
  align-items: center;
  gap: 12px;
}

.submissions-counter-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-secondary);
  background: var(--color-surface-variant);
  padding: 6px 12px;
  border-radius: var(--radius-full);
}

.student-status-box {
  display: flex;
  align-items: center;
}

.status-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: var(--radius-full);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.status-pill--assigned {
  background: var(--color-surface-variant);
  color: var(--color-text-secondary);
}

.status-pill--submitted {
  background: rgba(59, 130, 246, 0.15);
  color: #2563eb;
}

.status-pill--graded {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
}

.btn-toggle-expand {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  border-radius: var(--radius-full);
  transition: transform var(--transition-fast);
}

.btn-toggle-expand--open {
  transform: rotate(180deg);
}

/* Тело развернутого задания */
.assignment-card-body {
  border-top: 1px solid var(--color-border);
  padding: 16px 20px;
  background: var(--color-surface-variant);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.desc-text {
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-text-primary);
  white-space: pre-line;
  margin: 0;
}

.assignment-attachments-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachments-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.attachments-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.attachment-download-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: 6px 12px;
  border-radius: var(--radius-md);
  text-decoration: none;
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 500;
  transition: all var(--transition-fast);
}

.attachment-download-chip:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
}

.assignment-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  border-top: 1px solid rgba(0, 0, 0, 0.05);
  padding-top: 10px;
}

.btn-delete-assignment {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: var(--color-danger);
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-delete-assignment:hover {
  background: rgba(239, 68, 68, 0.1);
  border-color: rgba(239, 68, 68, 0.2);
}

.btn-open-task {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-open-task:hover {
  background: var(--color-primary-hover);
}

.btn-task-comments {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  padding: 8px 14px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-task-comments:hover,
.btn-task-comments--active {
  background: var(--color-primary-light);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.assignment-inline-comments {
  margin-top: 14px;
  border-top: 1px solid var(--color-border);
  padding-top: 14px;
}

/* Пустое состояние */
.empty-assignments-card {
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-xl);
  padding: 48px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon-wrap {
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

.empty-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.empty-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  max-width: 440px;
  line-height: 1.5;
  margin: 0 0 20px 0;
}

.btn-empty-create {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 20px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
}

/* Skeletons */
.assignment-card-skeleton {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.skeleton-icon {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-xl);
  background: var(--color-surface-variant);
}

.skeleton-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.skeleton-line {
  height: 12px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-variant);
}

.line-title {
  width: 40%;
}

.line-desc {
  width: 25%;
}

/* Диалог подтверждения */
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

.confirm-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 28px;
  width: 100%;
  max-width: 440px;
  text-align: center;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
}

.confirm-icon-box {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-full);
  background: rgba(239, 68, 68, 0.1);
  color: var(--color-danger);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 14px;
}

.confirm-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.confirm-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 20px 0;
}

.confirm-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.btn-cancel-dialog {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  padding: 8px 18px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
}

.btn-confirm-delete {
  background: var(--color-danger);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 20px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: opacity var(--transition-fast);
}

.btn-confirm-delete:disabled {
  opacity: 0.55;
  cursor: not-allowed;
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
</style>
