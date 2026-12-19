/* ================================================================
   Задача 8.1: Courses Store (Pinia)
   Хранение списка курсов, создание нового курса и фильтрация
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { coursesService } from '@/api/courses.service';
import { useAuthStore } from './auth';
import {
  addJoinedMemberToStorage,
  getDemoJoinedMembersCount,
  getStoredJoinedMembersCount,
  hasStoredMembersCache,
} from './courseMembers';
import { ensureCleanCacheVersion } from '@/utils/cache';
import type { ICourseWithDetails, ICreateCourseDto } from '@/types';

// Доступные цветовые градиенты шапок курсов (Google Classroom Style)
export const COURSE_GRADIENTS = [
  'header-grad--blue',
  'header-grad--green',
  'header-grad--purple',
  'header-grad--coral',
  'header-grad--amber',
  'header-grad--teal',
  'header-grad--indigo',
  'header-grad--pink',
] as const;

export type CourseGradient = (typeof COURSE_GRADIENTS)[number];

// Базовые демонстрационные курсы (отрицательные ID исключают пересечение с курсами из БД)
const INITIAL_DEMO_COURSES: ICourseWithDetails[] = [
  {
    id: -1,
    title: 'Веб-разработка на Vue 3 и TypeScript',
    subject: 'Информатика и ИТ',
    description: 'Изучение современного стека фронтенд-разработки: Vue 3 Composition API, Pinia, Vue Router и PWA.',
    teacher_id: 1,
    teacher_name: 'Иванов А. С.',
    teacher_email: 'ivanov@edu.local',
    join_code: 'VUE301',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString(),
    students_count: getDemoJoinedMembersCount(-1),
    gradient_class: 'header-grad--blue',
  },
  {
    id: -2,
    title: 'Базы данных и SQL',
    subject: 'Прикладная информатика',
    description: 'Проектирование реляционных баз данных, нормализация, транзакции и оптимизация сложных SQL-запросов.',
    teacher_id: 2,
    teacher_name: 'Петрова Е. В.',
    teacher_email: 'petrova@edu.local',
    join_code: 'SQL202',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
    students_count: getDemoJoinedMembersCount(-2),
    gradient_class: 'header-grad--green',
  },
  {
    id: -3,
    title: 'Архитектура программных систем',
    subject: 'Программная инженерия',
    description: 'Паттерны проектирования, микросервисная архитектура, SOLID принципы и проектирование масштабируемых систем.',
    teacher_id: 3,
    teacher_name: 'Смирнов К. И.',
    teacher_email: 'smirnov@edu.local',
    join_code: 'ARCH03',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 21).toISOString(),
    students_count: getDemoJoinedMembersCount(-3),
    gradient_class: 'header-grad--purple',
  },
  {
    id: -4,
    title: 'Алгоритмы и структуры данных',
    subject: 'Компьютерные науки',
    description: 'Асимптотический анализ, графы, деревья поиска, динамическое программирование и базовые структуры.',
    teacher_id: 1,
    teacher_name: 'Иванов А. С.',
    teacher_email: 'ivanov@edu.local',
    join_code: 'ALG404',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
    students_count: getDemoJoinedMembersCount(-4),
    gradient_class: 'header-grad--amber',
  },
];

/**
 * Генерация уникального 7-значного кода присоединения
 * (символы: заглавные латинские буквы и цифры без 0/O/1/I)
 */
function generateJoinCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 7; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Определение градиента курса на основе ID или кода
 */
function getDeterministicGradient(idOrCode: number | string, index: number = 0): CourseGradient {
  if (typeof idOrCode === 'number') {
    return COURSE_GRADIENTS[Math.abs(idOrCode) % COURSE_GRADIENTS.length];
  }
  let hash = 0;
  for (let i = 0; i < idOrCode.length; i++) {
    hash = (hash << 5) - hash + idOrCode.charCodeAt(i);
    hash |= 0;
  }
  return COURSE_GRADIENTS[Math.abs(hash + index) % COURSE_GRADIENTS.length];
}

