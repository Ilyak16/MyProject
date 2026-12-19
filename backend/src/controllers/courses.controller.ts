import { Request, Response } from 'express';
import crypto from 'crypto';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import {
  ApiResponse,
  ICourse,
  ICourseMember,
  ICourseMemberWithDetails,
  ICourseWithDetails,
  ICreateCourseDto,
  IInviteResult,
  IInviteStudentDto,
  IJoinByCodeDto,
  IUpdateCourseDto,
  IUser,
} from '../types';

/**
 * Генерация уникального 6-8 значного буквенно-цифрового кода для присоединения к курсу.
 * Используются символы верхнего регистра без похожих знаков (0, O, 1, I).
 */
export function generateCourseCode(length = 7): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

/**
 * Получение уникального кода курса с проверкой в базе данных
 */
async function getUniqueJoinCode(): Promise<string> {
  let attempts = 0;
  while (attempts < 10) {
    const code = generateCourseCode(7);
    const [rows] = await pool.query<any[]>(
      'SELECT id FROM courses WHERE join_code = ? LIMIT 1',
      [code]
    );
    if (!rows || rows.length === 0) {
      return code;
    }
    attempts++;
  }
  throw new AppError('Не удалось сформировать уникальный код курса. Попробуйте еще раз', 500);
}

/**
 * Контроллер учебных курсов (Задача 3.1: CRUD курсов и генерация кода)
 */
export class CoursesController {
  /**
   * Создание нового курса преподавателем
   * POST /api/courses
   */
  public static async createCourse(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const { title, subject, description } = req.body as ICreateCourseDto;

    // Валидация обязательных полей
    if (!title || typeof title !== 'string' || !title.trim()) {
      throw new AppError('Название курса обязательно для заполнения', 400);
    }

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      throw new AppError('Предмет курса обязателен для заполнения', 400);
    }

    const trimmedTitle = title.trim();
    const trimmedSubject = subject.trim();
    const trimmedDescription = typeof description === 'string' && description.trim() ? description.trim() : null;

    // Генерация уникального 7-значного кода присоединения
    const joinCode = await getUniqueJoinCode();

    // Сохранение курса в БД
    const [insertResult] = await pool.query<any>(
      'INSERT INTO courses (title, subject, description, join_code, teacher_id) VALUES (?, ?, ?, ?, ?)',
      [trimmedTitle, trimmedSubject, trimmedDescription, joinCode, teacher.id]
    );

    const newCourseId = insertResult.insertId;

    const createdCourse: ICourseWithDetails = {
      id: newCourseId,
      title: trimmedTitle,
      subject: trimmedSubject,
      description: trimmedDescription,
      join_code: joinCode,
      teacher_id: teacher.id,
      created_at: new Date(),
      teacher_name: teacher.name,
      teacher_email: teacher.email,
      students_count: 0,
    } as ICourseWithDetails;

    const response: ApiResponse<ICourseWithDetails> = {
      success: true,
      message: 'Курс успешно создан',
      data: createdCourse,
    };

