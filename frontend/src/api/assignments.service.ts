/* ================================================================
   Сервис заданий курса — обертки над API-эндпоинтами /api/courses/:id/assignments
   Задача 10.1: Список заданий и создание учебного задания преподавателем
   ================================================================ */

import api from './index';
import type {
  ApiResponse,
  IAssignmentWithDetails,
  ICreateAssignmentDto,
  ISubmissionDetails,
  ICreateSubmissionDto,
  IAssignmentSubmissionsResponse,
  IGradeSubmissionDto,
} from '@/types';

export const assignmentsService = {
  /**
   * Получение списка заданий курса
   * GET /api/courses/:courseId/assignments
   */
  async getCourseAssignments(courseId: number): Promise<IAssignmentWithDetails[]> {
    const { data } = await api.get<ApiResponse<IAssignmentWithDetails[]>>(`/courses/${courseId}/assignments`);
    return data.data || [];
  },

  /**
   * Получение одного задания по ID
   * GET /api/assignments/:id
   */
  async getAssignmentById(assignmentId: number): Promise<IAssignmentWithDetails> {
    const { data } = await api.get<ApiResponse<IAssignmentWithDetails>>(`/assignments/${assignmentId}`);
    return data.data!;
  },

  /**
   * Создание нового задания преподавателем
   * POST /api/courses/:courseId/assignments
   * Принимает JSON или FormData (с файлами)
   */
  async createAssignment(
    courseId: number,
    assignmentData: FormData | ICreateAssignmentDto
  ): Promise<IAssignmentWithDetails> {
    const isFormData = assignmentData instanceof FormData;
    const { data } = await api.post<ApiResponse<IAssignmentWithDetails>>(
      `/courses/${courseId}/assignments`,
      assignmentData,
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
   * Удаление задания преподавателем
   * DELETE /api/assignments/:id
   */
  async deleteAssignment(assignmentId: number): Promise<void> {
    await api.delete<ApiResponse<null>>(`/assignments/${assignmentId}`);
  },

  /**
   * Задача 10.2: Сдача решения задания учащимся (текст и/или файлы)
   * POST /api/assignments/:assignmentId/submit
   */
  async submitAssignment(
    assignmentId: number,
    submissionData: FormData | ICreateSubmissionDto
  ): Promise<ISubmissionDetails> {
    const isFormData = submissionData instanceof FormData;
    const { data } = await api.post<ApiResponse<ISubmissionDetails>>(
      `/assignments/${assignmentId}/submit`,
      submissionData,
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
   * Задача 10.2: Получение собственной отправленной работы
   * GET /api/assignments/:assignmentId/my-submission
   */
  async getMySubmission(assignmentId: number): Promise<ISubmissionDetails | null> {
    const { data } = await api.get<ApiResponse<ISubmissionDetails | null>>(
      `/assignments/${assignmentId}/my-submission`
    );
    return data.data || null;
  },

  /**
   * Задача 10.3: Получение всех сданных работ учащихся преподавателем
   * GET /api/assignments/:assignmentId/submissions
   */
  async getAssignmentSubmissions(
    assignmentId: number,
    status?: 'submitted' | 'graded'
  ): Promise<IAssignmentSubmissionsResponse> {
    const query = status ? `?status=${status}` : '';
    const { data } = await api.get<ApiResponse<IAssignmentSubmissionsResponse>>(
      `/assignments/${assignmentId}/submissions${query}`
    );
    return data.data!;
  },

  /**
   * Задача 10.3: Выставление оценки и комментария преподавателем
   * PATCH /api/submissions/:submissionId/grade
   */
  async gradeSubmission(
    submissionId: number,
    gradeData: IGradeSubmissionDto,
    assignmentId?: number
  ): Promise<ISubmissionDetails> {
    try {
      const { data } = await api.patch<ApiResponse<ISubmissionDetails>>(
        `/submissions/${submissionId}/grade`,
        gradeData
      );
      return data.data!;
    } catch {
      // Запасной маршрут через /assignments/:assignmentId/submissions/:submissionId/grade
      if (assignmentId) {
        const { data } = await api.patch<ApiResponse<ISubmissionDetails>>(
          `/assignments/${assignmentId}/submissions/${submissionId}/grade`,
          gradeData
        );
        return data.data!;
      }
      throw new Error('Не удалось сохранить оценку');
    }
  },
};


