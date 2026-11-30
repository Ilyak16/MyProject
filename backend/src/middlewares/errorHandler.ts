import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { env } from '../config/env';

/**
 * Пользовательский класс ошибок приложения с HTTP статус-кодом
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    // Восстановление цепочки прототипов
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Обертка для асинхронных контроллеров для автоматического перехвата ошибок
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};

/**
 * Централизованный Middleware обработки ошибок
 */
export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Внутренняя ошибка сервера';

  // Обработка специфических ошибок загрузки Multer
  if (err instanceof multer.MulterError || err.name === 'MulterError') {
    statusCode = 400;
    switch (err.code) {
      case 'LIMIT_FILE_SIZE': {
        const maxMb = Math.round(env.UPLOAD.MAX_FILE_SIZE / (1024 * 1024));
        message = `Размер файла превышает допустимый предел (${maxMb} МБ)`;
        break;
      }
      case 'LIMIT_FILE_COUNT':
        message = 'Превышено максимальное количество файлов для единовременной загрузки';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = `Неожиданное поле формы для файла: "${err.field}"`;
        break;
      default:
        message = `Ошибка загрузки файла: ${err.message}`;
    }
  } else if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'Запись с такими уникальными данными уже существует';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    statusCode = 400;
    message = 'Связанная запись не найдена (ошибка внешнего ключа)';
  } else if (err.code === 'ECONNREFUSED') {
    statusCode = 503;
    message = 'Сервер базы данных временно недоступен';
  } else if (err.code === 'ER_BAD_DB_ERROR') {
    statusCode = 500;
    message = 'Указанная база данных не найдена на сервере';
  }

  // Логирование непредвиденных ошибок
  if (statusCode >= 500) {
    console.error(`[Error 500] [${req.method}] ${req.originalUrl}:`, err);
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(env.IS_DEV && {
      code: err.code,
      stack: err.stack,
    }),
  });
}
