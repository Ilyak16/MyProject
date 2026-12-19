/* ================================================================
   Утилиты управления локальным кэшем LMS
   - Версионирование схемы кэша для сброса устаревших демо-данных
   - Очистка пользовательских кэшей при выходе / смене аккаунта
   ================================================================ */

const CACHE_VERSION_KEY = 'lms_cache_version';
const CURRENT_CACHE_VERSION = '2';

const USER_CACHE_PREFIXES = [
  'lms_courses_cache',
  'lms_student_invitations_cache',
  'lms_course_members_',
  'lms_course_materials_',
  'lms_course_assignments_',
  'lms_course_gradebook_',
  'lms_assignment_sub_',
  'lms_assignment_grades_',
  'lms_assignment_comments_',
];

/**
 * Однократная миграция localStorage при обновлении схемы кэша:
 * удаляет старые ключи lms_*, в которых могли сохраниться демо-данные с пересечением ID.
 */
export function ensureCleanCacheVersion(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (localStorage.getItem(CACHE_VERSION_KEY) === CURRENT_CACHE_VERSION) {
      return;
    }
    clearUserLmsCaches();
    localStorage.setItem(CACHE_VERSION_KEY, CURRENT_CACHE_VERSION);
  } catch (e) {
    console.warn('Failed to migrate LMS cache version:', e);
  }
}

/**
 * Полная очистка пользовательских кэшей курсов, материалов, заданий, участников и оценок.
 */
export function clearUserLmsCaches(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && USER_CACHE_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch (e) {
    console.warn('Failed to clear LMS caches:', e);
  }
}
