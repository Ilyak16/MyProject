/* ================================================================
   Задача 10.1: Assignments Store (Pinia)
   Управление учебными заданиями курса: список, создание с вложениями,
   дедлайны, баллы, удаление и кэширование для оффлайн-режима.
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { assignmentsService } from '@/api/assignments.service';
import type { IAssignmentWithDetails, ICreateAssignmentDto } from '@/types';

// Демонстрационные учебные задания для демо-курсов (отрицательные ID не пересекаются с БД)
const DEMO_COURSE_ASSIGNMENTS: Record<number, IAssignmentWithDetails[]> = {
  [-1]: [
    {
      id: -201,
      course_id: -1,
      title: 'Практическая работа №1: Компоненты и реактивность в Vue 3',
      description:
        'Разработать компонентную структуру приложения с использованием Composition API, синтаксиса `<script setup lang="ts">` и строгой типизации TypeScript.\n\nТребования:\n1. Реализовать передачу данных через defineProps и событий через defineEmits.\n2. Настроить валидацию входящих параметров.\n3. Оформить код в соответствии с Google Style Guide.',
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
      ],
      my_submission: null,
    },
    {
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
          id: 2,
          assignment_id: 202,
          file_name: 'Шаблон_проекта_Pinia.zip',
          file_url: 'https://example.com/template.zip',
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        },
      ],
      my_submission: null,
    },
    {
      id: -203,
      course_id: -1,
      title: 'Итоговый курсовой проект: Разработка PWA приложения',
      description:
        'Разработка прогрессивного веб-приложения (PWA) с поддержкой Desktop и Mobile режимов, Service Worker, манифестом и оффлайн-кэшированием данных.',
      max_score: 100,
      deadline: null,
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
      submissions_count: 1,
      attachments: [],
      my_submission: null,
    },
  ],
  [-2]: [
    {
      id: -204,
      course_id: -2,
      title: 'Практикум: Сложные JOIN-запросы и агрегации',
      description: 'Составить и оптимизировать аналитические запросы к базе данных.',
      max_score: 100,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 4).toISOString(),
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString(),
      submissions_count: 2,
      attachments: [],
      my_submission: null,
    },
  ],
};

export const useAssignmentsStore = defineStore('assignments', () => {
  // ======= State =======
  const assignments = ref<IAssignmentWithDetails[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const currentCourseId = ref<number | null>(null);
  const isCreateModalOpen = ref(false);
  const isServerOffline = ref(false);

  const STORAGE_KEY_PREFIX = 'lms_course_assignments_';

  function _loadFromStorage(courseId: number): IAssignmentWithDetails[] {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${courseId}`);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to parse assignments cache:', e);
    }
    return DEMO_COURSE_ASSIGNMENTS[courseId] || [];
  }

  function _saveToStorage(courseId: number, items: IAssignmentWithDetails[]) {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${courseId}`, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save assignments cache:', e);
    }
  }

  // ======= Getters =======
  const totalCount = computed(() => assignments.value.length);
  const hasAssignments = computed(() => assignments.value.length > 0);

  // ======= Actions =======

  /**
   * Загрузка списка заданий курса
   * GET /api/courses/:courseId/assignments
   */
  async function fetchAssignments(courseId: number) {
    loading.value = true;
    error.value = null;
    currentCourseId.value = courseId;

    try {
      const serverAssignments = await assignmentsService.getCourseAssignments(courseId);
      isServerOffline.value = false;

      const list = Array.isArray(serverAssignments) ? serverAssignments : [];
      assignments.value = list;
      _saveToStorage(courseId, list);
    } catch (err: any) {
      console.info('Backend unreachable, using offline cached assignments:', err.message);
      isServerOffline.value = true;
      assignments.value = _loadFromStorage(courseId);
    } finally {
      loading.value = false;
    }
  }

  /**
   * Создание нового задания курса (Преподаватель)
   * POST /api/courses/:courseId/assignments
   */
  async function createAssignment(
    courseId: number,
    dto: ICreateAssignmentDto,
    files?: File[]
  ): Promise<IAssignmentWithDetails> {
    loading.value = true;
    error.value = null;

    const trimmedTitle = dto.title.trim();
    if (!trimmedTitle) {
      throw new Error('Название задания обязательно для заполнения');
    }

    try {
      let created: IAssignmentWithDetails;

      try {
        if (files && files.length > 0) {
          // Если прикреплены файлы, отправляем FormData
          const formData = new FormData();
          formData.append('title', trimmedTitle);
          if (dto.description) formData.append('description', dto.description.trim());
          if (dto.max_score) formData.append('max_score', String(dto.max_score));
          if (dto.deadline) formData.append('deadline', dto.deadline);
          if (dto.attachments && dto.attachments.length > 0) {
            formData.append('attachments', JSON.stringify(dto.attachments));
          }
          files.forEach((f) => formData.append('files', f));

          created = await assignmentsService.createAssignment(courseId, formData);
        } else {
          // JSON запрос
          created = await assignmentsService.createAssignment(courseId, {
            title: trimmedTitle,
            description: dto.description?.trim() || undefined,
            max_score: dto.max_score || 100,
            deadline: dto.deadline || null,
            attachments: dto.attachments && dto.attachments.length > 0 ? dto.attachments : undefined,
          });
        }
        isServerOffline.value = false;
      } catch (serverErr: any) {
        console.warn('Server error on create assignment, persisting locally:', serverErr);
        isServerOffline.value = true;

        const newId = Date.now();
        const savedAttachments = [
          ...(dto.attachments || []).map((a, i) => ({
            id: newId + i,
            assignment_id: newId,
            file_name: a.file_name,
            file_url: a.file_url,
            created_at: new Date().toISOString(),
          })),
          ...(files || []).map((f, i) => ({
            id: newId + 100 + i,
            assignment_id: newId,
            file_name: f.name,
            file_url: URL.createObjectURL(f),
            created_at: new Date().toISOString(),
          })),
        ];

        created = {
          id: newId,
          course_id: courseId,
          title: trimmedTitle,
          description: dto.description?.trim() || null,
          max_score: dto.max_score || 100,
          deadline: dto.deadline || null,
          created_at: new Date().toISOString(),
          submissions_count: 0,
          attachments: savedAttachments,
          my_submission: null,
        };
      }

      // Добавляем в начало списка заданий
      assignments.value = [created, ...assignments.value];
      _saveToStorage(courseId, assignments.value);

      return created;
    } catch (err: any) {
      error.value = err.message || 'Ошибка создания задания';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Удаление задания преподавателем
   * DELETE /api/assignments/:id
   */
  async function deleteAssignment(courseId: number, assignmentId: number): Promise<void> {
    try {
      await assignmentsService.deleteAssignment(assignmentId).catch((e) => {
        console.warn('Server delete error, removing locally:', e.message);
      });
    } finally {
      assignments.value = assignments.value.filter((a) => a.id !== assignmentId);
      _saveToStorage(courseId, assignments.value);
    }
  }

  function openCreateModal() {
    isCreateModalOpen.value = true;
  }

  function closeCreateModal() {
    isCreateModalOpen.value = false;
  }

  function resetAssignments() {
    assignments.value = [];
    currentCourseId.value = null;
    error.value = null;
  }

  return {
    // State
    assignments,
    loading,
    error,
    currentCourseId,
    isCreateModalOpen,
    isServerOffline,
    // Getters
    totalCount,
    hasAssignments,
    // Actions
    fetchAssignments,
    createAssignment,
    deleteAssignment,
    resetAssignments,
    openCreateModal,
    closeCreateModal,
  };
});