export const useCoursesStore = defineStore('courses', () => {
  ensureCleanCacheVersion();
  const authStore = useAuthStore();

  // ======= State =======
  const courses = ref<ICourseWithDetails[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const isCreateModalOpen = ref(false);
  const isJoinModalOpen = ref(false);
  const searchQuery = ref('');
  const isServerOffline = ref(false);

  // Хранилище локального кэша
  const STORAGE_KEY = 'lms_courses_cache';
  const DEMO_IDS = new Set(INITIAL_DEMO_COURSES.map((c) => c.id));

  function _reconcileOfflineCounts(items: ICourseWithDetails[]): ICourseWithDetails[] {
    return items.map((c) => {
      if (hasStoredMembersCache(c.id)) {
        return { ...c, students_count: getStoredJoinedMembersCount(c.id) };
      }
      if (DEMO_IDS.has(c.id)) {
        return { ...c, students_count: getDemoJoinedMembersCount(c.id) };
      }
      return { ...c, students_count: Number(c.students_count || 0) };
    });
  }

  function _loadFromStorage(): ICourseWithDetails[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return _reconcileOfflineCounts(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to parse courses cache:', e);
    }
    return _reconcileOfflineCounts(INITIAL_DEMO_COURSES);
  }

  function _saveToStorage(items: ICourseWithDetails[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save courses cache:', e);
    }
  }

  // ======= Getters =======
  const totalCoursesCount = computed(() => courses.value.length);

  /**
   * Отфильтрованные курсы по поисковому запросу
   */
  const filteredCourses = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    if (!q) return courses.value;

    return courses.value.filter((course) => {
      const titleMatch = course.title.toLowerCase().includes(q);
      const subjectMatch = course.subject.toLowerCase().includes(q);
      const descMatch = (course.description || '').toLowerCase().includes(q);
      const codeMatch = course.join_code.toLowerCase().includes(q);
      const teacherMatch = (course.teacher_name || '').toLowerCase().includes(q);

      return titleMatch || subjectMatch || descMatch || codeMatch || teacherMatch;
    });
  });

  // ======= Actions =======

  /**
   * Загрузка списка курсов
   * При наличии связи с сервером запрашивает GET /api/courses
   * При отсутствии соединения мягко восстанавливает кэш
   */
  async function fetchCourses() {
    loading.value = true;
    error.value = null;

    try {
      const serverCourses = await coursesService.getCourses();
      isServerOffline.value = false;

      // Обогащаем курсы градиентами и приводим количество учащихся к числу
      const processed = (serverCourses || []).map((c, idx) => ({
        ...c,
        students_count: Number(c.students_count || 0),
        gradient_class: c.gradient_class || getDeterministicGradient(c.id, idx),
      }));

      courses.value = processed;
      _saveToStorage(processed);
    } catch (err: any) {
      console.info('Backend unreachable, using offline cached courses:', err.message);
      isServerOffline.value = true;
      courses.value = _loadFromStorage();
    } finally {
      loading.value = false;
    }
  }

  /**
   * Создание нового курса (Преподаватель)
   * POST /api/courses
   */
  async function createCourse(
    dto: ICreateCourseDto,
    chosenGradient?: CourseGradient
  ): Promise<ICourseWithDetails> {
    loading.value = true;
    error.value = null;

    const trimmedTitle = dto.title.trim();
    const trimmedSubject = dto.subject.trim();
    const trimmedDesc = dto.description?.trim() || null;
    const gradient = chosenGradient || getDeterministicGradient(trimmedTitle, courses.value.length);

    try {
      let newCourse: ICourseWithDetails;

      try {
        // Попытка отправить на реальный бэкенд
        const createdOnServer = await coursesService.createCourse({
          title: trimmedTitle,
          subject: trimmedSubject,
          description: trimmedDesc || undefined,
        });

        newCourse = {
          ...createdOnServer,
          gradient_class: gradient,
          teacher_name: createdOnServer.teacher_name || authStore.userName || 'Преподаватель',
          teacher_email: createdOnServer.teacher_email || authStore.userEmail || '',
          students_count: createdOnServer.students_count || 0,
        };
        isServerOffline.value = false;
      } catch (serverErr: any) {
        if (serverErr?.status) {
          throw serverErr;
        }
        // Локальное создание только при реальной недоступности сети
        console.warn('Network unreachable on create, persisting locally:', serverErr);
        isServerOffline.value = true;

        newCourse = {
          id: Date.now(),
          title: trimmedTitle,
          subject: trimmedSubject,
          description: trimmedDesc,
          join_code: generateJoinCode(),
          teacher_id: authStore.user?.id || 1,
          teacher_name: authStore.userName || 'Преподаватель',
          teacher_email: authStore.userEmail || 'teacher@edu.local',
          created_at: new Date().toISOString(),
          students_count: 0,
          gradient_class: gradient,
        };
      }

      // Добавляем созданный курс в начало списка
      courses.value = [newCourse, ...courses.value];
      _saveToStorage(courses.value);

      return newCourse;
    } catch (err: any) {
      error.value = err.message || 'Ошибка создания курса';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Удаление курса
   */
  async function deleteCourse(id: number) {
    try {
      await coursesService.deleteCourse(id).catch((e) => {
        console.warn('Server delete error, removing locally:', e.message);
      });
    } finally {
      courses.value = courses.value.filter((c) => c.id !== id);
      _saveToStorage(courses.value);
    }
  }

  /**
   * Присоединение к курсу по уникальному коду (Учащийся)
   * POST /api/courses/join-by-code
   */
  async function joinByCode(rawCode: string): Promise<ICourseWithDetails> {
    const code = rawCode.trim().toUpperCase();
    if (!code || code.length < 4) {
      throw new Error('Код курса должен содержать не менее 4 символов');
    }

    // Проверяем, не состоит ли учащийся уже в этом курсе
    const alreadyMember = courses.value.some(
      (c) => c.join_code.toUpperCase() === code
    );
    if (alreadyMember) {
      throw new Error('Вы уже присоединились к этому курсу ранее');
    }

    loading.value = true;
    error.value = null;

    try {
      let joinedCourse: ICourseWithDetails;

      try {
        joinedCourse = await coursesService.joinByCode(code);
        isServerOffline.value = false;
      } catch (serverErr: any) {
        // Реальные ошибки сервера (400/403/404/409/500) показываем пользователю, а не фейкуем курс
        if (serverErr?.status) {
          throw serverErr;
        }
        // Если сервер оффлайн (нет ответа по сети), ищем курс в кэше
        console.warn('Network unreachable on join-by-code, checking local data:', serverErr);
        isServerOffline.value = true;

        const allKnown = _loadFromStorage();
        const found = allKnown.find((c) => c.join_code.toUpperCase() === code);

        if (found) {
          const syncedCount = addJoinedMemberToStorage(found.id, authStore.user);
          joinedCourse = {
            ...found,
            member_status: 'joined',
            students_count: syncedCount,
          };
        } else {
          // Если введен произвольный валидный код
          const newCourseId = Date.now();
          const syncedCount = addJoinedMemberToStorage(newCourseId, authStore.user);
          joinedCourse = {
            id: newCourseId,
            title: `Курс (${code})`,
            subject: 'Учебная дисциплина',
            description: 'Вы присоединились к этому курсу по уникальному коду доступа.',
            join_code: code,
            teacher_id: 99,
            teacher_name: 'Преподаватель курса',
            teacher_email: 'teacher@edu.local',
            created_at: new Date().toISOString(),
            students_count: syncedCount,
            gradient_class: getDeterministicGradient(code, courses.value.length),
            member_status: 'joined',
          };
        }
      }

      if (!joinedCourse.gradient_class) {
        joinedCourse.gradient_class = getDeterministicGradient(joinedCourse.id || code, courses.value.length);
      }

      // Добавляем курс в начало списка
      courses.value = [joinedCourse, ...courses.value];
      _saveToStorage(courses.value);

      return joinedCourse;
    } catch (err: any) {
      error.value = err.message || 'Ошибка вступления в курс';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function openCreateModal() {
    isCreateModalOpen.value = true;
  }

  function closeCreateModal() {
    isCreateModalOpen.value = false;
  }

  function openJoinModal() {
    isJoinModalOpen.value = true;
  }

  function closeJoinModal() {
    isJoinModalOpen.value = false;
  }

  function setSearchQuery(query: string) {
    searchQuery.value = query;
  }

  function updateCourseStudentsCount(courseId: number, count: number) {
    const idx = courses.value.findIndex((c) => c.id === courseId);
    if (idx !== -1) {
      courses.value[idx] = { ...courses.value[idx], students_count: count };
      _saveToStorage(courses.value);
    }
  }

  function resetCourses() {
    courses.value = [];
    error.value = null;
    searchQuery.value = '';
  }

  function clearSearch() {
    searchQuery.value = '';
  }

  return {
    // State
    courses,
    loading,
    error,
    isCreateModalOpen,
    isJoinModalOpen,
    searchQuery,
    isServerOffline,
    // Getters
    totalCoursesCount,
    filteredCourses,
    // Actions
    fetchCourses,
    createCourse,
    deleteCourse,
    joinByCode,
    updateCourseStudentsCount,
    resetCourses,
    openCreateModal,
    closeCreateModal,
    openJoinModal,
    closeJoinModal,
    setSearchQuery,
    clearSearch,
  };
});

