<script setup lang="ts">
/* ================================================================
   Задача 9.1: Страница курса (CoursePage)
   - Контрастный баннер курса с кодом доступа
   - Навигационные вкладки: «Лента», «Задания», «Пользователи», «Оценки»
   - Вкладка «Лента»: форма публикации (для преподавателя),
     хронологический список объявлений и материалов с файлами/ссылками
   - Правый инфо-виджет «Предстоящие задания» на десктопе
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useCoursesStore } from '@/stores/courses';
import { useMaterialsStore } from '@/stores/materials';
import { useAssignmentsStore } from '@/stores/assignments';
import { useCourseMembersStore } from '@/stores/courseMembers';
import { coursesService } from '@/api/courses.service';
import type { ICourseWithDetails } from '@/types';

// Компоненты курса
import CourseHeaderBanner from '@/components/courses/CourseHeaderBanner.vue';
import CourseNavigationTabs, { type CourseTabId } from '@/components/courses/CourseNavigationTabs.vue';
import CreatePostForm from '@/components/courses/CreatePostForm.vue';
import CourseFeedList from '@/components/courses/CourseFeedList.vue';
import UpcomingAssignmentsWidget from '@/components/courses/UpcomingAssignmentsWidget.vue';
import CoursePeopleTab from '@/components/courses/CoursePeopleTab.vue';
import CourseAssignmentsTab from '@/components/courses/CourseAssignmentsTab.vue';
import CourseGradesTab from '@/components/courses/CourseGradesTab.vue';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const coursesStore = useCoursesStore();
const materialsStore = useMaterialsStore();
const assignmentsStore = useAssignmentsStore();
const membersStore = useCourseMembersStore();

// Состояния страницы
const activeTab = ref<CourseTabId>('feed');
const course = ref<ICourseWithDetails | null>(null);
const loadingCourse = ref(true);
const courseError = ref<string | null>(null);
const upcomingAssignments = computed(() => {
  return assignmentsStore.assignments
    .filter((a) => a.deadline !== null)
    .map((a) => ({
      id: a.id,
      course_id: a.course_id,
      title: a.title,
      deadline: a.deadline,
      max_score: a.max_score,
    }));
});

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

const courseId = computed(() => {
  const idParam = route.params.id;
  return typeof idParam === 'string' ? parseInt(idParam, 10) : Number(idParam);
});

// Проверка: является ли текущий пользователь создателем этого курса
const isCourseTeacher = computed(() => {
  if (!authStore.isTeacher) return false;
  if (!course.value) return false;
  if (course.value.id < 0) return true;
  return course.value.teacher_id === authStore.user?.id;
});

/**
 * Инициализация данных курса
 */
async function loadCourseData() {
  const id = courseId.value;
  course.value = null;
  materialsStore.resetMaterials();
  assignmentsStore.resetAssignments();
  membersStore.resetMembers();

  if (!id || isNaN(id)) {
    courseError.value = 'Некорректный идентификатор курса';
    loadingCourse.value = false;
    return;
  }

  loadingCourse.value = true;
  courseError.value = null;

  try {
    // 1. Для реальных курсов (id > 0) проверяем доступ на сервере; при оффлайне берем кэш
    let foundCourse: ICourseWithDetails | undefined;

    if (id > 0) {
      try {
        foundCourse = await coursesService.getCourseById(id);
      } catch (err: any) {
        if (err?.status === 403 || err?.status === 404 || err?.status === 401) {
          courseError.value = err.message || 'Курс не найден или у вас нет к нему доступа';
          return;
        }
        console.warn('Could not fetch course by id from API (trying cache):', err.message);
      }
    }

    if (!foundCourse) {
      foundCourse = coursesStore.courses.find((c) => c.id === id);
      if (!foundCourse && coursesStore.courses.length === 0) {
        await coursesStore.fetchCourses();
        foundCourse = coursesStore.courses.find((c) => c.id === id);
      }
    }

    if (foundCourse) {
      const cachedCourse = coursesStore.courses.find((c) => c.id === id);
      if (!foundCourse.gradient_class && cachedCourse?.gradient_class) {
        foundCourse.gradient_class = cachedCourse.gradient_class;
      }
      course.value = foundCourse;
      document.title = `${foundCourse.title} — Класс`;
    } else {
      courseError.value = 'Курс не найден или у вас нет к нему доступа';
      return;
    }

// 3. Загрузка ленты материалов
    await materialsStore.fetchMaterials(id);

    // 4. Загрузка заданий для инфо-виджета и вкладки «Задания»
    await assignmentsStore.fetchAssignments(id);
  } catch (err: any) {
    courseError.value = err.message || 'Ошибка загрузки данных курса';
  } finally {
    loadingCourse.value = false;
  }
}

