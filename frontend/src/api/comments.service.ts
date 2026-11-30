/* ================================================================
   Сервис комментариев к заданиям — обертки над API /api/assignments/:id/comments
   Задача 10.4: Компонент комментариев под заданием
   ================================================================ */

import api from './index';
import type { ApiResponse, ICommentWithAuthor, ICreateCommentDto } from '@/types';

export const commentsService = {
  /**
   * Получение списка комментариев к заданию в хронологическом порядке
   * GET /api/assignments/:assignmentId/comments
   */
  async getAssignmentComments(assignmentId: number): Promise<ICommentWithAuthor[]> {
    const { data } = await api.get<ApiResponse<ICommentWithAuthor[]>>(
      `/assignments/${assignmentId}/comments`
    );
    return data.data || [];
  },

  /**
   * Добавление нового комментария к заданию
   * POST /api/assignments/:assignmentId/comments
   * Поддерживает JSON или FormData (с прикрепленным файлом)
   */
  async createComment(
    assignmentId: number,
    payload: FormData | ICreateCommentDto
  ): Promise<ICommentWithAuthor> {
    const isFormData = payload instanceof FormData;
    const { data } = await api.post<ApiResponse<ICommentWithAuthor>>(
      `/assignments/${assignmentId}/comments`,
      payload,
      isFormData
        ? {
            headers: {
              'Content-Type': 'multipart/form-data',
            },
          }
        : undefined
    );
    return data.data!;
  },

  /**
   * Удаление комментария
   * DELETE /api/comments/:id или DELETE /api/assignments/:assignmentId/comments/:id
   */
  async deleteComment(commentId: number, assignmentId?: number): Promise<void> {
    try {
      await api.delete<ApiResponse<null>>(`/comments/${commentId}`);
    } catch {
      if (assignmentId) {
        await api.delete<ApiResponse<null>>(
          `/assignments/${assignmentId}/comments/${commentId}`
        );
      } else {
        throw new Error('Не удалось удалить комментарий');
      }
    }
  },
};
