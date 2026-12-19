/* ================================================================
   Задача 9.2: Course Members Store (Pinia)
   Управление участниками курса: преподаватели, зачисленные учащиеся,
   приглашенные по email, добавление и исключение.
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { coursesService } from '@/api/courses.service';
import { useCoursesStore } from './courses';
import type { ICourseMemberWithDetails, IInviteResult, IUserSafe } from '@/types';

const STORAGE_KEY_PREFIX = 'lms_course_members_';

// Демонстрационные данные участников для демо-курсов (отрицательные ID не пересекаются с БД)
export const DEMO_COURSE_MEMBERS: Record<number, ICourseMemberWithDetails[]> = {
  [-1]: [
    {
      id: 1,
      course_id: -1,
      student_id: 11,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
      name: 'Алексей Смирнов',
      email: 'alex.smirnov@edu.local',
      current_role: 'student',
    },
    {
      id: 2,
      course_id: -1,
      student_id: 12,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
      name: 'Дарья Соколова',
      email: 'daria.sokolova@edu.local',
      current_role: 'student',
    },
    {
      id: 3,
      course_id: -1,
      student_id: 13,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
      name: 'Максим Васильев',
      email: 'maxim.vasiliev@edu.local',
      current_role: 'student',
    },
    {
      id: 4,
      course_id: -1,
      student_id: 14,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
      name: 'Екатерина Попова',
      email: 'ekaterina.popova@edu.local',
      current_role: 'student',
    },
    {
      id: 5,
      course_id: -1,
      student_id: 15,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
      name: 'Владислав Ковалев',
      email: 'vlad.kovalev@edu.local',
      current_role: 'student',
    },
    {
      id: 6,
      course_id: -1,
      student_id: 16,
      status: 'invited',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
      name: 'Анна Морозова',
      email: 'anna.morozova@edu.local',
      current_role: 'student',
    },
    {
      id: 7,
      course_id: -1,
      student_id: 17,
      status: 'invited',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
      name: 'Дмитрий Волков',
      email: 'dmitry.volkov@edu.local',
      current_role: 'student',
    },
  ],
  [-2]: [
    {
      id: 21,
      course_id: -2,
      student_id: 11,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
      name: 'Алексей Смирнов',
      email: 'alex.smirnov@edu.local',
      current_role: 'student',
    },
    {
      id: 22,
      course_id: -2,
      student_id: 14,
      status: 'joined',
      joined_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 11).toISOString(),
      name: 'Екатерина Попова',
      email: 'ekaterina.popova@edu.local',
      current_role: 'student',
    },
  ],
};

export function hasStoredMembersCache(courseId: number): boolean {
  try {
    return localStorage.getItem(`${STORAGE_KEY_PREFIX}${courseId}`) !== null;
  } catch {
    return false;
  }
}

export function getDemoJoinedMembersCount(courseId: number): number {
  return (DEMO_COURSE_MEMBERS[courseId] || []).filter((m) => m.status === 'joined').length;
}

export function getStoredJoinedMembersCount(courseId: number): number {
  try {
    const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${courseId}`);
    if (stored !== null) {
      const parsed = JSON.parse(stored) as ICourseMemberWithDetails[];
      if (Array.isArray(parsed)) {
        return parsed.filter((m) => m.status === 'joined').length;
      }
    }
  } catch {
    // fallback к демо-данным
  }
  return getDemoJoinedMembersCount(courseId);
}

export function addJoinedMemberToStorage(courseId: number, user: IUserSafe | null): number {
  let list: ICourseMemberWithDetails[] = [];
  try {
    const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${courseId}`);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } else {
      list = [...(DEMO_COURSE_MEMBERS[courseId] || [])];
    }
  } catch {
    list = [...(DEMO_COURSE_MEMBERS[courseId] || [])];
  }

  if (user) {
    const existingIdx = list.findIndex(
      (m) => m.student_id === user.id || m.email.toLowerCase() === user.email.toLowerCase()
    );
    if (existingIdx !== -1) {
      list[existingIdx] = {
        ...list[existingIdx],
        status: 'joined',
        joined_at: new Date().toISOString(),
      };
    } else {
      list.unshift({
        id: Date.now(),
        course_id: courseId,
        student_id: user.id,
        status: 'joined',
        joined_at: new Date().toISOString(),
        name: user.name,
        email: user.email,
        current_role: user.current_role,
      });
    }
  }

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${courseId}`, JSON.stringify(list));
  } catch (e) {
    console.warn('Failed to persist joined member to cache:', e);
  }

  return list.filter((m) => m.status === 'joined').length;
}

export const useCourseMembersStore = defineStore('courseMembers', () => {
  // ======= State =======
  const members = ref<ICourseMemberWithDetails[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const currentCourseId = ref<number | null>(null);
  const isInviteModalOpen = ref(false);
  const isServerOffline = ref(false);

  function _loadFromStorage(courseId: number): ICourseMemberWithDetails[] {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${courseId}`);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to parse course members cache:', e);
    }
    return DEMO_COURSE_MEMBERS[courseId] || [];
  }

  function _saveToStorage(courseId: number, items: ICourseMemberWithDetails[]) {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${courseId}`, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save course members cache:', e);
    }
  }

  // ======= Getters =======
  const totalCount = computed(() => members.value.length);
  const joinedMembers = computed(() => members.value.filter((m) => m.status === 'joined'));
  const invitedMembers = computed(() => members.value.filter((m) => m.status === 'invited'));
  const joinedCount = computed(() => joinedMembers.value.length);
  const invitedCount = computed(() => invitedMembers.value.length);

  // ======= Actions =======

  /**
   * Загрузка списка участников курса
   * GET /api/courses/:id/members
   */
  async function fetchMembers(courseId: number) {
    loading.value = true;
    error.value = null;
    currentCourseId.value = courseId;

    try {
      const serverMembers = await coursesService.getCourseMembers(courseId);
      isServerOffline.value = false;

      const list = Array.isArray(serverMembers) ? serverMembers : [];
      members.value = list;
      _saveToStorage(courseId, list);
      useCoursesStore().updateCourseStudentsCount(courseId, joinedCount.value);
    } catch (err: any) {
      console.info('Backend unreachable, using offline cached members:', err.message);
      isServerOffline.value = true;
      members.value = _loadFromStorage(courseId);
      useCoursesStore().updateCourseStudentsCount(courseId, joinedCount.value);
    } finally {
      loading.value = false;
    }
  }

  /**
   * Отправка приглашения учащемуся по Email
   * POST /api/courses/:id/invite
   */
  async function inviteStudent(courseId: number, rawEmail: string): Promise<IInviteResult> {
    const email = rawEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new Error('Укажите корректный адрес электронной почты');
    }

    // Проверяем, не состоит ли учащийся уже в курсе
    const existing = members.value.find((m) => m.email.toLowerCase() === email);
    if (existing) {
      if (existing.status === 'joined') {
        throw new Error('Этот учащийся уже зачислен в курс');
      } else {
        throw new Error('Приглашение этому учащемуся уже отправлено ранее');
      }
    }

    loading.value = true;
    error.value = null;

    try {
      let inviteResult: IInviteResult;

      try {
        inviteResult = await coursesService.inviteStudent(courseId, email);
        isServerOffline.value = false;
      } catch (serverErr: any) {
        // Если сервер ответил HTTP-ошибкой (400/403/404/409/500), пробрасываем её в UI, а не фейкуем локально
        if (serverErr?.status) {
          throw serverErr;
        }
        console.warn('Network unreachable on invite, adding locally:', serverErr.message);
        isServerOffline.value = true;

        const defaultName = email.split('@')[0];
        inviteResult = {
          courseId,
          courseTitle: 'Текущий курс',
          studentId: Date.now(),
          studentEmail: email,
          studentName: defaultName,
          status: 'invited',
          isNewUser: true,
        };
      }

      // Добавляем участника в список со статусом 'invited'
      const newMember: ICourseMemberWithDetails = {
        id: Date.now(),
        course_id: courseId,
        student_id: inviteResult.studentId,
        status: 'invited',
        joined_at: new Date().toISOString(),
        name: inviteResult.studentName,
        email: inviteResult.studentEmail,
        current_role: 'student',
      };

      members.value = [newMember, ...members.value];
      _saveToStorage(courseId, members.value);

      return inviteResult;
    } catch (err: any) {
      error.value = err.message || 'Ошибка отправки приглашения';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Исключение учащегося или отмена приглашения
   * DELETE /api/courses/:id/members/:studentId
   */
  async function removeMember(courseId: number, studentId: number): Promise<void> {
    try {
      await coursesService.removeMember(courseId, studentId).catch((e) => {
        console.warn('Server delete member error, removing locally:', e.message);
      });
    } finally {
      members.value = members.value.filter((m) => m.student_id !== studentId);
      _saveToStorage(courseId, members.value);
      useCoursesStore().updateCourseStudentsCount(courseId, joinedCount.value);
    }
  }

  function openInviteModal() {
    isInviteModalOpen.value = true;
  }

  function closeInviteModal() {
    isInviteModalOpen.value = false;
  }

  function resetMembers() {
    members.value = [];
    currentCourseId.value = null;
    error.value = null;
  }

  return {
    // State
    members,
    loading,
    error,
    currentCourseId,
    isInviteModalOpen,
    isServerOffline,
    // Getters
    totalCount,
    joinedMembers,
    invitedMembers,
    joinedCount,
    invitedCount,
    // Actions
    fetchMembers,
    inviteStudent,
    removeMember,
    resetMembers,
    openInviteModal,
    closeInviteModal,
  };
});