// Удаление публикации преподавателем
async function handleDeleteMaterial(materialId: number) {
  try {
    await materialsStore.deleteMaterial(courseId.value, materialId);
    showToast('Публикация успешно удалена', 'success');
  } catch (err: any) {
    showToast(err.message || 'Не удалось удалить публикацию', 'error');
  }
}

function handleViewAllAssignments() {
  activeTab.value = 'assignments';
}

function goBack() {
  router.push({ name: 'Home' });
}

onMounted(() => {
  const queryTab = route.query.tab as CourseTabId;
  if (queryTab && ['feed', 'assignments', 'people', 'grades'].includes(queryTab)) {
    activeTab.value = queryTab;
  }
  loadCourseData();
});

watch(
  () => route.params.id,
  () => {
    loadCourseData();
  }
);

watch(
  () => authStore.currentRole,
  () => {
    loadCourseData();
  }
);

watch(
  () => route.query.tab,
  (newTab) => {
    if (newTab && ['feed', 'assignments', 'people', 'grades'].includes(newTab as CourseTabId)) {
      activeTab.value = newTab as CourseTabId;
    }
  }
);
</script>

<template>
  <div class="course-page-wrapper">
    <!-- Всплывающие уведомления (Toasts) -->
    <div class="toast-stack" aria-live="polite">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast-item animate-slide-in"
        :class="`toast-item--${toast.type}`"
      >
        <span class="toast-msg">{{ toast.message }}</span>
      </div>
    </div>

    <!-- СОСТОЯНИЕ ЗАГРУЗКИ КУРСА -->
    <div v-if="loadingCourse" class="course-loading-state">
      <div class="banner-skeleton animate-pulse"></div>
      <div class="tabs-skeleton animate-pulse"></div>
      <div class="content-skeleton-grid">
        <div class="skeleton-main animate-pulse"></div>
        <div class="skeleton-side animate-pulse"></div>
      </div>
    </div>

    <!-- ОШИБКА: КУРС НЕ НАЙДЕН -->
    <div v-else-if="courseError || !course" class="course-error-state animate-fade-in">
      <div class="error-card">
        <div class="error-icon-box">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </div>
        <h2 class="error-title">{{ courseError || 'Курс не найден' }}</h2>
        <p class="error-desc">
          Возможно, курс был удален, либо у вашей учетной записи нет прав для просмотра материалов.
        </p>
        <button class="btn-return" @click="goBack">
          Вернуться ко всем курсам
        </button>
      </div>
    </div>

    <!-- ОСНОВНОЙ КОНТЕНТ КУРСА -->
    <div v-else class="course-main-content">
      <!-- 1. Верхний баннер курса с кодом доступа -->
      <CourseHeaderBanner
        :course="course"
        :is-teacher="isCourseTeacher"
        @toast="showToast"
      />

      <!-- 2. Вкладки навигации курса («Лента», «Задания», «Пользователи», «Оценки») -->
      <CourseNavigationTabs
        v-model:active-tab="activeTab"
        :is-teacher="isCourseTeacher"
      />

      <!-- 3. ВКЛАДКА: «ЛЕНТА» -->
      <div v-if="activeTab === 'feed'" class="tab-feed-layout">
        <!-- Левая колонка: форма публикации + лента постов -->
        <main class="feed-main-col" id="course-feed-main">
          <!-- Форма создания публикации (для преподавателя) -->
          <CreatePostForm
            v-if="isCourseTeacher"
            :course-id="course.id"
            @toast="showToast"
          />

          <!-- Список материалов и объявлений -->
          <CourseFeedList
            :materials="materialsStore.materials"
            :loading="materialsStore.loading"
            :is-teacher="isCourseTeacher"
            @delete="handleDeleteMaterial"
          />
        </main>

        <!-- Правая колонка: виджет «Предстоящие задания» -->
        <aside class="feed-side-col">
          <UpcomingAssignmentsWidget
            :course-id="course.id"
            :assignments="upcomingAssignments"
            @view-all="handleViewAllAssignments"
          />
        </aside>
      </div>

      <!-- 4. ВКЛАДКА: «ЗАДАНИЯ» (Задача 10.1) -->
      <CourseAssignmentsTab
        v-else-if="activeTab === 'assignments'"
        :course="course"
        :is-teacher="isCourseTeacher"
        @toast="showToast"
      />

      <!-- 5. ВКЛАДКА: «ПОЛЬЗОВАТЕЛИ» (Задача 9.2) -->
      <CoursePeopleTab
        v-else-if="activeTab === 'people'"
        :course="course"
        :is-teacher="isCourseTeacher"
        @toast="showToast"
      />

      <!-- 6. ВКЛАДКА: «ОЦЕНКИ» (Задача 11.1) -->
      <CourseGradesTab
        v-else-if="activeTab === 'grades'"
        :course="course"
        :is-teacher="isCourseTeacher"
        @toast="showToast"
      />
    </div>
  </div>
