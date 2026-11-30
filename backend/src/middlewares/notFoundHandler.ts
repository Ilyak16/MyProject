import { Request, Response, NextFunction } from 'express';
import { AppError } from './errorHandler';

/**
 * Middleware для обработки несуществующих маршрутов (404 Not Found)
 */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Маршрут ${req.method} ${req.originalUrl} не найден`, 404));
}
