<script setup lang="ts">
/* ================================================================
   Задача 8.1 & 8.2: Главная страница курсов («Мои Курсы»)
   - Преподаватель: сетка карточек, модальное окно «Создать курс»
   - Учащийся: кнопка «+ Присоединиться к курсу», ввод кода курса
               и панель уведомлений о приглашениях в курсы
   ================================================================ */

import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useCoursesStore } from '@/stores/courses';
import { useInvitationsStore } from '@/stores/invitations';
import CreateCourseModal from '@/components/modals/CreateCourseModal.vue';
import JoinCourseModal from '@/components/modals/JoinCourseModal.vue';
import InvitationsPanel from '@/components/courses/InvitationsPanel.vue';
import type { ICourseWithDetails } from '@/types';

const router = useRouter();
const authStore = useAuthStore();
const coursesStore = useCoursesStore();
const invitationsStore = useInvitationsStore();

// Локальное состояние страницы
const copiedCourseId = ref<number | null>(null);
const activeSubjectFilter = ref<string>('all');
const activeDropdownId = ref<number | null>(null);
const courseToDelete = ref<ICourseWithDetails | null>(null);
const isDeleting = ref(false);

// Уведомление (Toast)
const toastMessage = ref('');
const toastType = ref<'success' | 'info'>('success');
const isToastVisible = ref(false);

function showToast(msg: string, type: 'success' | 'info' = 'success') {
  toastMessage.value = msg;
  toastType.value = type;
  isToastVisible.value = true;
  setTimeout(() => {
    isToastVisible.value = false;
  }, 3000);
}

async function refreshHomeData() {
  await coursesStore.fetchCourses();
  if (authStore.isStudent) {
    await invitationsStore.fetchInvitations();
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible' && authStore.isStudent) {
    invitationsStore.fetchInvitations();
  }
}

// Загрузка данных при монтировании
onMounted(async () => {
  await refreshHomeData();
  document.addEventListener('visibilitychange', handleVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange);
});

// Отслеживание смены роли: перезагружаем список курсов и приглашений под новую роль
watch(
  () => authStore.currentRole,
  async (newRole) => {
    activeSubjectFilter.value = 'all';
    await coursesStore.fetchCourses();
    if (newRole === 'student') {
      await invitationsStore.fetchInvitations();
    } else {
      invitationsStore.resetInvitations();
    }
  }
);

// Роль пользователя
const userRoleTitle = computed(() => {
  return authStore.isTeacher ? 'Преподаватель' : 'Учащийся';
});

// Список уникальных предметов для фильтров
const availableSubjects = computed(() => {
  const subs = new Set<string>();
  coursesStore.courses.forEach((c) => {
    if (c.subject && c.subject.trim()) {
      subs.add(c.subject.trim());
    }
  });
  return Array.from(subs);
});

// Отфильтрованные курсы (поиск + предметный фильтр)
const displayCourses = computed(() => {
  let list = coursesStore.filteredCourses;
  if (activeSubjectFilter.value !== 'all') {
    list = list.filter((c) => c.subject.trim() === activeSubjectFilter.value);
  }
  return list;
});

// Копирование кода курса в буфер обмена
async function copyJoinCode(course: ICourseWithDetails) {
  try {
    await navigator.clipboard.writeText(course.join_code);
    copiedCourseId.value = course.id;
    showToast(`Код курса ${course.join_code} скопирован в буфер`, 'success');
    setTimeout(() => {
      if (copiedCourseId.value === course.id) {
        copiedCourseId.value = null;
      }
    }, 2500);
  } catch {
    const input = document.createElement('input');
    input.value = course.join_code;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    copiedCourseId.value = course.id;
    showToast(`Код курса ${course.join_code} скопирован`, 'success');
    setTimeout(() => {
      copiedCourseId.value = null;
    }, 2500);
  }
}

