/* ================================================================
   Сервис курсов — обертки над API-эндпоинтами /api/courses/*
   Задача 8.1: Получение списка курсов и создание нового курса
   ================================================================ */

import api from './index';
import type { ApiResponse, ICourseWithDetails, ICreateCourseDto, ICourseMemberWithDetails, IInviteResult } from '@/types';

export const coursesService = {
  /**
   * Получение списка курсов текущего пользователя
   * GET /api/courses
   * - Преподаватель: созданные им курсы
   * - Учащийся: курсы, в которые он вступил
   */
  async getCourses(): Promise<ICourseWithDetails[]> {
    const { data } = await api.get<ApiResponse<ICourseWithDetails[]>>('/courses');
    return data.data || [];
  },

  /**
   * Получение подробной информации о курсе по ID
   * GET /api/courses/:id
   */
  async getCourseById(id: number): Promise<ICourseWithDetails> {
    const { data } = await api.get<ApiResponse<ICourseWithDetails>>(`/courses/${id}`);
    return data.data!;
  },

  /**
   * Создание нового курса преподавателем
   * POST /api/courses
   * @param courseData { title, subject, description }
   */
  async createCourse(courseData: ICreateCourseDto): Promise<ICourseWithDetails> {
    const { data } = await api.post<ApiResponse<ICourseWithDetails>>('/courses', {
      title: courseData.title.trim(),
      subject: courseData.subject.trim(),
      description: courseData.description?.trim() || undefined,
    });
    return data.data!;
  },

  /**
   * Обновление данных курса (преподаватель)
   * PATCH /api/courses/:id
   */
  async updateCourse(id: number, courseData: Partial<ICreateCourseDto>): Promise<ICourseWithDetails> {
    const { data } = await api.patch<ApiResponse<ICourseWithDetails>>(`/courses/${id}`, courseData);
    return data.data!;
  },

  /**
   * Удаление курса (преподаватель)
   * DELETE /api/courses/:id
   */
  async deleteCourse(id: number): Promise<void> {
    await api.delete<ApiResponse<null>>(`/courses/${id}`);
  },

  /**
   * Вступление учащегося в курс по коду
   * POST /api/courses/join-by-code
   */
  async joinByCode(joinCode: string): Promise<ICourseWithDetails> {
    const { data } = await api.post<ApiResponse<ICourseWithDetails>>('/courses/join-by-code', {
      joinCode: joinCode.trim(),
    });
    return data.data!;
  },

  /**
   * Задача 9.2: Получение списка участников курса
   * GET /api/courses/:id/members
   */
  async getCourseMembers(courseId: number): Promise<ICourseMemberWithDetails[]> {
    const { data } = await api.get<ApiResponse<ICourseMemberWithDetails[]>>(`/courses/${courseId}/members`);
    return data.data || [];
  },

  /**
   * Задача 9.2: Приглашение учащегося в курс по Email
   * POST /api/courses/:id/invite
   */
  async inviteStudent(courseId: number, email: string): Promise<IInviteResult> {
    const { data } = await api.post<ApiResponse<IInviteResult>>(`/courses/${courseId}/invite`, {
      email: email.trim().toLowerCase(),
    });
    return data.data!;
  },

  /**
   * Задача 9.2: Исключение учащегося / отзыв приглашения
   * DELETE /api/courses/:id/members/:studentId
   */
  async removeMember(courseId: number, studentId: number): Promise<void> {
    await api.delete<ApiResponse<null>>(`/courses/${courseId}/members/${studentId}`);
  },
};