</template>

<style scoped>
.course-page-wrapper {
  max-width: 1200px;
  margin: 0 auto;
  position: relative;
  padding-bottom: 40px;
}

/* Сетка вкладки «Лента» */
.tab-feed-layout {
  display: grid;
  grid-template-columns: 1fr 310px;
  gap: 24px;
  align-items: start;
}

.feed-main-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.feed-side-col {
  position: sticky;
  top: 84px;
}

/* Плейсхолдеры вкладок */
.tab-placeholder-card {
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-xl);
  padding: 56px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 600px;
  margin: 20px auto;
}

.placeholder-icon {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-full);
  background: var(--color-surface-variant);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.tab-placeholder-card h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.tab-placeholder-card p {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 20px 0;
}

.btn-tab-back {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-tab-back:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

/* Состояние загрузки */
.course-loading-state {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.banner-skeleton {
  height: 220px;
  border-radius: var(--radius-2xl);
  background: var(--color-surface-variant);
}

.tabs-skeleton {
  height: 44px;
  width: 320px;
  border-radius: var(--radius-md);
  background: var(--color-surface-variant);
}

.content-skeleton-grid {
  display: grid;
  grid-template-columns: 1fr 310px;
  gap: 24px;
}

.skeleton-main {
  height: 380px;
  border-radius: var(--radius-xl);
  background: var(--color-surface-variant);
}

.skeleton-side {
  height: 240px;
  border-radius: var(--radius-xl);
  background: var(--color-surface-variant);
}

/* Ошибка курса */
.course-error-state {
  display: flex;
  justify-content: center;
  padding: 48px 0;
}

.error-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 40px;
  text-align: center;
  max-width: 460px;
}

.error-icon-box {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-full);
  background: rgba(239, 68, 68, 0.1);
  color: var(--color-danger);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.error-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 10px 0;
}

.error-desc {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 24px 0;
}

.btn-return {
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 20px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-return:hover {
  background: var(--color-primary-hover);
}

/* Стек всплывающих уведомлений */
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
  display: flex;
  align-items: center;
  pointer-events: auto;
  border-left: 4px solid var(--color-primary);
}

.toast-item--success {
  border-left-color: #10b981;
}

.toast-item--error {
  border-left-color: #ef4444;
}

/* Адаптивность под планшеты и мобильные */
@media (max-width: 992px) {
  .tab-feed-layout {
    grid-template-columns: 1fr;
  }

  .feed-side-col {
    position: static;
    order: -1; /* На мобильных/планшетах блок предстоящих заданий может быть сверху или снизу */
    margin-bottom: 20px;
  }
}
</style>
