import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Request } from 'express';
import { env } from '../config/env';
import { AppError } from './errorHandler';
import { IUploadedFile } from '../types';

// Автоматическое создание директории для загрузок, если она отсутствует
if (!fs.existsSync(env.UPLOAD.DIR)) {
  fs.mkdirSync(env.UPLOAD.DIR, { recursive: true });
}

/**
 * Список разрешенных расширений для учебных файлов
 */
export const ALLOWED_EXTENSIONS = new Set([
  // Документы
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.odt', '.ods', '.odp', '.txt', '.rtf', '.csv', '.md',
  // Архивы
  '.zip', '.rar', '.7z', '.tar', '.gz',
  // Изображения
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp',
  // Исходный код и учебные данные
  '.json', '.xml', '.js', '.ts', '.py', '.c', '.cpp', '.h', '.hpp',
  '.java', '.cs', '.html', '.css', '.sql',
  // Мультимедиа (аудио/видео для лекций)
  '.mp3', '.wav', '.mp4', '.webm'
]);

/**
 * Список категорически запрещенных исполняемых файлов
 */
export const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.vbs', '.msi', '.php',
  '.phtml', '.dll', '.com', '.scr', '.jar', '.jsp', '.asp', '.aspx', '.ps1'
]);

/**
 * Корректирует кодировку оригинального имени файла (фикс multer для UTF-8 / кириллицы)
 */
export function fixOriginalName(rawName: string): string {
  try {
    const utf8Name = Buffer.from(rawName, 'latin1').toString('utf8');
    if (utf8Name && !utf8Name.includes('\ufffd')) {
      return utf8Name;
    }
  } catch {
    // fallback к исходному имени
  }
  return rawName;
}

/**
 * Генерация безопасного и уникального имени файла
 */
export function generateSafeFilename(originalName: string): string {
  const correctedName = fixOriginalName(originalName);
  const ext = path.extname(correctedName).toLowerCase();

  // Удаляем спецсимволы, пути и пробелы из исходного имени
  const baseName = path
    .basename(correctedName, ext)
    .replace(/[^a-zA-Z0-9_\u0400-\u04FF-]/g, '_')
    .substring(0, 40);

  // Случайный хеш для исключения коллизий
  const randomSuffix = crypto.randomBytes(6).toString('hex');
  const timestamp = Date.now();

  const safeBase = baseName || 'file';
  return `${timestamp}-${randomSuffix}-${safeBase}${ext}`;
}

/**
 * Валидатор типа и расширения загружаемого файла
 */
const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const correctedName = fixOriginalName(file.originalname);
  const ext = path.extname(correctedName).toLowerCase();

  if (!ext) {
    return cb(
      new AppError('Файл должен иметь расширение (например, .pdf, .docx, .png)', 400)
    );
  }

  if (BLOCKED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError(
        `Загрузка исполняемых файлов (${ext}) запрещена в целях безопасности системы`,
        400
      )
    );
  }

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError(
        `Неподдерживаемый формат файла (${ext}). Разрешены документы, архивы, изображения и файлы исходного кода.`,
        400
      )
    );
  }

  cb(null, true);
};

/**
 * Настройка хранилища Multer на диск
 */
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    // Гарантируем наличие директории перед сохранением
    if (!fs.existsSync(env.UPLOAD.DIR)) {
      fs.mkdirSync(env.UPLOAD.DIR, { recursive: true });
    }
    cb(null, env.UPLOAD.DIR);
  },
  filename: (_req, file, cb) => {
    try {
      const safeName = generateSafeFilename(file.originalname);
      cb(null, safeName);
    } catch (error: any) {
      cb(error, '');
    }
  },
});

/**
 * Базовый экземпляр Multer с ограничениями размера и фильтрацией
 */
export const upload = multer({
  storage,
  limits: {
    fileSize: env.UPLOAD.MAX_FILE_SIZE, // 50 МБ по умолчанию
  },
  fileFilter,
});

/**
 * Форматирование метаданных сохраненного файла для ответа клиенту
 */
export function formatUploadedFile(file: Express.Multer.File): IUploadedFile {
  return {
    originalName: fixOriginalName(file.originalname),
    fileName: file.filename,
    mimeType: file.mimetype,
    size: file.size,
    url: `${env.UPLOAD.URL_PREFIX}/${file.filename}`,
    path: file.path,
  };
}

/**
 * Middleware для загрузки одного файла
 * @param fieldName имя поля в multipart/form-data (по умолчанию 'file')
 */
export const uploadSingle = (fieldName = 'file') => upload.single(fieldName);

/**
 * Middleware для загрузки нескольких файлов
 * @param fieldName имя поля в multipart/form-data (по умолчанию 'files')
 * @param maxCount максимальное количество файлов (по умолчанию 10)
 */
export const uploadMultiple = (fieldName = 'files', maxCount = 10) =>
  upload.array(fieldName, maxCount);

/**
 * Middleware для загрузки файлов по нескольким полям
 */
export const uploadFields = (fields: multer.Field[]) => upload.fields(fields);
