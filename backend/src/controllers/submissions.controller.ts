import { Request, Response } from 'express';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import {
  IAssignmentSubmissionsResponse,
  IGradeSubmissionDto,
  ISubmissionDetails,
  ISubmissionFile,
  ISubmissionWithFiles,
} from '../types';

/**
 * Контроллер проверки работ учащихся и выставления оценок (Блок 5, Задача 5.3)
 */
export class SubmissionsController {
  /**
   * Задача 5.3: Получение списка всех решений задания для преподавателя
   * GET /api/assignments/:assignmentId/submissions
   * Доступно создателю-преподавателю курса.
   */
  public static async getAssignmentSubmissions(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const assignmentId = parseInt(req.params.assignmentId || req.params.id, 10);

    if (isNaN(assignmentId) || assignmentId <= 0) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    // 1. Проверяем существование задания и права преподавателя
    const [assignments] = await pool.query<any[]>(
      `SELECT a.id, a.course_id, a.title, a.max_score, a.deadline, c.teacher_id, c.title AS course_title
       FROM assignments a
       JOIN courses c ON a.course_id = c.id
       WHERE a.id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const assignment = assignments[0];
    if (assignment.teacher_id !== teacher.id) {
      throw new AppError('Просматривать решения учащихся может только преподаватель этого курса', 403);
    }

    // 2. Получаем список всех сданных работ по заданию (с поддержкой фильтрации по status)
    const statusFilter = req.query.status as string | undefined;
    let sql = `
      SELECT s.id, s.assignment_id, s.student_id, s.text_answer, s.submitted_at, s.score, s.teacher_comment, s.status,
             u.name AS student_name, u.email AS student_email
      FROM submissions s
      JOIN users u ON s.student_id = u.id
      WHERE s.assignment_id = ?
    `;
    const params: any[] = [assignmentId];

    if (statusFilter && (statusFilter === 'submitted' || statusFilter === 'graded')) {
      sql += ' AND s.status = ?';
      params.push(statusFilter);
    }

    sql += ' ORDER BY s.submitted_at ASC, s.id ASC';

    const [submissions] = await pool.query<any[]>(sql, params);

    // 3. Загружаем прикрепленные файлы ко всем найденным решениям
    const filesBySubmissionId = new Map<number, ISubmissionFile[]>();

    if (submissions && submissions.length > 0) {
      const submissionIds = submissions.map(s => s.id);
      // Безопасная выборка файлов по списку ID
      const placeholders = submissionIds.map(() => '?').join(', ');
      const [files] = await pool.query<ISubmissionFile[]>(
        `SELECT id, submission_id, file_name, file_url, created_at
         FROM submission_files
         WHERE submission_id IN (${placeholders})
         ORDER BY id ASC`,
        submissionIds
      );

      for (const file of files) {
        if (!filesBySubmissionId.has(file.submission_id)) {
          filesBySubmissionId.set(file.submission_id, []);
        }
        filesBySubmissionId.get(file.submission_id)!.push(file);
      }
    }

    // 4. Формируем список с вычислением флага опоздания is_late
    const formattedSubmissions: ISubmissionWithFiles[] = submissions.map(sub => {
      const submittedAt = new Date(sub.submitted_at);
      const isLate = assignment.deadline ? submittedAt.getTime() > new Date(assignment.deadline).getTime() : false;

      return {
        ...sub,
        submitted_at: submittedAt,
        max_score: assignment.max_score,
        is_late: isLate,
        files: filesBySubmissionId.get(sub.id) || [],
      };
    });

    // 5. Подсчет статистики
    const totalCount = formattedSubmissions.length;
    const gradedCount = formattedSubmissions.filter(s => s.status === 'graded').length;
    const pendingCount = formattedSubmissions.filter(s => s.status === 'submitted').length;

    const responseData: IAssignmentSubmissionsResponse = {
      assignment_id: assignment.id,
      assignment_title: assignment.title,
      max_score: assignment.max_score,
      deadline: assignment.deadline ? new Date(assignment.deadline) : null,
      total_submissions: totalCount,
      graded_submissions: gradedCount,
      pending_submissions: pendingCount,
      submissions: formattedSubmissions,
    };

    res.status(200).json({
      success: true,
      data: responseData,
    });
  }

  /**
   * Задача 5.3: Выставление / обновление оценки и комментария преподавателем
   * PATCH /api/submissions/:submissionId/grade (или PUT)
   * Доступно создателю-преподавателю курса.
   */
  public static async gradeSubmission(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const submissionId = parseInt(req.params.submissionId || req.params.id, 10);

    if (isNaN(submissionId) || submissionId <= 0) {
      throw new AppError('Некорректный идентификатор работы', 400);
    }

    // 1. Проверяем существование работы, связанного задания и права преподавателя
    const [rows] = await pool.query<any[]>(
      `SELECT s.id, s.assignment_id, s.student_id, s.text_answer, s.submitted_at, s.score, s.teacher_comment, s.status,
              a.title AS assignment_title, a.max_score, a.deadline, a.course_id, c.teacher_id,
              u.name AS student_name, u.email AS student_email
       FROM submissions s
       JOIN assignments a ON s.assignment_id = a.id
       JOIN courses c ON a.course_id = c.id
       JOIN users u ON s.student_id = u.id
       WHERE s.id = ? LIMIT 1`,
      [submissionId]
    );

    if (!rows || rows.length === 0) {
      throw new AppError('Решение задания не найдено', 404);
    }

    const current = rows[0];

    if (current.teacher_id !== teacher.id) {
      throw new AppError('Оценивать решения учащихся может только преподаватель этого курса', 403);
    }

    // 2. Валидация входных данных
    const { score, teacher_comment } = req.body as IGradeSubmissionDto;

    if (score === undefined || score === null) {
      throw new AppError('Необходимо указать оценку (балл) за работу', 400);
    }

    const parsedScore = parseInt(String(score), 10);
    if (isNaN(parsedScore) || parsedScore < 0) {
      throw new AppError('Оценка должна быть положительным числом или нулем', 400);
    }

    if (parsedScore > current.max_score) {
      throw new AppError(
        `Выставленная оценка (${parsedScore}) не может превышать максимальный балл за задание (${current.max_score})`,
        400
      );
    }

    const trimmedComment =
      typeof teacher_comment === 'string' && teacher_comment.trim() ? teacher_comment.trim() : null;

    // 3. Сохранение оценки и комментария в БД со статусом 'graded'
    await pool.query(
      'UPDATE submissions SET score = ?, teacher_comment = ?, status = ? WHERE id = ?',
      [parsedScore, trimmedComment, 'graded', submissionId]
    );

    // 4. Загрузка прикрепленных к работе файлов
    const [files] = await pool.query<ISubmissionFile[]>(
      'SELECT id, submission_id, file_name, file_url, created_at FROM submission_files WHERE submission_id = ? ORDER BY id ASC',
      [submissionId]
    );

    const submittedAt = new Date(current.submitted_at);
    const isLate = current.deadline ? submittedAt.getTime() > new Date(current.deadline).getTime() : false;

    const responsePayload: ISubmissionDetails = {
      id: current.id,
      assignment_id: current.assignment_id,
      assignment_title: current.assignment_title,
      course_id: current.course_id,
      student_id: current.student_id,
      student_name: current.student_name,
      student_email: current.student_email,
      text_answer: current.text_answer,
      submitted_at: submittedAt,
      score: parsedScore,
      max_score: current.max_score,
      teacher_comment: trimmedComment,
      status: 'graded',
      is_late: isLate,
      files: files,
    };

    res.status(200).json({
      success: true,
      message: 'Работа успешно проверена и оценена',
      data: responsePayload,
    });
  }

  /**
   * Задача 5.3: Просмотр конкретного решения по его ID
   * GET /api/submissions/:submissionId
   * Доступно создателю-преподавателю курса или самому студенту, сдавшему работу.
   */
  public static async getSubmissionById(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const submissionId = parseInt(req.params.submissionId || req.params.id, 10);

    if (isNaN(submissionId) || submissionId <= 0) {
      throw new AppError('Некорректный идентификатор работы', 400);
    }

    const [rows] = await pool.query<any[]>(
      `SELECT s.id, s.assignment_id, s.student_id, s.text_answer, s.submitted_at, s.score, s.teacher_comment, s.status,
              a.title AS assignment_title, a.max_score, a.deadline, a.course_id, c.teacher_id,
              u.name AS student_name, u.email AS student_email
       FROM submissions s
       JOIN assignments a ON s.assignment_id = a.id
       JOIN courses c ON a.course_id = c.id
       JOIN users u ON s.student_id = u.id
       WHERE s.id = ? LIMIT 1`,
      [submissionId]
    );

    if (!rows || rows.length === 0) {
      throw new AppError('Решение задания не найдено', 404);
    }

    const current = rows[0];

    // Проверка доступа: преподаватель курса или сам автор-студент
    const isTeacherOfCourse = current.teacher_id === user.id;
    const isOwnerStudent = current.student_id === user.id;

    if (!isTeacherOfCourse && !isOwnerStudent) {
      throw new AppError('У вас нет прав для просмотра этого решения', 403);
    }

    const [files] = await pool.query<ISubmissionFile[]>(
      'SELECT id, submission_id, file_name, file_url, created_at FROM submission_files WHERE submission_id = ? ORDER BY id ASC',
      [submissionId]
    );

    const submittedAt = new Date(current.submitted_at);
    const isLate = current.deadline ? submittedAt.getTime() > new Date(current.deadline).getTime() : false;

    const responsePayload: ISubmissionDetails = {
      id: current.id,
      assignment_id: current.assignment_id,
      assignment_title: current.assignment_title,
      course_id: current.course_id,
      student_id: current.student_id,
      student_name: current.student_name,
      student_email: current.student_email,
      text_answer: current.text_answer,
      submitted_at: submittedAt,
      score: current.score,
      max_score: current.max_score,
      teacher_comment: current.teacher_comment,
      status: current.status,
      is_late: isLate,
      files: files,
    };

    res.status(200).json({
      success: true,
      data: responsePayload,
    });
  }
}