// Переход к курсу
function navigateToCourse(courseId: number) {
  activeDropdownId.value = null;
  router.push({ name: 'CourseDetail', params: { id: courseId } });
}

// Меню действий карточки
function toggleDropdown(courseId: number, e: MouseEvent) {
  e.stopPropagation();
  activeDropdownId.value = activeDropdownId.value === courseId ? null : courseId;
}

function closeDropdowns() {
  activeDropdownId.value = null;
}

// Обработка успешного создания курса
function handleCourseCreated(newCourse: ICourseWithDetails) {
  showToast(`Курс «${newCourse.title}» успешно создан! Код: ${newCourse.join_code}`, 'success');
}

// Обработка успешного вступления в курс (по коду или приглашению)
function handleCourseJoined(course: ICourseWithDetails) {
  showToast(`Вы успешно присоединились к курсу «${course.title}»!`, 'success');
}

// Запрос на удаление курса
function confirmDelete(course: ICourseWithDetails) {
  activeDropdownId.value = null;
  courseToDelete.value = course;
}

async function handleDeleteCourse() {
  if (!courseToDelete.value || isDeleting.value) return;

  isDeleting.value = true;
  try {
    const title = courseToDelete.value.title;
    await coursesStore.deleteCourse(courseToDelete.value.id);
    showToast(`Курс «${title}» удалён`, 'info');
    courseToDelete.value = null;
  } catch (err: any) {
    showToast(err.message || 'Ошибка при удалении курса', 'info');
  } finally {
    isDeleting.value = false;
  }
}

// Хелпер инициалов преподавателя
function getTeacherInitials(name?: string): string {
  if (!name) return 'ПР';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0].substring(0, 2).toUpperCase();
}
</script>

