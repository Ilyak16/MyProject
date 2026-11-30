/* ================================================================
   Сервис материалов и ленты курса — обертки над API /api/courses/:id/materials
   Задача 9.1: Публикация объявлений, загрузка файлов, получение ленты
   ================================================================ */

import api from './index';
import type { ApiResponse, ICreateMaterialDto, IMaterialWithDetails } from '@/types';

export const materialsService = {
  /**
   * Получение ленты материалов курса в обратном хронологическом порядке
   * GET /api/courses/:courseId/materials
   */
  async getCourseMaterials(courseId: number): Promise<IMaterialWithDetails[]> {
    const { data } = await api.get<ApiResponse<IMaterialWithDetails[]>>(
      `/courses/${courseId}/materials`
    );
    return data.data || [];
  },

  /**
   * Публикация нового учебного материала или объявления (Преподаватель)
   * POST /api/courses/:courseId/materials
   * Поддерживает как FormData (файлы), так и JSON
   */
  async createMaterial(
    courseId: number,
    payload: FormData | ICreateMaterialDto
  ): Promise<IMaterialWithDetails> {
    const headers = payload instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined;
    const { data } = await api.post<ApiResponse<IMaterialWithDetails>>(
      `/courses/${courseId}/materials`,
      payload,
      { headers }
    );
    return data.data!;
  },

  /**
   * Удаление материала (Преподаватель)
   * DELETE /api/courses/:courseId/materials/:id
   */
  async deleteMaterial(courseId: number, materialId: number): Promise<void> {
    await api.delete<ApiResponse<null>>(`/courses/${courseId}/materials/${materialId}`);
  },

  /**
   * Загрузка файлов на сервер
   * POST /api/files/upload-multiple
   */
  async uploadFiles(files: File[]): Promise<Array<{ originalName: string; url: string; mimeType: string }>> {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));

    const { data } = await api.post<ApiResponse<Array<{ originalName: string; url: string; mimeType: string }>>>(
      '/files/upload-multiple',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data.data || [];
  },
};
