import { Request, Response } from 'express';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import { formatUploadedFile } from '../middlewares/upload.middleware';
import {
  ApiResponse,
  IAssignmentAttachment,
  IAssignmentWithDetails,
  ICourse,
  ICreateAssignmentAttachmentDto,
  ICreateAssignmentDto,
  IUpdateAssignmentDto,
  ISubmission,
  ISubmissionFile,
  ICreateSubmissionDto,
  ICreateSubmissionFileDto,
  ISubmissionWithFiles,
} from '../types';

/**
 * Контроллер учебных заданий (Блок 5, Задача 5.1: Создание и получение учебных заданий)
 */
export class AssignmentsController {
  /**
   * Задача 5.1: Создание учебного задания преподавателем
   * POST /api/courses/:courseId/assignments
   * Доступно роли «Преподаватель» (создателю курса).
   */
  public static async createAssignment(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.courseId || req.body.course_id, 10);

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    // 1. Проверяем существование курса и права преподавателя
    const [courses] = await pool.query<ICourse[]>(
      'SELECT id, title, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    const course = courses[0];
    if (course.teacher_id !== teacher.id) {
      throw new AppError('Создавать задания в курсе может только преподаватель этого курса', 403);
    }

    // 2. Валидация полей задания
    const { title, description, max_score, deadline } = req.body as ICreateAssignmentDto;

    if (!title || typeof title !== 'string' || !title.trim()) {
      throw new AppError('Название задания обязательно для заполнения', 400);
    }

    const trimmedTitle = title.trim();
    const trimmedDescription = typeof description === 'string' && description.trim() ? description.trim() : null;

    let maxScore = 100;
    if (max_score !== undefined && max_score !== null) {
      const parsedScore = parseInt(String(max_score), 10);
      if (isNaN(parsedScore) || parsedScore <= 0) {
        throw new AppError('Максимальный балл за задание должен быть положительным числом', 400);
      }
      maxScore = parsedScore;
    }

    let parsedDeadline: Date | null = null;
    if (deadline) {
      parsedDeadline = new Date(deadline);
      if (isNaN(parsedDeadline.getTime())) {
        throw new AppError('Указан некорректный формат дедлайна', 400);
      }
    }

    // 3. Сбор прикрепленных файлов (Multer + JSON attachments)
    const attachmentsToSave: ICreateAssignmentAttachmentDto[] = [];

    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files as Express.Multer.File[]) {
        const formatted = formatUploadedFile(file);
        attachmentsToSave.push({
          file_name: formatted.originalName,
          file_url: formatted.url,
        });
      }
    }

    let bodyAttachments = req.body.attachments;
    if (typeof bodyAttachments === 'string') {
      try {
        bodyAttachments = JSON.parse(bodyAttachments);
      } catch {
        // если не JSON-строка, пропускаем
      }
    }

    if (Array.isArray(bodyAttachments)) {
      for (const item of bodyAttachments) {
        if (item && typeof item === 'object' && item.file_name && item.file_url) {
          attachmentsToSave.push({
            file_name: String(item.file_name).trim(),
            file_url: String(item.file_url).trim(),
          });
        }
      }
    }

    // 4. Сохранение задания в таблицу assignments
    const [insertResult] = await pool.query<any>(
      'INSERT INTO assignments (course_id, title, description, max_score, deadline) VALUES (?, ?, ?, ?, ?)',
      [courseId, trimmedTitle, trimmedDescription, maxScore, parsedDeadline]
    );

    const assignmentId = insertResult.insertId;

    // 5. Сохранение вложений в assignment_attachments
    const savedAttachments: IAssignmentAttachment[] = [];

    for (const attach of attachmentsToSave) {
      const [attachResult] = await pool.query<any>(
        'INSERT INTO assignment_attachments (assignment_id, file_name, file_url) VALUES (?, ?, ?)',
        [assignmentId, attach.file_name, attach.file_url]
      );

      savedAttachments.push({
        id: attachResult.insertId,
        assignment_id: assignmentId,
        file_name: attach.file_name,
        file_url: attach.file_url,
        created_at: new Date(),
      } as IAssignmentAttachment);
    }

    const createdAssignment: IAssignmentWithDetails = {
      id: assignmentId,
      course_id: courseId,
      title: trimmedTitle,
      description: trimmedDescription,
      max_score: maxScore,
      deadline: parsedDeadline,
      created_at: new Date(),
      attachments: savedAttachments,
      submissions_count: 0,
      my_submission: null,
    } as IAssignmentWithDetails;

    const response: ApiResponse<IAssignmentWithDetails> = {
      success: true,
      message: 'Учебное задание успешно создано',
      data: createdAssignment,
    };

    res.status(201).json(response);
  }

  /**
   * Задача 5.1: Получение списка заданий курса
   * GET /api/courses/:courseId/assignments
   * Доступно Преподавателю курса и зачисленным Учащимся.
   */
  public static async getCourseAssignments(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const courseId = parseInt(req.params.courseId, 10);

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    // 1. Проверяем курс и права доступа
    const [courses] = await pool.query<ICourse[]>(
      'SELECT id, title, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    const course = courses[0];

    if (user.current_role === 'teacher') {
      if (course.teacher_id !== user.id) {
        throw new AppError('У вас нет прав для просмотра заданий этого курса', 403);
      }
    } else if (user.current_role === 'student') {
      const [membership] = await pool.query<any[]>(
        'SELECT id FROM course_members WHERE course_id = ? AND student_id = ? AND status = "joined" LIMIT 1',
        [courseId, user.id]
      );
      if (!membership || membership.length === 0) {
        throw new AppError('Вы не являетесь участником данного курса', 403);
      }
    } else {
      throw new AppError('Доступ к заданиям курса запрещен для гостя', 403);
    }

    // 2. Получаем все задания курса
    const [assignments] = await pool.query<IAssignmentWithDetails[]>(
      `SELECT 
        a.id, a.course_id, a.title, a.description, a.max_score, a.deadline, a.created_at,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submissions_count
      FROM assignments a
      WHERE a.course_id = ?
      ORDER BY a.created_at DESC, a.id DESC`,
      [courseId]
    );

    if (!assignments || assignments.length === 0) {
      res.status(200).json({
        success: true,
        data: [],
      });
      return;
    }

    // 3. Получаем все вложения для заданий этого курса
    const [attachments] = await pool.query<IAssignmentAttachment[]>(
      `SELECT 
        aa.id, aa.assignment_id, aa.file_name, aa.file_url, aa.created_at
      FROM assignment_attachments aa
      JOIN assignments a ON aa.assignment_id = a.id
      WHERE a.course_id = ?
      ORDER BY aa.id ASC`,
      [courseId]
    );

    const attachmentsMap = new Map<number, IAssignmentAttachment[]>();
    for (const attach of attachments || []) {
      const list = attachmentsMap.get(attach.assignment_id) || [];
      list.push(attach);
      attachmentsMap.set(attach.assignment_id, list);
    }

    // 4. Если запрос делает студент — подгружаем информацию о его сдачах (my_submission)
    const submissionsMap = new Map<number, any>();
    if (user.current_role === 'student') {
      const assignmentIds = assignments.map(a => a.id);
      if (assignmentIds.length > 0) {
        const [submissions] = await pool.query<any[]>(
          `SELECT id, assignment_id, status, score, teacher_comment, submitted_at
          FROM submissions
          WHERE student_id = ? AND assignment_id IN (?)`,
          [user.id, assignmentIds]
        );

        for (const sub of submissions || []) {
          submissionsMap.set(sub.assignment_id, {
            id: sub.id,
            status: sub.status,
            score: sub.score,
            teacher_comment: sub.teacher_comment,
            submitted_at: sub.submitted_at,
          });
        }
      }
    }

    for (const assignment of assignments) {
      assignment.attachments = attachmentsMap.get(assignment.id) || [];
      assignment.my_submission = user.current_role === 'student' ? submissionsMap.get(assignment.id) || null : null;
    }

    res.status(200).json({
      success: true,
      data: assignments,
    });
  }

  /**
   * Получение детальной информации о конкретном задании
   * GET /api/assignments/:id или GET /api/courses/:courseId/assignments/:id
   */
  public static async getAssignmentById(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const assignmentId = parseInt(req.params.id || req.params.assignmentId, 10);

    if (isNaN(assignmentId)) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    // 1. Поиск задания
    const [assignments] = await pool.query<IAssignmentWithDetails[]>(
      `SELECT 
        a.id, a.course_id, a.title, a.description, a.max_score, a.deadline, a.created_at,
        c.title AS course_title,
        c.teacher_id,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submissions_count
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE a.id = ?
      LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const assignment = assignments[0];
    const courseId = assignment.course_id;
    const teacherId = (assignment as any).teacher_id;

    // 2. Проверка доступа
    if (user.current_role === 'teacher') {
      if (teacherId !== user.id) {
        throw new AppError('У вас нет прав для просмотра этого задания', 403);
      }
    } else if (user.current_role === 'student') {
      const [membership] = await pool.query<any[]>(
        'SELECT id FROM course_members WHERE course_id = ? AND student_id = ? AND status = "joined" LIMIT 1',
        [courseId, user.id]
      );
      if (!membership || membership.length === 0) {
        throw new AppError('Вы не являетесь участником курса, к которому относится это задание', 403);
      }
    } else {
      throw new AppError('Доступ к заданию запрещен для гостя', 403);
    }

    // 3. Подгружаем вложения
    const [attachments] = await pool.query<IAssignmentAttachment[]>(
      'SELECT id, assignment_id, file_name, file_url, created_at FROM assignment_attachments WHERE assignment_id = ? ORDER BY id ASC',
      [assignmentId]
    );

    assignment.attachments = attachments || [];

    // 4. Для студента подгружаем его сдачу
    if (user.current_role === 'student') {
      const [submissions] = await pool.query<any[]>(
        'SELECT id, status, score, teacher_comment, submitted_at FROM submissions WHERE assignment_id = ? AND student_id = ? LIMIT 1',
        [assignmentId, user.id]
      );
      assignment.my_submission = submissions && submissions.length > 0 ? submissions[0] : null;
    } else {
      assignment.my_submission = null;
    }

    res.status(200).json({
      success: true,
      data: assignment,
    });
  }

  /**
   * Обновление задания преподавателем
   * PATCH /api/assignments/:id или PATCH /api/courses/:courseId/assignments/:id
   */
  public static async updateAssignment(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const assignmentId = parseInt(req.params.id || req.params.assignmentId, 10);

    if (isNaN(assignmentId)) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    const [assignments] = await pool.query<any[]>(
      `SELECT a.id, a.course_id, a.title, a.description, a.max_score, a.deadline, c.teacher_id
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE a.id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const current = assignments[0];
    if (current.teacher_id !== teacher.id) {
      throw new AppError('Редактировать задание может только создатель курса', 403);
    }

    const { title, description, max_score, deadline } = req.body as IUpdateAssignmentDto;

    const newTitle = typeof title === 'string' && title.trim() ? title.trim() : current.title;
    const newDescription = description !== undefined ? (description ? description.trim() : null) : current.description;

    let newMaxScore = current.max_score;
    if (max_score !== undefined) {
      const parsed = parseInt(String(max_score), 10);
      if (isNaN(parsed) || parsed <= 0) {
        throw new AppError('Максимальный балл должен быть положительным числом', 400);
      }
      newMaxScore = parsed;
    }

    let newDeadline = current.deadline;
    if (deadline !== undefined) {
      if (deadline === null) {
        newDeadline = null;
      } else {
        const d = new Date(deadline);
        if (isNaN(d.getTime())) {
          throw new AppError('Указан некорректный формат дедлайна', 400);
        }
        newDeadline = d;
      }
    }

    await pool.query(
      'UPDATE assignments SET title = ?, description = ?, max_score = ?, deadline = ? WHERE id = ?',
      [newTitle, newDescription, newMaxScore, newDeadline, assignmentId]
    );

    res.status(200).json({
      success: true,
      message: 'Задание успешно обновлено',
      data: {
        id: assignmentId,
        course_id: current.course_id,
        title: newTitle,
        description: newDescription,
        max_score: newMaxScore,
        deadline: newDeadline,
      },
    });
  }

  /**
   * Удаление задания преподавателем
   * DELETE /api/assignments/:id или DELETE /api/courses/:courseId/assignments/:id
   */
  public static async deleteAssignment(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const assignmentId = parseInt(req.params.id || req.params.assignmentId, 10);

    if (isNaN(assignmentId)) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    const [assignments] = await pool.query<any[]>(
      `SELECT a.id, c.teacher_id
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE a.id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    if (assignments[0].teacher_id !== teacher.id) {
      throw new AppError('Удалять задание может только создатель курса', 403);
    }

    await pool.query('DELETE FROM assignments WHERE id = ?', [assignmentId]);

    res.status(200).json({
      success: true,
      message: 'Учебное задание успешно удалено',
    });
  }

  /**
   * Задача 5.2: Отправка решения задания учащимся
   * POST /api/assignments/:assignmentId/submit
   * Доступно роли «Учащийся» (зачисленному участнику курса со статусом 'joined').
   */
  public static async submitAssignment(req: Request, res: Response): Promise<void> {
    const student = req.user!;
    const assignmentId = parseInt(req.params.assignmentId || req.params.id, 10);

    if (isNaN(assignmentId) || assignmentId <= 0) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    // 1. Проверяем существование задания и курса
    const [assignments] = await pool.query<any[]>(
      `SELECT a.id, a.course_id, a.title, a.deadline, a.max_score, c.title AS course_title
       FROM assignments a
       JOIN courses c ON a.course_id = c.id
       WHERE a.id = ? LIMIT 1`,
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const assignment = assignments[0];

    // 2. Проверяем, зачислен ли учащийся в данный курс (status = 'joined')
    const [membership] = await pool.query<any[]>(
      'SELECT id, status FROM course_members WHERE course_id = ? AND student_id = ? LIMIT 1',
      [assignment.course_id, student.id]
    );

    if (!membership || membership.length === 0 || membership[0].status !== 'joined') {
      throw new AppError('Вы не являетесь зачисленным участником этого курса', 403);
    }

    // 3. Проверяем существующую отправку решения
    const [existingSubmissions] = await pool.query<ISubmission[]>(
      'SELECT id, assignment_id, student_id, text_answer, submitted_at, score, teacher_comment, status FROM submissions WHERE assignment_id = ? AND student_id = ? LIMIT 1',
      [assignmentId, student.id]
    );

    const existingSubmission = existingSubmissions && existingSubmissions.length > 0 ? existingSubmissions[0] : null;

    if (existingSubmission && existingSubmission.status === 'graded') {
      throw new AppError('Работа уже проверена преподавателем и не может быть изменена', 400);
    }

    // 4. Сбор текстового ответа и прикрепленных файлов
    const { text_answer, replace_files } = req.body as ICreateSubmissionDto;
    const trimmedText = typeof text_answer === 'string' && text_answer.trim() ? text_answer.trim() : null;

    const filesToSave: ICreateSubmissionFileDto[] = [];

    // Файлы из Multer (multipart/form-data)
    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files as Express.Multer.File[]) {
        const formatted = formatUploadedFile(file);
        filesToSave.push({
          file_name: formatted.originalName,
          file_url: formatted.url,
        });
      }
    }

    // Файлы/ссылки из body (attachments)
    let bodyAttachments = req.body.attachments;
    if (typeof bodyAttachments === 'string') {
      try {
        bodyAttachments = JSON.parse(bodyAttachments);
      } catch {
        // если не JSON, игнорируем ошибку парсинга
      }
    }

    if (Array.isArray(bodyAttachments)) {
      for (const item of bodyAttachments) {
        if (item && typeof item === 'object' && item.file_name && item.file_url) {
          filesToSave.push({
            file_name: String(item.file_name).trim(),
            file_url: String(item.file_url).trim(),
          });
        }
      }
    }

    // Валидация: если нет текста и нет файлов
    if (!trimmedText && filesToSave.length === 0) {
      if (!existingSubmission) {
        throw new AppError('Необходимо предоставить текстовый ответ или прикрепить хотя бы один файл', 400);
      } else {
        // Проверяем, есть ли уже прикрепленные файлы в предыдущей версии
        const [existingFiles] = await pool.query<any[]>(
          'SELECT id FROM submission_files WHERE submission_id = ? LIMIT 1',
          [existingSubmission.id]
        );
        if (!existingSubmission.text_answer && (!existingFiles || existingFiles.length === 0)) {
          throw new AppError('Необходимо предоставить текстовый ответ или прикрепить хотя бы один файл', 400);
        }
      }
    }

    // 5. Фиксация точного времени отправки
    const submittedAt = new Date();

    let submissionId: number;
    const isResubmission = !!existingSubmission;

    if (isResubmission) {
      // Обновление существующего решения
      submissionId = existingSubmission.id;
      const finalText = trimmedText !== null ? trimmedText : existingSubmission.text_answer;

      await pool.query(
        'UPDATE submissions SET text_answer = ?, submitted_at = ?, status = ? WHERE id = ?',
        [finalText, submittedAt, 'submitted', submissionId]
      );

      // Если переданы новые файлы, по умолчанию заменяем старые (если не указано replace_files === false)
      if (filesToSave.length > 0) {
        const shouldReplace = replace_files !== false && String(replace_files) !== 'false';
        if (shouldReplace) {
          await pool.query('DELETE FROM submission_files WHERE submission_id = ?', [submissionId]);
        }
        for (const file of filesToSave) {
          await pool.query(
            'INSERT INTO submission_files (submission_id, file_name, file_url) VALUES (?, ?, ?)',
            [submissionId, file.file_name, file.file_url]
          );
        }
      }
    } else {
      // Создание нового решения
      const [insertResult] = await pool.query<any>(
        'INSERT INTO submissions (assignment_id, student_id, text_answer, submitted_at, status) VALUES (?, ?, ?, ?, ?)',
        [assignmentId, student.id, trimmedText, submittedAt, 'submitted']
      );

      submissionId = insertResult.insertId;

      for (const file of filesToSave) {
        await pool.query(
          'INSERT INTO submission_files (submission_id, file_name, file_url) VALUES (?, ?, ?)',
          [submissionId, file.file_name, file.file_url]
        );
      }
    }

    // 6. Получение сохраненного решения с файлами
    const [subs] = await pool.query<any[]>(
      `SELECT s.id, s.assignment_id, s.student_id, s.text_answer, s.submitted_at, s.score, s.teacher_comment, s.status,
              u.name AS student_name, u.email AS student_email
       FROM submissions s
       JOIN users u ON s.student_id = u.id
       WHERE s.id = ? LIMIT 1`,
      [submissionId]
    );

    const [savedFiles] = await pool.query<ISubmissionFile[]>(
      'SELECT id, submission_id, file_name, file_url, created_at FROM submission_files WHERE submission_id = ? ORDER BY id ASC',
      [submissionId]
    );

    const submissionData = subs[0];
    const subSubmittedAt = new Date(submissionData.submitted_at);
    const finalIsLate = assignment.deadline ? subSubmittedAt.getTime() > new Date(assignment.deadline).getTime() : false;

    const responsePayload: ISubmissionWithFiles = {
      ...submissionData,
      submitted_at: subSubmittedAt,
      is_late: finalIsLate,
      files: savedFiles,
    };

    const statusCode = isResubmission ? 200 : 201;
    const message = isResubmission
      ? (finalIsLate ? 'Решение успешно обновлено и отправлено повторно (с опозданием)' : 'Решение успешно обновлено и отправлено повторно')
      : (finalIsLate ? 'Решение успешно отправлено (с опозданием)' : 'Решение успешно отправлено');

    res.status(statusCode).json({
      success: true,
      message,
      data: responsePayload,
    });
  }

  /**
   * Получение собственного решения задания учащимся (Задача 5.2, 5.3)
   * GET /api/assignments/:assignmentId/my-submission
   */
  public static async getMySubmission(req: Request, res: Response): Promise<void> {
    const student = req.user!;
    const assignmentId = parseInt(req.params.assignmentId || req.params.id, 10);

    if (isNaN(assignmentId) || assignmentId <= 0) {
      throw new AppError('Некорректный идентификатор задания', 400);
    }

    // Проверяем существование задания
    const [assignments] = await pool.query<any[]>(
      'SELECT id, course_id, title, deadline, max_score FROM assignments WHERE id = ? LIMIT 1',
      [assignmentId]
    );

    if (!assignments || assignments.length === 0) {
      throw new AppError('Задание не найдено', 404);
    }

    const assignment = assignments[0];

    // Проверяем решение студента
    const [subs] = await pool.query<any[]>(
      `SELECT s.id, s.assignment_id, s.student_id, s.text_answer, s.submitted_at, s.score, s.teacher_comment, s.status,
              u.name AS student_name, u.email AS student_email
       FROM submissions s
       JOIN users u ON s.student_id = u.id
       WHERE s.assignment_id = ? AND s.student_id = ? LIMIT 1`,
      [assignmentId, student.id]
    );

    if (!subs || subs.length === 0) {
      res.status(200).json({
        success: true,
        data: null,
      });
      return;
    }

    const submissionData = subs[0];
    const [savedFiles] = await pool.query<ISubmissionFile[]>(
      'SELECT id, submission_id, file_name, file_url, created_at FROM submission_files WHERE submission_id = ? ORDER BY id ASC',
      [submissionData.id]
    );

    const subSubmittedAt = new Date(submissionData.submitted_at);
    const isLate = assignment.deadline ? subSubmittedAt.getTime() > new Date(assignment.deadline).getTime() : false;

    res.status(200).json({
      success: true,
      data: {
        ...submissionData,
        assignment_title: assignment.title,
        max_score: assignment.max_score,
        submitted_at: subSubmittedAt,
        is_late: isLate,
        files: savedFiles,
      },
    });
  }
}