<template>
  <div class="home-page" @click="closeDropdowns">
    <!-- Верхний баннер / панель действий -->
    <header class="page-header animate-fade-in-down">
      <div class="page-title-group">
        <div class="title-row">
          <h1 class="page-title">Мои Курсы</h1>
          <span class="course-count-pill" :title="`Всего курсов: ${coursesStore.totalCoursesCount}`">
            {{ coursesStore.totalCoursesCount }}
          </span>
        </div>
        <p class="page-subtitle">
          Вы вошли как
          <span class="role-highlight" :class="`role-highlight--${authStore.currentRole}`">
            {{ userRoleTitle }}
          </span>
          <span v-if="coursesStore.isServerOffline" class="offline-badge" title="Сервер временно оффлайн, работаем в режиме кэша">
            <span class="offline-dot"></span>
            Локальный режим
          </span>
        </p>
      </div>

      <div class="page-actions">
        <!-- Кнопка обновления курсов и приглашений -->
        <button
          id="btn-refresh-courses"
          class="btn-icon-action"
          @click="refreshHomeData"
          :disabled="coursesStore.loading || invitationsStore.loading"
          title="Обновить список курсов и приглашений"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            :class="{ 'spinner': coursesStore.loading }"
          >
            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
          </svg>
        </button>

        <!-- Кнопка создания курса (для преподавателя) -->
        <button
          v-if="authStore.isTeacher"
          id="btn-create-course"
          class="btn-action btn-action--primary"
          @click="coursesStore.openCreateModal"
          title="Создать новый курс"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Создать курс</span>
        </button>

        <!-- Кнопка присоединения (для студента - Задача 8.2) -->
        <button
          v-if="authStore.isStudent"
          id="btn-join-course"
          class="btn-action btn-action--teal"
          @click="coursesStore.openJoinModal"
          title="Вступить в курс по коду"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Присоединиться</span>
        </button>
      </div>
    </header>

    <!-- Панель поиска и быстрых фильтров по предметам -->
    <div class="search-and-filter-bar animate-fade-in">
      <!-- Поле поиска -->
      <div class="search-input-wrap">
        <svg class="search-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          id="courses-search-input"
          v-model="coursesStore.searchQuery"
          type="text"
          class="search-input"
          placeholder="Поиск по названию, предмету, коду или преподавателю..."
        />
        <button
          v-if="coursesStore.searchQuery"
          class="btn-clear-search"
          @click="coursesStore.clearSearch"
          title="Очистить поиск"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <!-- Фильтры по предметам -->
      <div v-if="availableSubjects.length > 1" class="subject-filters">
        <button
          class="subject-chip"
          :class="{ 'subject-chip--active': activeSubjectFilter === 'all' }"
          @click="activeSubjectFilter = 'all'"
        >
          Все предметы
        </button>
        <button
          v-for="sub in availableSubjects"
          :key="sub"
          class="subject-chip"
          :class="{ 'subject-chip--active': activeSubjectFilter === sub }"
          @click="activeSubjectFilter = sub"
        >
          {{ sub }}
        </button>
      </div>
    </div>

    <!-- Панель уведомлений о приглашениях в курсы (для учащегося - Задача 8.2) -->
    <InvitationsPanel
      v-if="authStore.isStudent"
      @joined="handleCourseJoined"
      @toast="showToast"
    />

    <!-- Состояние загрузки (Skeleton Cards) -->
    <div v-if="coursesStore.loading && coursesStore.courses.length === 0" class="courses-grid">
      <div v-for="n in 3" :key="n" class="course-card-skeleton">
        <div class="skeleton-header skeleton"></div>
        <div class="skeleton-body">
          <div class="skeleton-line skeleton" style="width: 70%; height: 16px;"></div>
          <div class="skeleton-line skeleton" style="width: 90%; height: 12px; margin-top: 8px;"></div>
          <div class="skeleton-line skeleton" style="width: 50%; height: 12px; margin-top: 6px;"></div>
          <div class="skeleton-footer-line skeleton" style="width: 100%; height: 36px; margin-top: 20px;"></div>
        </div>
      </div>
    </div>

    <!-- Пустое состояние (нет курсов) -->
    <div
      v-else-if="displayCourses.length === 0"
      class="empty-state-card animate-fade-in-up"
    >
      <!-- Если нет результатов поиска -->
      <template v-if="coursesStore.searchQuery || activeSubjectFilter !== 'all'">
        <div class="empty-icon-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            <line x1="8" y1="11" x2="14" y2="11"/>
          </svg>
        </div>
        <h3 class="empty-title">Ничего не найдено</h3>
        <p class="empty-desc">
          По запросу <strong v-if="coursesStore.searchQuery">«{{ coursesStore.searchQuery }}»</strong> совпадений не обнаружено.
        </p>
        <button
          class="btn-reset-filters"
          @click="coursesStore.clearSearch(); activeSubjectFilter = 'all';"
        >
          Сбросить фильтры
        </button>
      </template>

      <!-- Если курсов совсем нет (Преподаватель) -->
      <template v-else-if="authStore.isTeacher">
        <div class="empty-icon-wrap empty-icon-wrap--primary">
          <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            <line x1="12" y1="7" x2="12" y2="13"/>
            <line x1="9" y1="10" x2="15" y2="10"/>
          </svg>
        </div>
        <h3 class="empty-title">У вас пока нет созданных курсов</h3>
        <p class="empty-desc">
          Создайте свой первый учебный курс, чтобы публиковать материалы, выдавать задания и отслеживать успеваемость учащихся.
        </p>
        <button
          id="btn-create-first-course"
          class="btn-action btn-action--primary btn-action--large"
          @click="coursesStore.openCreateModal"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Создать первый курс</span>
        </button>
      </template>

      <!-- Если курсов совсем нет (Студент) -->
      <template v-else>
        <div class="empty-icon-wrap empty-icon-wrap--teal">
          <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
            <path d="M6 12v5c3 3 9 3 12 0v-5"/>
          </svg>
        </div>
        <h3 class="empty-title">Вы пока не записаны ни на один курс</h3>
        <p class="empty-desc">
          Попросите преподавателя отправить вам 7-значный код курса или проверьте панель приглашений выше.
        </p>
        <button
          id="btn-join-first-course"
          class="btn-action btn-action--teal btn-action--large"
          @click="coursesStore.openJoinModal"
          title="Присоединиться к курсу по коду"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Присоединиться к курсу</span>
        </button>
      </template>
    </div>

    <!-- Сетка карточек курсов (Google Classroom Style) -->
    <div v-else class="courses-grid animate-fade-in-up">
      <article
        v-for="course in displayCourses"
        :key="course.id"
        class="course-card"
        :class="{ 'course-card--menu-open': activeDropdownId === course.id }"
        @click="navigateToCourse(course.id)"
      >
        <!-- Шапка карточки курса с ярким градиентом -->
        <div class="course-card-header" :class="course.gradient_class || 'header-grad--blue'">
          <!-- Декоративные фоновые элементы -->
          <div class="header-pattern-decor"></div>

          <div class="header-top-row">
            <!-- Предмет курса -->
            <span class="course-subject">{{ course.subject }}</span>

            <!-- Меню опций карточки (3 точки) -->
            <div class="card-options-wrap" @click.stop>
              <button
                :id="`course-options-${course.id}`"
                class="btn-card-options"
                @click="toggleDropdown(course.id, $event)"
                title="Опции курса"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="1"/>
                  <circle cx="12" cy="5" r="1"/>
                  <circle cx="12" cy="19" r="1"/>
                </svg>
              </button>

              <!-- Выпадающее меню карточки -->
              <Transition name="dropdown">
                <div v-if="activeDropdownId === course.id" class="card-dropdown">
                  <button class="dropdown-item" @click="copyJoinCode(course); closeDropdowns();">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
                    <span>Скопировать код</span>
                  </button>

                  <button class="dropdown-item" @click="navigateToCourse(course.id)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                      <polyline points="15 3 21 3 21 9"/>
                      <line x1="10" y1="14" x2="21" y2="3"/>
                    </svg>
                    <span>Открыть курс</span>
                  </button>

                  <template v-if="authStore.isTeacher">
                    <div class="dropdown-divider"></div>
                    <button class="dropdown-item dropdown-item--danger" @click="confirmDelete(course)">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      </svg>
                      <span>Удалить курс</span>
                    </button>
                  </template>
                </div>
              </Transition>
            </div>
          </div>

          <!-- Название курса -->
          <h2 class="course-title" :title="course.title">
            {{ course.title }}
          </h2>

          <!-- Нижняя часть шапки: код присоединения -->
          <div class="header-bottom-row">
            <div
              class="course-code-badge"
              :class="{ 'course-code-badge--copied': copiedCourseId === course.id }"
              @click.stop="copyJoinCode(course)"
              :title="copiedCourseId === course.id ? 'Скопировано!' : 'Нажмите, чтобы скопировать код'"
            >
              <span class="code-text">Код: {{ course.join_code }}</span>
              <svg v-if="copiedCourseId === course.id" xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
              </svg>
            </div>
          </div>
        </div>

        <!-- Аватарка преподавателя (перекрывает стык шапки и тела, как в Google Classroom) -->
        <div class="teacher-avatar-overlap" :title="`Преподаватель: ${course.teacher_name || 'Преподаватель'}`">
          <span>{{ getTeacherInitials(course.teacher_name) }}</span>
        </div>

        <!-- Тело карточки -->
        <div class="course-card-body">
          <!-- Описание курса -->
          <p class="course-description">
            {{ course.description || 'Описание курса не указано преподавателем.' }}
          </p>

          <!-- Метаданные: Преподаватель и Количество студентов -->
          <div class="course-meta">
            <div class="course-teacher" :title="`Преподаватель: ${course.teacher_name || 'Преподаватель'}`">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              <span class="teacher-name-text">{{ course.teacher_name || 'Преподаватель' }}</span>
            </div>

            <div class="course-students" :title="`Количество учащихся: ${course.students_count || 0}`">
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              <span>{{ course.students_count || 0 }} уч.</span>
            </div>
          </div>

          <!-- Нижняя плашка карточки с кнопкой быстрого перехода -->
          <div class="course-card-footer">
            <button
              class="course-btn-enter"
              @click.stop="navigateToCourse(course.id)"
              title="Перейти к материалам курса"
            >
              <span>Перейти к курсу</span>
              <svg class="enter-arrow-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Модальное окно «Создать курс» (Преподаватель) -->
    <CreateCourseModal
      :is-open="coursesStore.isCreateModalOpen"
      @close="coursesStore.closeCreateModal"
      @created="handleCourseCreated"
    />

    <!-- Модальное окно «Присоединиться к курсу» (Учащийся - Задача 8.2) -->
    <JoinCourseModal
      :is-open="coursesStore.isJoinModalOpen"
      @close="coursesStore.closeJoinModal"
      @joined="handleCourseJoined"
    />

    <!-- Диалог подтверждения удаления курса -->
    <Transition name="modal-fade">
      <div
        v-if="courseToDelete"
        class="modal-backdrop"
        @click="courseToDelete = null"
      >
        <div class="confirm-delete-card animate-scale-in" @click.stop>
          <div class="confirm-icon-wrap">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <h3 class="confirm-title">Удалить курс?</h3>
          <p class="confirm-desc">
            Вы уверены, что хотите удалить курс <strong>«{{ courseToDelete.title }}»</strong>? Это действие нельзя будет отменить.
          </p>
          <div class="confirm-actions">
            <button
              class="btn-cancel"
              @click="courseToDelete = null"
              :disabled="isDeleting"
            >
              Отмена
            </button>
            <button
              class="btn-delete-confirm"
              @click="handleDeleteCourse"
              :disabled="isDeleting"
            >
              <svg v-if="isDeleting" class="spinner" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
              </svg>
              <span>{{ isDeleting ? 'Удаление...' : 'Да, удалить' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Всплывающий тост-уведомление (Toast) -->
    <Transition name="toast-slide">
      <div v-if="isToastVisible" class="toast-notification" :class="`toast-notification--${toastType}`">
        <svg v-if="toastType === 'success'" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
          <polyline points="22 4 12 14.01 9 11.01"/>
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="16" x2="12" y2="12"/>
          <line x1="12" y1="8" x2="12.01" y2="8"/>
        </svg>
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.home-page {
  padding: 24px 32px 48px 32px;
  max-width: 1440px;
  margin: 0 auto;
}

/* Шапка страницы */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 16px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 28px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -0.6px;
}

.course-count-pill {
  font-size: 13px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: var(--radius-full);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
}

.page-subtitle {
  font-size: 14px;
  color: var(--color-text-secondary);
  margin: 6px 0 0 0;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.role-highlight {
  font-weight: 700;
  padding: 2px 10px;
  border-radius: var(--radius-sm);
}

.role-highlight--teacher {
  background: var(--color-coral-light);
  color: var(--color-coral);
}

.role-highlight--student {
  background: var(--color-teal-light);
  color: var(--color-teal);
}

.offline-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--radius-full);
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.offline-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f59e0b;
}

