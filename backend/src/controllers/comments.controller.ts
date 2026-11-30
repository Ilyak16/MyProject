import { Request, Response } from 'express';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import { formatUploadedFile } from '../middlewares/upload.middleware';
import { ICommentWithAuthor, ICreateCommentDto } from '../types';

/**
 * Контроллер комментариев под заданиями (Блок 6, Задача 6.1)
 */
export class CommentsController {
  /**
   * Задача 6.1: Получение списка комментариев к заданию
   * GET /api/assignments/:id/comments или GET /api/assignments/:assignmentId/comments
   * Доступно преподавателю курса и зачисленным учащимся.
   */
  public static async getAssignmentComments(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const assignmentId = parseInt(req.params.id || req.params.assignmentId, 10);

    if (isNaN(assignmentId) || assignmentId <= 0) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    // 1. Проверяем существование задания и курса
    const [assignments] = await pool.query<any[]>(
      `SELECT a.id, a.course_id, c.teacher_id
       FROM assignments a
       JOIN courses c ON a.course_id = c.id
       WHERE a.id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const assignment = assignments[0];

    // 2. Проверяем права доступа к комментариям курса
    const isTeacher = assignment.teacher_id === user.id;

    if (!isTeacher) {
      const [memberships] = await pool.query<any[]>(
        'SELECT id, status FROM course_members WHERE course_id = ? AND student_id = ? AND status = ? LIMIT 1',
        [assignment.course_id, user.id, 'joined']
      );

      if (!memberships || memberships.length === 0) {
        throw new AppError('Вы не являетесь участником этого курса', 403);
      }
    }

    // 3. Получаем список комментариев в хронологическом порядке
    const [comments] = await pool.query<any[]>(
      `SELECT c.id, c.assignment_id, c.user_id, c.text, c.attachment_url, c.created_at,
              u.name AS user_name, u.email AS user_email, u.current_role AS user_role
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.assignment_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [assignmentId]
    );

    const formattedComments: ICommentWithAuthor[] = comments.map(comment => ({
      ...comment,
      created_at: new Date(comment.created_at),
    }));

    res.status(200).json({
      success: true,
      data: formattedComments,
    });
  }

  /**
   * Задача 6.1: Добавление комментария к заданию
   * POST /api/assignments/:id/comments или POST /api/assignments/:assignmentId/comments
   * Доступно преподавателю курса и зачисленным учащимся.
   * Принимает текст комментария и опциональный прикрепленный файл (через multipart/form-data или JSON).
   */
  public static async createComment(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const assignmentId = parseInt(req.params.id || req.params.assignmentId, 10);

    if (isNaN(assignmentId) || assignmentId <= 0) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    // 1. Проверяем существование задания и курса
    const [assignments] = await pool.query<any[]>(
      `SELECT a.id, a.course_id, c.teacher_id
       FROM assignments a
       JOIN courses c ON a.course_id = c.id
       WHERE a.id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const assignment = assignments[0];

    // 2. Проверяем права доступа: преподаватель курса или зачисленный студент
    const isTeacher = assignment.teacher_id === user.id;

    if (!isTeacher) {
      const [memberships] = await pool.query<any[]>(
        'SELECT id, status FROM course_members WHERE course_id = ? AND student_id = ? AND status = ? LIMIT 1',
        [assignment.course_id, user.id, 'joined']
      );

      if (!memberships || memberships.length === 0) {
        throw new AppError('Вы не являетесь участником этого курса', 403);
      }
    }

    // 3. Валидация текста комментария
    const { text, attachment_url } = req.body as ICreateCommentDto;

    if (!text || typeof text !== 'string' || !text.trim()) {
      throw new AppError('Текст комментария обязателен для заполнения', 400);
    }

    const trimmedText = text.trim();

    // 4. Определение прикрепленного файла
    let finalAttachmentUrl: string | null = null;

    if (req.file) {
      const formatted = formatUploadedFile(req.file);
      finalAttachmentUrl = formatted.url;
    } else if (attachment_url && typeof attachment_url === 'string' && attachment_url.trim()) {
      finalAttachmentUrl = attachment_url.trim();
    }

    // 5. Сохранение комментария в БД
    const [insertResult] = await pool.query<any>(
      'INSERT INTO comments (assignment_id, user_id, text, attachment_url) VALUES (?, ?, ?, ?)',
      [assignmentId, user.id, trimmedText, finalAttachmentUrl]
    );

    const commentId = insertResult.insertId;

    // 6. Получение созданного комментария с данными автора
    const [savedRows] = await pool.query<any[]>(
      `SELECT c.id, c.assignment_id, c.user_id, c.text, c.attachment_url, c.created_at,
              u.name AS user_name, u.email AS user_email, u.current_role AS user_role
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ? LIMIT 1`,
      [commentId]
    );

    const createdComment = savedRows[0];
    const responsePayload: ICommentWithAuthor = {
      ...createdComment,
      created_at: new Date(createdComment.created_at),
    };

    res.status(201).json({
      success: true,
      message: 'Комментарий успешно добавлен',
      data: responsePayload,
    });
  }

  /**
   * Удаление комментария
   * DELETE /api/comments/:id или DELETE /api/assignments/:assignmentId/comments/:id
   * Доступно автору комментария или создателю-преподавателю курса.
   */
  public static async deleteComment(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const commentId = parseInt(req.params.commentId || req.params.id, 10);

    if (isNaN(commentId) || commentId <= 0) {
      throw new AppError('Некорректный идентификатор комментария', 400);
    }

    // 1. Проверяем существование комментария
    const [rows] = await pool.query<any[]>(
      `SELECT c.id, c.assignment_id, c.user_id, a.course_id, crs.teacher_id
       FROM comments c
       JOIN assignments a ON c.assignment_id = a.id
       JOIN courses crs ON a.course_id = crs.id
       WHERE c.id = ? LIMIT 1`,
      [commentId]
    );

    if (!rows || rows.length === 0) {
      throw new AppError('Комментарий не найден', 404);
    }

    const comment = rows[0];

    // 2. Проверяем право на удаление (автор комментария или преподаватель курса)
    const isAuthor = comment.user_id === user.id;
    const isTeacher = comment.teacher_id === user.id;

    if (!isAuthor && !isTeacher) {
      throw new AppError('У вас нет прав для удаления этого комментария', 403);
    }

    // 3. Удаляем комментарий
    await pool.query('DELETE FROM comments WHERE id = ?', [commentId]);

    res.status(200).json({
      success: true,
      message: 'Комментарий успешно удален',
    });
  }
}
