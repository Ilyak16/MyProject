import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { pool } from '../config/db';
import { AppError } from './errorHandler';
import { IAuthTokenPayload, IUserSafe, UserRole } from '../types';

/**
 * Middleware для аутентификации пользователя по JWT токену в заголовке Authorization
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Требуется авторизация. Токен отсутствует или поврежден', 401));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.JWT.SECRET) as IAuthTokenPayload;

    // Извлекаем актуальные данные пользователя из БД (без пароля)
    const [rows] = await pool.query<any[]>(
      'SELECT id, email, name, current_role, created_at FROM users WHERE id = ? LIMIT 1',
      [decoded.userId]
    );

    if (!rows || rows.length === 0) {
      return next(new AppError('Пользователь, указанный в токене, не найден', 401));
    }

    const { password_hash: _pass, ...safeUser } = rows[0];
    req.user = safeUser as IUserSafe;
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Срок действия токена истек. Пожалуйста, выполните вход повторно', 401));
    }
    return next(new AppError('Недействительный токен авторизации', 401));
  }
}

/**
 * Middleware проверки ролей пользователя.
 * Разрешает доступ только тем пользователям, чья текущая роль входит в список allowedRoles.
 *
 * @param allowedRoles список разрешенных ролей ('guest' | 'teacher' | 'student')
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Пользователь не аутентифицирован', 401));
    }

    if (!allowedRoles.includes(req.user.current_role)) {
      return next(
        new AppError(
          `Доступ запрещен. Текущая роль "${req.user.current_role}" не имеет прав для этой операции (требуется: ${allowedRoles.join(' или ')})`,
          403
        )
      );
    }

    next();
  };
}

/**
 * Шорткод для проверки роли Преподавателя
 */
export const requireTeacher = requireRole('teacher');

/**
 * Шорткод для проверки роли Учащегося
 */
export const requireStudent = requireRole('student');

/**
 * Шорткод для блокировки Гостя (требуется активная роль 'teacher' или 'student')
 */
export const requireActiveRole = requireRole('teacher', 'student');