/* Кнопки действий */
.page-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.btn-icon-action {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-icon-action:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
  box-shadow: var(--shadow-card);
}

.btn-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  padding: 0 20px;
  border: none;
  border-radius: var(--radius-xl);
  font-size: 14px;
  font-weight: 600;
  font-family: inherit;
  color: #ffffff;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-action--primary {
  background: var(--color-primary);
  box-shadow: 0 4px 14px rgba(29, 114, 242, 0.3);
}

.btn-action--primary:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(29, 114, 242, 0.4);
}

.btn-action--teal {
  background: var(--color-teal);
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.3);
}

.btn-action--teal:hover {
  background: #059669;
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.4);
}

.btn-action--large {
  height: 46px;
  padding: 0 24px;
  font-size: 15px;
}

/* Панель поиска и фильтров */
.search-and-filter-bar {
  margin-bottom: 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  max-width: 600px;
}

.search-icon {
  position: absolute;
  left: 16px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.search-input {
  width: 100%;
  height: 46px;
  padding: 0 42px 0 46px;
  font-size: 14px;
  font-family: inherit;
  color: var(--color-text-primary);
  background: var(--color-surface);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-xl);
  outline: none;
  transition: all var(--transition-fast);
  box-shadow: var(--shadow-card);
}

.search-input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(29, 114, 242, 0.15);
}

