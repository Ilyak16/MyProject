/* ================================================================
   Задача 9.1: Materials Store (Pinia)
   Лента курса: материалы, объявления, файлы и ссылки
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { materialsService } from '@/api/materials.service';
import { useAuthStore } from './auth';
import type { ICreateMaterialAttachmentDto, IMaterialWithDetails } from '@/types';

// Демонстрационные материалы для демо-курса (отрицательный ID исключает коллизию с БД)
const DEMO_COURSE_MATERIALS: Record<number, IMaterialWithDetails[]> = {
  [-1]: [
    {
      id: -101,
      course_id: -1,
      author_id: 1,
      author_name: 'Иванов А. С.',
      author_email: 'ivanov@edu.local',
      content:
        'Приветствую всех на курсе «Веб-разработка на Vue 3 и TypeScript»!\n\nВ этом семестре мы изучим архитектуру современных SPA-приложений, работу с реактивностью, Composition API, Pinia и создание PWA. Пожалуйста, внимательно ознакомьтесь с программой курса и критериями оценивания в прикрепленном регламенте.',
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
      attachments: [
        {
          id: 1,
          material_id: 101,
          file_name: 'Программа_курса_и_регламент.pdf',
          file_url: 'https://example.com/syllabus.pdf',
          file_type: 'application/pdf',
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
        },
        {
          id: 2,
          material_id: 101,
          file_name: 'Официальная документация Vue 3',
          file_url: 'https://vuejs.org/guide/introduction.html',
          file_type: 'link',
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
        },
      ],
    },
    {
      id: -102,
      course_id: -1,
      author_id: 1,
      author_name: 'Иванов А. С.',
      author_email: 'ivanov@edu.local',
      content:
        'Материалы к лекции №2 «Компонентный подход и управление состоянием с помощью Pinia» загружены. Обязательно ознакомьтесь с примерами кода перед выполнением практического задания.',
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
      attachments: [
        {
          id: 3,
          material_id: 102,
          file_name: 'Лекция_2_State_Management.pdf',
          file_url: 'https://example.com/lecture2.pdf',
          file_type: 'application/pdf',
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
        },
        {
          id: 4,
          material_id: 102,
          file_name: 'Репозиторий с примерами к лекции (GitHub)',
          file_url: 'https://github.com/vuejs/pinia',
          file_type: 'link',
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
        },
      ],
    },
  ],
};

export const useMaterialsStore = defineStore('materials', () => {
  const authStore = useAuthStore();

  // ======= State =======
  const materials = ref<IMaterialWithDetails[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const currentCourseId = ref<number | null>(null);
  const isServerOffline = ref(false);

  const STORAGE_KEY_PREFIX = 'lms_course_materials_';

  function _loadFromStorage(courseId: number): IMaterialWithDetails[] {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${courseId}`);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to parse materials cache:', e);
    }
    return DEMO_COURSE_MATERIALS[courseId] || [];
  }

  function _saveToStorage(courseId: number, items: IMaterialWithDetails[]) {
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${courseId}`, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to save materials cache:', e);
    }
  }

  // ======= Getters =======
  const materialsCount = computed(() => materials.value.length);
  const hasMaterials = computed(() => materials.value.length > 0);

  // ======= Actions =======

  /**
   * Загрузка ленты материалов курса
   * GET /api/courses/:courseId/materials
   */
  async function fetchMaterials(courseId: number) {
    loading.value = true;
    error.value = null;
    currentCourseId.value = courseId;

    try {
      const data = await materialsService.getCourseMaterials(courseId);
      isServerOffline.value = false;

      const list = Array.isArray(data) ? data : [];
      materials.value = list;
      _saveToStorage(courseId, list);
    } catch (err: any) {
      console.info('Backend unreachable, using offline cached materials:', err.message);
      isServerOffline.value = true;
      materials.value = _loadFromStorage(courseId);
    } finally {
      loading.value = false;
    }
  }

  /**
   * Публикация нового материала / объявления (Преподаватель)
   * POST /api/courses/:courseId/materials
   */
  async function createMaterial(
    courseId: number,
    content: string,
    attachments: ICreateMaterialAttachmentDto[],
    files?: File[]
  ): Promise<IMaterialWithDetails> {
    loading.value = true;
    error.value = null;

    const trimmedContent = content.trim();
    if (!trimmedContent) {
      throw new Error('Текст объявления обязателен для публикации');
    }

    try {
      let created: IMaterialWithDetails;

      try {
        if (files && files.length > 0) {
          // Если прикреплены локальные файлы, отправляем FormData
          const formData = new FormData();
          formData.append('content', trimmedContent);
          files.forEach((f) => formData.append('files', f));
          if (attachments && attachments.length > 0) {
            formData.append('attachments', JSON.stringify(attachments));
          }
          created = await materialsService.createMaterial(courseId, formData);
        } else {
          // Иначе отправляем JSON
          created = await materialsService.createMaterial(courseId, {
            content: trimmedContent,
            attachments: attachments.length > 0 ? attachments : undefined,
          });
        }
        isServerOffline.value = false;
      } catch (serverErr) {
        console.warn('Server error on create material, persisting locally:', serverErr);
        isServerOffline.value = true;

        // Создаем локальную публикацию со всеми ссылками и файлами
        const savedAttachments = [
          ...attachments.map((a, i) => ({
            id: Date.now() + i,
            material_id: Date.now(),
            file_name: a.file_name,
            file_url: a.file_url,
            file_type: a.file_type || 'link',
            created_at: new Date().toISOString(),
          })),
          ...(files || []).map((f, i) => ({
            id: Date.now() + 100 + i,
            material_id: Date.now(),
            file_name: f.name,
            file_url: URL.createObjectURL(f),
            file_type: f.type || 'application/octet-stream',
            created_at: new Date().toISOString(),
          })),
        ];

        created = {
          id: Date.now(),
          course_id: courseId,
          author_id: authStore.user?.id || 1,
          author_name: authStore.userName || 'Преподаватель',
          author_email: authStore.userEmail || '',
          content: trimmedContent,
          created_at: new Date().toISOString(),
          attachments: savedAttachments,
        };
      }

      // Добавляем в начало ленты
      materials.value.unshift(created);
      _saveToStorage(courseId, materials.value);

      return created;
    } catch (err: any) {
      error.value = err.message || 'Ошибка публикации материала';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Удаление материала из курса
   * DELETE /api/courses/:courseId/materials/:id
   */
  async function deleteMaterial(courseId: number, materialId: number): Promise<void> {
    try {
      await materialsService.deleteMaterial(courseId, materialId).catch((e) => {
        console.warn('Server error deleting material, removing locally:', e.message);
      });
    } finally {
      materials.value = materials.value.filter((m) => m.id !== materialId);
      _saveToStorage(courseId, materials.value);
    }
  }

  function resetMaterials() {
    materials.value = [];
    currentCourseId.value = null;
    error.value = null;
  }

  return {
    // State
    materials,
    loading,
    error,
    currentCourseId,
    isServerOffline,
    // Getters
    materialsCount,
    hasMaterials,
    // Actions
    fetchMaterials,
    createMaterial,
    deleteMaterial,
    resetMaterials,
  };
});
