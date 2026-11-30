import { Request, Response } from 'express';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import { ApiResponse, ICourseWithDetails, IInvitationWithDetails } from '../types';

/**
 * Контроллер приглашений в курсы (Задача 3.3: Введение учащегося в курс по приглашению)
 */
export class InvitationsController {
  /**
   * Получение списка активных приглашений в курсы для текущего учащегося
   * GET /api/invitations
   */
  public static async getInvitations(req: Request, res: Response): Promise<void> {
    const student = req.user!;

    const [invitations] = await pool.query<IInvitationWithDetails[]>(
      `SELECT 
        cm.id AS invitation_id,
        cm.course_id,
        cm.status,
        cm.joined_at AS invited_at,
        c.title AS course_title,
        c.subject AS course_subject,
        c.description AS course_description,
        c.join_code,
        u.name AS teacher_name,
        u.email AS teacher_email
      FROM course_members cm
      JOIN courses c ON cm.course_id = c.id
      JOIN users u ON c.teacher_id = u.id
      WHERE cm.student_id = ? AND cm.status = 'invited'
      ORDER BY cm.joined_at DESC`,
      [student.id]
    );

    res.status(200).json({
      success: true,
      data: invitations,
    });
  }

  /**
   * Подтверждение вступления в курс по приглашению
   * POST /api/invitations/:id/accept
   */
  public static async acceptInvitation(req: Request, res: Response): Promise<void> {
    const student = req.user!;
    const invitationId = parseInt(req.params.id, 10);

    if (isNaN(invitationId)) {
      throw new AppError('Некорректный идентификатор приглашения', 400);
    }

    // 1. Поиск записи в course_members
    const [memberships] = await pool.query<any[]>(
      'SELECT id, course_id, student_id, status FROM course_members WHERE id = ? LIMIT 1',
      [invitationId]
    );

    if (!memberships || memberships.length === 0) {
      throw new AppError('Приглашение не найдено', 404);
    }

    const membership = memberships[0];

    if (membership.student_id !== student.id) {
      throw new AppError('У вас нет прав для принятия этого приглашения', 403);
    }

    if (membership.status === 'joined') {
      throw new AppError('Вы уже приняли это приглашение ранее', 400);
    }

    // 2. Обновление статуса на 'joined' и фиксация времени присоединения
    await pool.query(
      'UPDATE course_members SET status = "joined", joined_at = CURRENT_TIMESTAMP WHERE id = ?',
      [invitationId]
    );

    // 3. Получение актуальных данных курса
    const [courses] = await pool.query<ICourseWithDetails[]>(
      `SELECT 
        c.id, c.title, c.subject, c.description, c.join_code, c.teacher_id, c.created_at,
        u.name AS teacher_name,
        u.email AS teacher_email,
        (SELECT COUNT(*) FROM course_members cm WHERE cm.course_id = c.id AND cm.status = 'joined') AS students_count
      FROM courses c
      JOIN users u ON c.teacher_id = u.id
      WHERE c.id = ?
      LIMIT 1`,
      [membership.course_id]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс, к которому относилось приглашение, больше не существует', 404);
    }

    const course = courses[0];

    const response: ApiResponse<ICourseWithDetails> = {
      success: true,
      message: 'Вы успешно присоединились к курсу',
      data: {
        ...course,
        member_status: 'joined',
      },
    };

    res.status(200).json(response);
  }

  /**
   * Отклонение приглашения в курс
   * POST /api/invitations/:id/decline или DELETE /api/invitations/:id
   */
  public static async declineInvitation(req: Request, res: Response): Promise<void> {
    const student = req.user!;
    const invitationId = parseInt(req.params.id, 10);

    if (isNaN(invitationId)) {
      throw new AppError('Некорректный идентификатор приглашения', 400);
    }

    const [memberships] = await pool.query<any[]>(
      'SELECT id, student_id, status FROM course_members WHERE id = ? LIMIT 1',
      [invitationId]
    );

    if (!memberships || memberships.length === 0) {
      throw new AppError('Приглашение не найдено', 404);
    }

    const membership = memberships[0];

    if (membership.student_id !== student.id) {
      throw new AppError('У вас нет прав для отклонения этого приглашения', 403);
    }

    if (membership.status !== 'invited') {
      throw new AppError('Нельзя отклонить уже принятое приглашение', 400);
    }

    await pool.query('DELETE FROM course_members WHERE id = ?', [invitationId]);

    res.status(200).json({
      success: true,
      message: 'Приглашение в курс успешно отклонено',
    });
  }
}