.btn-clear-search {
  position: absolute;
  right: 12px;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
}

.btn-clear-search:hover {
  color: var(--color-text-primary);
}

.subject-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.subject-chip {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.subject-chip:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.subject-chip--active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #ffffff;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(29, 114, 242, 0.25);
}

/* Сетка карточек курсов */
.courses-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 26px;
}

/* Карточка курса */
.course-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  overflow: visible;
  box-shadow: var(--shadow-card);
  transition: all var(--transition-normal);
  display: flex;
  flex-direction: column;
  position: relative;
  cursor: pointer;
}

.course-card:hover {
  transform: translateY(-5px);
  box-shadow: var(--shadow-card-hover);
  border-color: var(--color-border-hover);
}

.course-card--menu-open {
  z-index: 30;
}

/* Шапка карточки */
.course-card-header {
  padding: 20px;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #ffffff;
  position: relative;
  border-top-left-radius: var(--radius-2xl);
  border-top-right-radius: var(--radius-2xl);
}

.header-pattern-decor {
  position: absolute;
  inset: 0;
  border-top-left-radius: inherit;
  border-top-right-radius: inherit;
  overflow: hidden;
  background-image: radial-gradient(rgba(255, 255, 255, 0.15) 1.5px, transparent 1.5px);
  background-size: 14px 14px;
  opacity: 0.6;
  pointer-events: none;
}