    res.status(201).json(response);
  }

  /**
   * Получение списка курсов:
   * - для Преподавателя: список созданных им курсов
   * - для Учащегося: список курсов, в которые он вступил
   * GET /api/courses
   */
  public static async getCourses(req: Request, res: Response): Promise<void> {
    const user = req.user!;

    if (user.current_role === 'teacher') {
      // Список курсов преподавателя
      const [courses] = await pool.query<ICourseWithDetails[]>(
        `SELECT 
          c.id, c.title, c.subject, c.description, c.join_code, c.teacher_id, c.created_at,
          u.name AS teacher_name,
          u.email AS teacher_email,
          (SELECT COUNT(*) FROM course_members cm WHERE cm.course_id = c.id AND cm.status = 'joined') AS students_count
        FROM courses c
        JOIN users u ON c.teacher_id = u.id
        WHERE c.teacher_id = ?
        ORDER BY c.created_at DESC`,
        [user.id]
      );

      res.status(200).json({
        success: true,
        data: courses,
      });
      return;
    }

    if (user.current_role === 'student') {
      // Список курсов студента (где статус 'joined')
      const [courses] = await pool.query<ICourseWithDetails[]>(
        `SELECT 
          c.id, c.title, c.subject, c.description, c.join_code, c.teacher_id, c.created_at,
          u.name AS teacher_name,
          u.email AS teacher_email,
          cm.status AS member_status,
          (SELECT COUNT(*) FROM course_members cm2 WHERE cm2.course_id = c.id AND cm2.status = 'joined') AS students_count
        FROM courses c
        JOIN course_members cm ON c.id = cm.course_id
        JOIN users u ON c.teacher_id = u.id
        WHERE cm.student_id = ? AND cm.status = 'joined'
        ORDER BY c.created_at DESC`,
        [user.id]
      );

      res.status(200).json({
        success: true,
        data: courses,
      });
      return;
    }

    // Если роль 'guest'
    throw new AppError('Гостевому аккаунту недоступен список курсов. Пожалуйста, выберите роль', 403);
  }

  /**
   * Получение информации о конкретном курсе по ID
   * GET /api/courses/:id
   */
  public static async getCourseById(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const courseId = parseInt(req.params.id, 10);

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    const [rows] = await pool.query<ICourseWithDetails[]>(
      `SELECT 
        c.id, c.title, c.subject, c.description, c.join_code, c.teacher_id, c.created_at,
        u.name AS teacher_name,
        u.email AS teacher_email,
        (SELECT COUNT(*) FROM course_members cm WHERE cm.course_id = c.id AND cm.status = 'joined') AS students_count
      FROM courses c
      JOIN users u ON c.teacher_id = u.id
      WHERE c.id = ?
      LIMIT 1`,
      [courseId]
    );

    if (!rows || rows.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    const course = rows[0];

    // Проверка прав доступа: преподаватель курса либо зачисленный студент
    if (user.current_role === 'teacher') {
      if (course.teacher_id !== user.id) {
        throw new AppError('У вас нет прав для просмотра этого курса', 403);
      }
    } else if (user.current_role === 'student') {
      const [membership] = await pool.query<any[]>(
        'SELECT status FROM course_members WHERE course_id = ? AND student_id = ? AND status = "joined" LIMIT 1',
        [courseId, user.id]
      );

      if (!membership || membership.length === 0) {
        throw new AppError('Вы не являетесь участником данного курса', 403);
      }
    } else {
      throw new AppError('Доступ к курсу запрещен для гостя', 403);
    }

    res.status(200).json({
      success: true,
      data: course,
    });
  }

  /**
   * Обновление данных курса преподавателем
   * PATCH /api/courses/:id (или PUT)
   */
  public static async updateCourse(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.id, 10);
    const { title, subject, description, regenerateCode } = req.body as IUpdateCourseDto;

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    // Проверка существования курса и прав владельца
    const [existing] = await pool.query<ICourse[]>(
      'SELECT id, title, subject, description, join_code, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!existing || existing.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    if (existing[0].teacher_id !== teacher.id) {
      throw new AppError('Только создатель курса может редактировать его данные', 403);
    }

    const currentCourse = existing[0];
    const newTitle = typeof title === 'string' && title.trim() ? title.trim() : currentCourse.title;
    const newSubject = typeof subject === 'string' && subject.trim() ? subject.trim() : currentCourse.subject;
    const newDescription = description !== undefined ? (description ? description.trim() : null) : currentCourse.description;
    const newJoinCode = regenerateCode ? await getUniqueJoinCode() : currentCourse.join_code;

    await pool.query(
      'UPDATE courses SET title = ?, subject = ?, description = ?, join_code = ? WHERE id = ?',
      [newTitle, newSubject, newDescription, newJoinCode, courseId]
    );

    res.status(200).json({
      success: true,
      message: 'Данные курса успешно обновлены',
      data: {
        id: courseId,
        title: newTitle,
        subject: newSubject,
        description: newDescription,
        join_code: newJoinCode,
        teacher_id: teacher.id,
      },
    });
  }

  /**
   * Удаление курса преподавателем
   * DELETE /api/courses/:id
   */
  public static async deleteCourse(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.id, 10);

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    const [existing] = await pool.query<ICourse[]>(
      'SELECT id, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!existing || existing.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    if (existing[0].teacher_id !== teacher.id) {
      throw new AppError('Только создатель курса может удалить его', 403);
    }

    await pool.query('DELETE FROM courses WHERE id = ?', [courseId]);

    res.status(200).json({
      success: true,
      message: 'Курс успешно удален',
    });
  }

  /**
   * Задача 3.2: Приглашение учащегося по Email (Преподаватель)
   * POST /api/courses/:id/invite
   * Преподаватель передает email учащегося. Система находит (или создает предзапись)
   * пользователя и добавляет запись в course_members со статусом 'invited'.
   */
  public static async inviteStudent(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.id, 10);
    const { email } = req.body as IInviteStudentDto;

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      throw new AppError('Укажите корректный адрес электронной почты учащегося', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();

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
      throw new AppError('Приглашать учащихся в курс может только преподаватель этого курса', 403);
    }

    // 2. Преподаватель не может пригласить самого себя
    if (normalizedEmail === teacher.email.toLowerCase()) {
      throw new AppError('Преподаватель не может пригласить самого себя в качестве учащегося', 400);
    }

    // 3. Проверяем, существует ли пользователь в системе
    const [existingUsers] = await pool.query<IUser[]>(
      'SELECT id, email, name, current_role FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    let targetUserId: number;
    let targetUserName: string;
    let isNewUser = false;

    if (existingUsers.length > 0) {
      const existingUser = existingUsers[0];
      targetUserId = existingUser.id;
      targetUserName = existingUser.name;
    } else {
      // Пользователь не найден — создаем предзапись со статусом 'guest'
      // Пароль маркируется префиксом $PRE_INVITED$, при первом входе пользователь задаст постоянный пароль
      const defaultName = normalizedEmail.split('@')[0];
      const preInvitedHash = `$PRE_INVITED$${crypto.randomBytes(16).toString('hex')}`;

      const [insertUser] = await pool.query<any>(
        'INSERT INTO users (email, password_hash, name, current_role) VALUES (?, ?, ?, "guest")',
        [normalizedEmail, preInvitedHash, defaultName]
      );

      targetUserId = insertUser.insertId;
      targetUserName = defaultName;
      isNewUser = true;
    }

    // 4. Проверяем, не состоит ли пользователь уже в курсе и не отправлено ли уже приглашение
    const [existingMembers] = await pool.query<ICourseMember[]>(
      'SELECT id, status FROM course_members WHERE course_id = ? AND student_id = ? LIMIT 1',
      [courseId, targetUserId]
    );

    if (existingMembers.length > 0) {
      const member = existingMembers[0];
      if (member.status === 'joined') {
        throw new AppError('Учащийся уже состоит в этом курсе', 409);
      } else {
        throw new AppError('Приглашение этому учащемуся уже отправлено', 409);
      }
    }

    // 5. Добавляем запись в course_members со статусом 'invited'
    await pool.query(
      'INSERT INTO course_members (course_id, student_id, status) VALUES (?, ?, ?)',
      [courseId, targetUserId, 'invited']
    );

    const inviteResult: IInviteResult = {
      courseId,
      courseTitle: course.title,
      studentId: targetUserId,
      studentEmail: normalizedEmail,
      studentName: targetUserName,
      status: 'invited',
      isNewUser,
    };

    const response: ApiResponse<IInviteResult> = {
      success: true,
      message: 'Приглашение учащемуся успешно отправлено',
      data: inviteResult,
    };

    res.status(201).json(response);
  }

  /**
   * Получение списка участников курса (студентов и приглашенных)
   * GET /api/courses/:id/members
   * Доступно преподавателю курса (видит всех) и зачисленным учащимся (видят сокурсников)
   */
  public static async getCourseMembers(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const courseId = parseInt(req.params.id, 10);

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    const [courses] = await pool.query<ICourse[]>(
      'SELECT id, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    const course = courses[0];

    // Проверка доступа
    if (user.current_role === 'teacher') {
      if (course.teacher_id !== user.id) {
        throw new AppError('У вас нет прав для просмотра участников этого курса', 403);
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
      throw new AppError('Доступ к участникам курса запрещен для гостя', 403);
    }

    let query = `
      SELECT 
        cm.id, cm.course_id, cm.student_id, cm.status, cm.joined_at,
        u.name, u.email, u.current_role
      FROM course_members cm
      JOIN users u ON cm.student_id = u.id
      WHERE cm.course_id = ?
    `;
    const queryParams: any[] = [courseId];

    // Студенты видят только тех, кто уже фактически вступил в группу ('joined')
    if (user.current_role === 'student') {
      query += ' AND cm.status = "joined"';
    }

    query += ' ORDER BY cm.status DESC, u.name ASC';

    const [members] = await pool.query<ICourseMemberWithDetails[]>(query, queryParams);

    res.status(200).json({
      success: true,
      data: members,
    });
  }

  /**
   * Удаление участника из курса или отзыв приглашения
   * DELETE /api/courses/:id/members/:studentId
   * Доступно только преподавателю курса
   */
  public static async removeMember(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.id, 10);
    const studentId = parseInt(req.params.studentId, 10);

    if (isNaN(courseId) || isNaN(studentId)) {
      throw new AppError('Некорректный идентификатор курса или учащегося', 400);
    }

    const [courses] = await pool.query<ICourse[]>(
      'SELECT id, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    if (courses[0].teacher_id !== teacher.id) {
      throw new AppError('У вас нет прав для управления участниками этого курса', 403);
    }

    const [membership] = await pool.query<ICourseMember[]>(
      'SELECT id, status FROM course_members WHERE course_id = ? AND student_id = ? LIMIT 1',
      [courseId, studentId]
    );

    if (!membership || membership.length === 0) {
      throw new AppError('Учащийся не найден среди участников курса', 404);
    }

    await pool.query(
      'DELETE FROM course_members WHERE course_id = ? AND student_id = ?',
      [courseId, studentId]
    );

    const isInvite = membership[0].status === 'invited';

    res.status(200).json({
      success: true,
      message: isInvite ? 'Приглашение успешно отменено' : 'Учащийся исключен из курса',
    });
  }

  /**
   * Задача 3.3: Введение учащегося в курс по коду
   * POST /api/courses/join-by-code
   * Доступно роли Учащийся (student).
   */
  public static async joinByCode(req: Request, res: Response): Promise<void> {
    const student = req.user!;
    const body = req.body as IJoinByCodeDto & { joinCode?: string };
    const rawCode = body.code || body.join_code || body.joinCode;

    if (!rawCode || typeof rawCode !== 'string' || !rawCode.trim()) {
      throw new AppError('Укажите уникальный код курса для присоединения', 400);
    }

    const code = rawCode.trim().toUpperCase();

    // 1. Поиск курса по join_code
    const [courses] = await pool.query<ICourseWithDetails[]>(
      `SELECT 
        c.id, c.title, c.subject, c.description, c.join_code, c.teacher_id, c.created_at,
        u.name AS teacher_name,
        u.email AS teacher_email,
        (SELECT COUNT(*) FROM course_members cm WHERE cm.course_id = c.id AND cm.status = 'joined') AS students_count
      FROM courses c
      JOIN users u ON c.teacher_id = u.id
      WHERE c.join_code = ?
      LIMIT 1`,
      [code]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс с таким кодом не найден. Проверьте правильность введенного кода', 404);
    }

    const course = courses[0];

    // 2. Преподаватель не может вступить в собственный курс как учащийся
    if (course.teacher_id === student.id) {
      throw new AppError('Вы являетесь преподавателем этого курса и не можете вступить в него как учащийся', 400);
    }

    // 3. Проверяем текущее членство в курсе
    const [existingMembers] = await pool.query<ICourseMember[]>(
      'SELECT id, status FROM course_members WHERE course_id = ? AND student_id = ? LIMIT 1',
      [course.id, student.id]
    );

    if (existingMembers.length > 0) {
      const member = existingMembers[0];
      if (member.status === 'joined') {
        throw new AppError('Вы уже являетесь участником этого курса', 409);
      }

      // Если статус был 'invited' — активируем его и переводим в 'joined'
      await pool.query(
        'UPDATE course_members SET status = "joined", joined_at = CURRENT_TIMESTAMP WHERE id = ?',
        [member.id]
      );

      const response: ApiResponse<ICourseWithDetails> = {
        success: true,
        message: 'Вы успешно присоединились к курсу по приглашению',
        data: {
          ...course,
          students_count: Number(course.students_count || 0) + 1,
          member_status: 'joined',
        },
      };

      res.status(200).json(response);
      return;
    }

    // 4. Добавляем новую запись со статусом 'joined'
    await pool.query(
      'INSERT INTO course_members (course_id, student_id, status) VALUES (?, ?, ?)',
      [course.id, student.id, 'joined']
    );

    const response: ApiResponse<ICourseWithDetails> = {
      success: true,
      message: 'Вы успешно присоединились к курсу',
      data: {
        ...course,
        students_count: Number(course.students_count || 0) + 1,
        member_status: 'joined',
      },
    };

    res.status(201).json(response);
  }
}
