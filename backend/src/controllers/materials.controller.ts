import { Request, Response } from 'express';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import { formatUploadedFile } from '../middlewares/upload.middleware';
import {
  ApiResponse,
  ICourse,
  ICreateMaterialAttachmentDto,
  IMaterial,
  IMaterialAttachment,
  IMaterialWithDetails,
} from '../types';

/**
 * Контроллер учебных материалов и объявлений курса (Блок 4)
 */
export class MaterialsController {
  /**
   * Задача 4.1: Публикация объявлений и материалов со вложениями (Преподаватель)
   * POST /api/courses/:courseId/materials
   * Доступно только создателю курса (Преподавателю).
   */
  public static async createMaterial(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.courseId, 10);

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
      throw new AppError('Публиковать учебные материалы может только преподаватель этого курса', 403);
    }

    // 2. Извлекаем и валидируем текст объявления / материала
    const content = req.body.content;
    if (!content || typeof content !== 'string' || !content.trim()) {
      throw new AppError('Текст объявления или учебного материала обязателен для публикации', 400);
    }
    const trimmedContent = content.trim();

    // 3. Собираем массив вложений:
    // а) Файлы, загруженные через multipart/form-data (req.files)
    // б) Массив attachments из тела запроса (JSON или распарсенная строка)
    const attachmentsToSave: ICreateMaterialAttachmentDto[] = [];

    // Обработка загруженных файлов Multer
    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files as Express.Multer.File[]) {
        const formatted = formatUploadedFile(file);
        attachmentsToSave.push({
          file_name: formatted.originalName,
          file_url: formatted.url,
          file_type: formatted.mimeType,
        });
      }
    }

    // Обработка вложений из body (ссылки или уже загруженные файлы)
    let bodyAttachments = req.body.attachments;
    if (typeof bodyAttachments === 'string') {
      try {
        bodyAttachments = JSON.parse(bodyAttachments);
      } catch {
        // если не JSON-строка, игнорируем
      }
    }

    if (Array.isArray(bodyAttachments)) {
      for (const item of bodyAttachments) {
        if (item && typeof item === 'object' && item.file_name && item.file_url) {
          attachmentsToSave.push({
            file_name: String(item.file_name).trim(),
            file_url: String(item.file_url).trim(),
            file_type: item.file_type ? String(item.file_type).trim() : undefined,
          });
        }
      }
    }

    // 4. Сохраняем публикацию в таблице materials
    const [materialResult] = await pool.query<any>(
      'INSERT INTO materials (course_id, author_id, content) VALUES (?, ?, ?)',
      [courseId, teacher.id, trimmedContent]
    );

    const materialId = materialResult.insertId;

    // 5. Сохраняем прикрепленные вложения (если есть)
    const savedAttachments: IMaterialAttachment[] = [];

    for (const attach of attachmentsToSave) {
      const [attachResult] = await pool.query<any>(
        'INSERT INTO material_attachments (material_id, file_name, file_url, file_type) VALUES (?, ?, ?, ?)',
        [materialId, attach.file_name, attach.file_url, attach.file_type || null]
      );

      savedAttachments.push({
        id: attachResult.insertId,
        material_id: materialId,
        file_name: attach.file_name,
        file_url: attach.file_url,
        file_type: attach.file_type,
        created_at: new Date(),
      } as IMaterialAttachment);
    }

    const createdMaterial: IMaterialWithDetails = {
      id: materialId,
      course_id: courseId,
      author_id: teacher.id,
      author_name: teacher.name,
      author_email: teacher.email,
      content: trimmedContent,
      attachments: savedAttachments,
      created_at: new Date(),
    } as IMaterialWithDetails;

    const response: ApiResponse<IMaterialWithDetails> = {
      success: true,
      message: 'Учебный материал успешно опубликован',
      data: createdMaterial,
    };

    res.status(201).json(response);
  }

  /**
   * Задача 4.2: Получение ленты материалов и объявлений курса
   * GET /api/courses/:courseId/materials
   * Возвращает ленту записей с файлами и ссылками в обратном хронологическом порядке.
   * Доступно Преподавателю курса и зачисленным Учащимся.
   */
  public static async getCourseMaterials(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const courseId = parseInt(req.params.courseId, 10);

    if (isNaN(courseId)) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    // 1. Проверяем существование курса и доступ пользователя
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
        throw new AppError('У вас нет прав для просмотра материалов этого курса', 403);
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
      throw new AppError('Доступ к материалам курса запрещен для гостя', 403);
    }

    // 2. Получаем материалы курса в обратном хронологическом порядке (новые вверху)
    const [materials] = await pool.query<IMaterialWithDetails[]>(
      `SELECT 
        m.id, m.course_id, m.author_id, m.content, m.created_at,
        u.name AS author_name,
        u.email AS author_email
      FROM materials m
      JOIN users u ON m.author_id = u.id
      WHERE m.course_id = ?
      ORDER BY m.created_at DESC, m.id DESC`,
      [courseId]
    );

    if (!materials || materials.length === 0) {
      res.status(200).json({
        success: true,
        data: [],
      });
      return;
    }

    // 3. Получаем все вложения для материалов этого курса
    const [attachments] = await pool.query<IMaterialAttachment[]>(
      `SELECT 
        ma.id, ma.material_id, ma.file_name, ma.file_url, ma.file_type, ma.created_at
      FROM material_attachments ma
      JOIN materials m ON ma.material_id = m.id
      WHERE m.course_id = ?
      ORDER BY ma.id ASC`,
      [courseId]
    );

    // Группируем вложения по material_id
    const attachmentsMap = new Map<number, IMaterialAttachment[]>();
    for (const attach of attachments || []) {
      const list = attachmentsMap.get(attach.material_id) || [];
      list.push(attach);
      attachmentsMap.set(attach.material_id, list);
    }

    for (const material of materials) {
      material.attachments = attachmentsMap.get(material.id) || [];
    }

    res.status(200).json({
      success: true,
      data: materials,
    });
  }

  /**
   * Получение одного материала по ID
   * GET /api/courses/:courseId/materials/:id
   */
  public static async getMaterialById(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const courseId = parseInt(req.params.courseId, 10);
    const materialId = parseInt(req.params.id, 10);

    if (isNaN(courseId) || isNaN(materialId)) {
      throw new AppError('Некорректный идентификатор курса или материала', 400);
    }

    // Проверка доступа к курсу
    const [courses] = await pool.query<ICourse[]>(
      'SELECT id, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    const course = courses[0];
    if (user.current_role === 'teacher') {
      if (course.teacher_id !== user.id) {
        throw new AppError('У вас нет прав для просмотра материалов этого курса', 403);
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
      throw new AppError('Доступ запрещен', 403);
    }

    // Поиск материала
    const [materials] = await pool.query<IMaterialWithDetails[]>(
      `SELECT 
        m.id, m.course_id, m.author_id, m.content, m.created_at,
        u.name AS author_name,
        u.email AS author_email
      FROM materials m
      JOIN users u ON m.author_id = u.id
      WHERE m.id = ? AND m.course_id = ?
      LIMIT 1`,
      [materialId, courseId]
    );

    if (!materials || materials.length === 0) {
      throw new AppError('Учебный материал не найден', 404);
    }

    const material = materials[0];

    // Загрузка вложений
    const [attachments] = await pool.query<IMaterialAttachment[]>(
      'SELECT id, material_id, file_name, file_url, file_type, created_at FROM material_attachments WHERE material_id = ? ORDER BY id ASC',
      [materialId]
    );

    material.attachments = attachments || [];

    res.status(200).json({
      success: true,
      data: material,
    });
  }

  /**
   * Удаление материала преподавателем
   * DELETE /api/courses/:courseId/materials/:id
   */
  public static async deleteMaterial(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.courseId, 10);
    const materialId = parseInt(req.params.id, 10);

    if (isNaN(courseId) || isNaN(materialId)) {
      throw new AppError('Некорректный идентификатор курса или материала', 400);
    }

    const [courses] = await pool.query<ICourse[]>(
      'SELECT id, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    if (courses[0].teacher_id !== teacher.id) {
      throw new AppError('У вас нет прав для удаления материалов этого курса', 403);
    }

    const [materials] = await pool.query<IMaterial[]>(
      'SELECT id FROM materials WHERE id = ? AND course_id = ? LIMIT 1',
      [materialId, courseId]
    );

    if (!materials || materials.length === 0) {
      throw new AppError('Учебный материал не найден', 404);
    }

    await pool.query('DELETE FROM materials WHERE id = ?', [materialId]);

    res.status(200).json({
      success: true,
      message: 'Учебный материал успешно удален',
    });
  }
}