.header-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 20;
}

.course-subject {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.7px;
  background: rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(4px);
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  display: inline-block;
  max-width: 80%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-options-wrap {
  position: relative;
}

.btn-card-options {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-full);
  border: none;
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background var(--transition-fast);
}

.btn-card-options:hover {
  background: rgba(255, 255, 255, 0.35);
}

.card-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 190px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-dropdown);
  z-index: 45;
  overflow: hidden;
}

.card-dropdown .dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  border: none;
  background: transparent;
  color: var(--color-text-primary);
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
  text-align: left;
  transition: background var(--transition-fast);
}

.card-dropdown .dropdown-item:hover {
  background: var(--color-background);
}

.card-dropdown .dropdown-item--danger {
  color: var(--color-coral);
}

.card-dropdown .dropdown-item--danger:hover {
  background: var(--color-coral-light);
}

.card-dropdown .dropdown-divider {
  height: 1px;
  background: var(--color-border);
}

.course-title {
  font-size: 19px;
  font-weight: 700;
  line-height: 1.35;
  margin: 10px 0;
  position: relative;
  z-index: 2;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
}

.header-bottom-row {
  display: flex;
  align-items: center;
  position: relative;
  z-index: 2;
}

.course-code-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  font-family: monospace;
  padding: 3px 9px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(6px);
  letter-spacing: 0.5px;
  cursor: pointer;
  transition: all var(--transition-fast);
  user-select: none;
}

.course-code-badge:hover {
  background: rgba(255, 255, 255, 0.35);
  transform: scale(1.03);
}

.course-code-badge--copied {
  background: #ffffff !important;
  color: #059669 !important;
}

/* Аватарка преподавателя (overlap) */
.teacher-avatar-overlap {
  position: absolute;
  top: 115px;
  right: 20px;
  width: 50px;
  height: 50px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #1d72f2, #8b5cf6);
  border: 3px solid var(--color-surface);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 16px;
  font-weight: 800;
  z-index: 5;
}

