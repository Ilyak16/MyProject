import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { formatUploadedFile } from '../middlewares/upload.middleware';
import { ApiResponse, IUploadedFile } from '../types';

/**
 * Контроллер для работы с файлами и локальным хранилищем
 */
export class FileController {
  /**
   * Загрузка одного файла
   * POST /api/files/upload
   */
  public static async uploadSingle(req: Request, res: Response): Promise<void> {
    if (!req.file) {
      throw new AppError('Файл не был передан для загрузки (ожидается поле "file")', 400);
    }

    const fileData: IUploadedFile = formatUploadedFile(req.file);

    const response: ApiResponse<IUploadedFile> = {
      success: true,
      message: 'Файл успешно загружен',
      data: fileData,
    };

    res.status(201).json(response);
  }

  /**
   * Загрузка нескольких файлов
   * POST /api/files/upload-multiple
   */
  public static async uploadMultiple(req: Request, res: Response): Promise<void> {
    const files = req.files as Express.Multer.File[] | undefined;

    if (!files || files.length === 0) {
      throw new AppError(
        'Файлы не были переданы для загрузки (ожидается поле "files")',
        400
      );
    }

    const filesData: IUploadedFile[] = files.map(formatUploadedFile);

    const response: ApiResponse<IUploadedFile[]> = {
      success: true,
      message: `Успешно загружено файлов: ${filesData.length}`,
      data: filesData,
    };

    res.status(201).json(response);
  }

  /**
   * Скачивание или просмотр файла по имени
   * GET /api/files/:filename
   */
  public static async getFile(req: Request, res: Response): Promise<void> {
    const { filename } = req.params;

    // Защита от Directory Traversal атак: извлекаем строго базовое имя
    const safeBaseName = path.basename(filename);
    const resolvedDir = path.resolve(env.UPLOAD.DIR);
    const filePath = path.resolve(resolvedDir, safeBaseName);

    // Дополнительная проверка на выход за пределы папки uploads
    if (!filePath.startsWith(resolvedDir)) {
      throw new AppError('Доступ к запрашиваемому пути запрещен', 403);
    }

    if (!fs.existsSync(filePath)) {
      throw new AppError(`Файл "${safeBaseName}" не найден на сервере`, 404);
    }

    // Если передан флаг ?download=true или указано имя для скачивания, отдаем как вложение (attachment)
    const shouldDownload = req.query.download === 'true' || req.query.download === '1';
    const downloadName = typeof req.query.name === 'string' ? req.query.name : safeBaseName;

    if (shouldDownload) {
      res.download(filePath, downloadName);
    } else {
      res.sendFile(filePath);
    }
  }

  /**
   * Получение информации о файле (размер, дата создания)
   * GET /api/files/info/:filename
   */
  public static async getFileInfo(req: Request, res: Response): Promise<void> {
    const { filename } = req.params;
    const safeBaseName = path.basename(filename);
    const resolvedDir = path.resolve(env.UPLOAD.DIR);
    const filePath = path.resolve(resolvedDir, safeBaseName);

    if (!filePath.startsWith(resolvedDir) || !fs.existsSync(filePath)) {
      throw new AppError(`Файл "${safeBaseName}" не найден`, 404);
    }

    const stats = fs.statSync(filePath);

    res.json({
      success: true,
      data: {
        fileName: safeBaseName,
        size: stats.size,
        createdAt: stats.birthtime,
        modifiedAt: stats.mtime,
        url: `${env.UPLOAD.URL_PREFIX}/${safeBaseName}`,
      },
    });
  }

  /**
   * Удаление файла с сервера
   * DELETE /api/files/:filename
   */
  public static async deleteFile(req: Request, res: Response): Promise<void> {
    const { filename } = req.params;
    const safeBaseName = path.basename(filename);
    const resolvedDir = path.resolve(env.UPLOAD.DIR);
    const filePath = path.resolve(resolvedDir, safeBaseName);

    if (!filePath.startsWith(resolvedDir)) {
      throw new AppError('Доступ к запрашиваемому пути запрещен', 403);
    }

    if (!fs.existsSync(filePath)) {
      throw new AppError(`Файл "${safeBaseName}" не найден`, 404);
    }

    try {
      fs.unlinkSync(filePath);
      res.json({
        success: true,
        message: `Файл "${safeBaseName}" успешно удален`,
      });
    } catch (err: any) {
      throw new AppError(`Не удалось удалить файл: ${err.message}`, 500);
    }
  }
}
