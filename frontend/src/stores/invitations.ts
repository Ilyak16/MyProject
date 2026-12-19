/* ================================================================
   Задача 8.2: Invitations Store (Pinia)
   Хранилище приглашений в курсы для роли «Учащийся»
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { invitationsService } from '@/api/invitations.service';
import { useAuthStore } from './auth';
import { addJoinedMemberToStorage } from './courseMembers';
import { useCoursesStore } from './courses';
import type { ICourseWithDetails, IInvitation } from '@/types';

// Демонстрационные приглашения для тестирования интерфейса учащегося
const INITIAL_DEMO_INVITATIONS: IInvitation[] = [
  {
    invitation_id: 101,
    course_id: -1,
    status: 'invited',
    invited_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    course_title: 'Веб-разработка на Vue 3 и TypeScript',
    course_subject: 'Информатика и ИТ',
    course_description: 'Изучение современного стека фронтенд-разработки: Vue 3 Composition API, Pinia, Vue Router и PWA.',
    join_code: 'VUE301',
    teacher_name: 'Иванов А. С.',
    teacher_email: 'ivanov@edu.local',
  },
  {
    invitation_id: 102,
    course_id: -2,
    status: 'invited',
    invited_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    course_title: 'Базы данных и SQL',
    course_subject: 'Прикладная информатика',
    course_description: 'Проектирование реляционных баз данных, нормализация и сложные запросы.',
    join_code: 'SQL202',
    teacher_name: 'Петрова Е. В.',
    teacher_email: 'petrova@edu.local',
  },
];

export const useInvitationsStore = defineStore('invitations', () => {
  const coursesStore = useCoursesStore();

  // ======= State =======
  const invitations = ref<IInvitation[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const isServerOffline = ref(false);

  const STORAGE_KEY = 'lms_student_invitations_cache';

  function _loadFromStorage(): IInvitation[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to parse invitations cache:', e);
    }
    return INITIAL_DEMO_INVITATIONS;
  }

  function _saveToStorage(items: IInvitation[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save invitations cache:', e);
    }
  }

  // ======= Getters =======
  const hasInvitations = computed(() => invitations.value.length > 0);
  const invitationsCount = computed(() => invitations.value.length);

  // ======= Actions =======

  /**
   * Загрузка списка приглашений для текущего учащегося
   * GET /api/invitations
   */
  async function fetchInvitations() {
    loading.value = true;
    error.value = null;

    try {
      const data = await invitationsService.getInvitations();
      isServerOffline.value = false;

      const list = Array.isArray(data) ? data : [];
      invitations.value = list;
      _saveToStorage(list);
    } catch (err: any) {
      console.info('Backend unreachable, using offline cached invitations:', err.message);
      isServerOffline.value = true;
      invitations.value = _loadFromStorage();
    } finally {
      loading.value = false;
    }
  }

  /**
   * Принятие приглашения в курс
   * POST /api/invitations/:id/accept
   */
  async function acceptInvitation(invitationId: number): Promise<ICourseWithDetails> {
    loading.value = true;
    error.value = null;

    const targetInvite = invitations.value.find((inv) => inv.invitation_id === invitationId);
    if (!targetInvite) {
      throw new Error('Приглашение не найдено');
    }

    try {
      let joinedCourse: ICourseWithDetails;

      try {
        // Попытка отправить запрос на сервер
        joinedCourse = await invitationsService.acceptInvitation(invitationId);
        isServerOffline.value = false;
      } catch (serverErr: any) {
        if (serverErr?.status) {
          throw serverErr;
        }
        console.warn('Network unreachable on accept, fallback local accept:', serverErr);
        isServerOffline.value = true;

        const syncedCount = addJoinedMemberToStorage(targetInvite.course_id, useAuthStore().user);
        joinedCourse = {
          id: targetInvite.course_id,
          title: targetInvite.course_title,
          subject: targetInvite.course_subject,
          description: targetInvite.course_description,
          join_code: targetInvite.join_code,
          teacher_id: 1,
          teacher_name: targetInvite.teacher_name,
          teacher_email: targetInvite.teacher_email,
          created_at: targetInvite.invited_at,
          students_count: syncedCount,
          member_status: 'joined',
          gradient_class: 'header-grad--teal',
        };
      }

      // Удаляем приглашение из списка
      invitations.value = invitations.value.filter((inv) => inv.invitation_id !== invitationId);
      _saveToStorage(invitations.value);

      // Добавляем курс в coursesStore, если его еще там нет
      const alreadyInList = coursesStore.courses.some((c) => c.id === joinedCourse.id);
      if (!alreadyInList) {
        coursesStore.courses.unshift(joinedCourse);
      }

      return joinedCourse;
    } catch (err: any) {
      error.value = err.message || 'Ошибка принятия приглашения';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Отклонение приглашения в курс
   * POST /api/invitations/:id/decline
   */
  async function declineInvitation(invitationId: number): Promise<void> {
    loading.value = true;
    error.value = null;

    try {
      try {
        await invitationsService.declineInvitation(invitationId);
        isServerOffline.value = false;
      } catch (serverErr) {
        console.warn('Server decline failed, removing locally:', serverErr);
      }

      invitations.value = invitations.value.filter((inv) => inv.invitation_id !== invitationId);
      _saveToStorage(invitations.value);
    } catch (err: any) {
      error.value = err.message || 'Ошибка отклонения приглашения';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function resetInvitations() {
    invitations.value = [];
    error.value = null;
  }

  return {
    // State
    invitations,
    loading,
    error,
    isServerOffline,
    // Getters
    hasInvitations,
    invitationsCount,
    // Actions
    fetchInvitations,
    acceptInvitation,
    declineInvitation,
    resetInvitations,
  };
});