/* Тело карточки */
.course-card-body {
  padding: 24px 20px 16px 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
  justify-content: space-between;
}

.course-description {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 16px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 38px;
}

.course-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.course-teacher,
.course-students {
  display: flex;
  align-items: center;
  gap: 6px;
}

.teacher-name-text {
  font-weight: 600;
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.course-students {
  font-weight: 500;
  color: var(--color-text-muted);
}

/* Подвал карточки */
.course-card-footer {
  border-top: 1px solid var(--color-border);
  padding-top: 12px;
}

.course-btn-enter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 9px 14px;
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.course-btn-enter:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.enter-arrow-icon {
  transition: transform var(--transition-fast);
}

.course-btn-enter:hover .enter-arrow-icon {
  transform: translateX(4px);
}

/* Пустые состояния */
.empty-state-card {
  text-align: center;
  padding: 64px 24px;
  background: var(--color-surface);
  border: 1.5px dashed var(--color-border);
  border-radius: var(--radius-2xl);
  max-width: 580px;
  margin: 32px auto;
}

.empty-icon-wrap {
  width: 80px;
  height: 80px;
  border-radius: var(--radius-full);
  background: var(--color-background);
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 20px auto;
}

.empty-icon-wrap--primary {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.empty-icon-wrap--teal {
  background: var(--color-teal-light);
  color: var(--color-teal);
}

.empty-title {
  font-size: 20px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.empty-desc {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 24px 0;
  max-width: 440px;
  margin-left: auto;
  margin-right: auto;
}

.btn-reset-filters {
  padding: 8px 18px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-reset-filters:hover {
  background: var(--color-background);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

/* Skeleton Loading */
.course-card-skeleton {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  overflow: hidden;
}

.skeleton-header {
  height: 140px;
  width: 100%;
}

.skeleton-body {
  padding: 24px 20px;
}

/* Диалог подтверждения удаления */
.confirm-delete-card {
  width: 100%;
  max-width: 420px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2xl);
  box-shadow: var(--shadow-modal);
  padding: 28px;
  text-align: center;
  margin: auto;
}

.confirm-icon-wrap {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-full);
  background: var(--color-coral-light);
  color: var(--color-coral);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px auto;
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
  margin: 0 0 24px 0;
}

.confirm-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.btn-delete-confirm {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: none;
  border-radius: var(--radius-lg);
  background: var(--color-coral);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-delete-confirm:hover:not(:disabled) {
  background: #e11d48;
}

/* Toast Notification */
.toast-notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  border-radius: var(--radius-xl);
  font-size: 14px;
  font-weight: 600;
  box-shadow: var(--shadow-modal);
  z-index: 100;
  backdrop-filter: blur(8px);
}

.toast-notification--success {
  background: #0f172a;
  color: #ffffff;
  border: 1px solid rgba(16, 185, 129, 0.4);
}

.dark .toast-notification--success {
  background: #1e293b;
  border-color: #10b981;
}

.toast-notification--info {
  background: #0f172a;
  color: #ffffff;
  border: 1px solid rgba(59, 142, 255, 0.4);
}

.toast-slide-enter-active { transition: all 250ms ease-out; }
.toast-slide-leave-active { transition: all 200ms ease-in; }
.toast-slide-enter-from { opacity: 0; transform: translateY(20px) scale(0.95); }
.toast-slide-leave-to { opacity: 0; transform: translateY(20px) scale(0.95); }

/* Transitions */
.dropdown-enter-active { transition: all 180ms ease-out; }
.dropdown-leave-active { transition: all 120ms ease-in; }
.dropdown-enter-from, .dropdown-leave-to { opacity: 0; transform: translateY(-6px) scale(0.95); }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity 200ms ease; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }

.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@media (max-width: 768px) {
  .home-page {
    padding: 16px;
  }

  .courses-grid {
    grid-template-columns: 1fr;
  }
}
</style>
