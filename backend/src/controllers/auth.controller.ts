import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import {
  ApiResponse,
  IAuthResponse,
  IAuthTokenPayload,
  IUser,
  IUserSafe,
  UserRole,
} from '../types';

/**
 * Вспомогательная функция для генерации JWT токена
 */
function generateToken(payload: IAuthTokenPayload): string {
  return jwt.sign(payload, env.JWT.SECRET, {
    expiresIn: env.JWT.EXPIRES_IN as any,
  });
}

/**
 * Контроллер авторизации и управления ролями пользователей
 */
export class AuthController {
  /**
   * Задача 2.1: Вход / регистрация по Email и паролю (Гость при регистрации)
   * POST /api/auth/login
   */
  public static async login(req: Request, res: Response): Promise<void> {
    const { email, password, name } = req.body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      throw new AppError('Укажите корректный адрес электронной почты', 400);
    }

    if (!password || typeof password !== 'string' || password.length < 4) {
      throw new AppError('Пароль обязателен и должен содержать не менее 4 символов', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Поиск пользователя в БД
    const [existingUsers] = await pool.query<IUser[]>(
      'SELECT id, email, password_hash, name, current_role, created_at FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    // 2. Если пользователь уже существует — проверяем пароль и входим
    if (existingUsers.length > 0) {
      const user = existingUsers[0];

      // Если пользователь был предварительно приглашен в курс преподавателем,
      // но еще не завершил регистрацию и установку собственного пароля:
      if (user.password_hash.startsWith('$PRE_INVITED$')) {
        const newPasswordHash = await bcrypt.hash(password, 10);
        const displayName = typeof name === 'string' && name.trim() ? name.trim() : user.name;
        await pool.query(
          'UPDATE users SET password_hash = ?, name = ? WHERE id = ?',
          [newPasswordHash, displayName, user.id]
        );
        user.password_hash = newPasswordHash;
        user.name = displayName;
      } else {
        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        if (!isPasswordValid) {
          throw new AppError('Неверный пароль для указанного адреса электронной почты', 401);
        }
      }

      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.current_role,
      });

      const userSafe: IUserSafe = {
        id: user.id,
        email: user.email,
        name: user.name,
        current_role: user.current_role,
        created_at: user.created_at,
      };

      const response: ApiResponse<IAuthResponse> = {
        success: true,
        message: 'Авторизация выполнена успешно',
        data: {
          token,
          user: userSafe,
          needsRoleSelection: user.current_role === 'guest',
        },
      };

      res.status(200).json(response);
      return;
    }

    // 3. Если пользователя нет — регистрируем нового со статусом 'guest'
    const displayName = typeof name === 'string' && name.trim() ? name.trim() : normalizedEmail.split('@')[0];
    const passwordHash = await bcrypt.hash(password, 10);

    const [insertResult] = await pool.query<any>(
      'INSERT INTO users (email, password_hash, name, current_role) VALUES (?, ?, ?, "guest")',
      [normalizedEmail, passwordHash, displayName]
    );

    const newUserId = insertResult.insertId;

    const token = generateToken({
      userId: newUserId,
      email: normalizedEmail,
      role: 'guest',
    });

    const newUserSafe: IUserSafe = {
      id: newUserId,
      email: normalizedEmail,
      name: displayName,
      current_role: 'guest',
      created_at: new Date(),
    };

    const response: ApiResponse<IAuthResponse> = {
      success: true,
      message: 'Учетная запись успешно создана. Пожалуйста, выберите роль («Преподаватель» или «Учащийся»)',
      data: {
        token,
        user: newUserSafe,
        needsRoleSelection: true,
      },
    };

    res.status(201).json(response);
  }

  /**
   * Задача 2.2: Первый выбор роли пользователем со статусом 'guest'
   * POST /api/auth/select-role
   */
  public static async selectRole(req: Request, res: Response): Promise<void> {
    const user = req.user!;
    const { role } = req.body;

    if (!role || (role !== 'teacher' && role !== 'student')) {
      throw new AppError('Роль должна быть указана как "teacher" (Преподаватель) или "student" (Учащийся)', 400);
    }

    // Если роль уже не 'guest', направляем на эндпоинт switch-role с подтверждением паролем
    if (user.current_role !== 'guest') {
      throw new AppError(
        'Роль уже была выбрана ранее. Для изменения роли воспользуйтесь эндпоинтом PATCH /api/auth/switch-role с подтверждением пароля',
        400
      );
    }

    // Обновляем роль в базе данных
    await pool.query('UPDATE users SET current_role = ? WHERE id = ?', [role, user.id]);

    const updatedUser: IUserSafe = {
      ...user,
      current_role: role as UserRole,
    };

    // Выпускаем обновленный токен с новой ролью
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: role as UserRole,
    });

    const response: ApiResponse<IAuthResponse> = {
      success: true,
      message: `Роль успешно установлена: ${role === 'teacher' ? 'Преподаватель' : 'Учащийся'}`,
      data: {
        token,
        user: updatedUser,
        needsRoleSelection: false,
      },
    };

    res.status(200).json(response);
  }

  /**
   * Задача 2.2 + Требование ТЗ: Переключение роли БЕЗ выхода из аккаунта
   * с ОБЯЗАТЕЛЬНЫМ подтверждением пароля пользователя при каждом переключении!
   * PATCH /api/auth/switch-role
   */
  public static async switchRole(req: Request, res: Response): Promise<void> {
    const currentUser = req.user!;
    const { password, targetRole } = req.body;

    // 1. Обязательная проверка наличия пароля
    if (!password || typeof password !== 'string') {
      throw new AppError(
        'Для смены роли необходимо ввести пароль учетной записи, указанный при регистрации',
        400
      );
    }

    // 2. Определение целевой роли
    let newRole: UserRole;
    if (targetRole) {
      if (targetRole !== 'teacher' && targetRole !== 'student') {
        throw new AppError('Целевая роль должна быть "teacher" или "student"', 400);
      }
      if (targetRole === currentUser.current_role) {
        throw new AppError(`Вы уже находитесь в роли "${targetRole}"`, 400);
      }
      newRole = targetRole;
    } else {
      // Автоматическое переключение между 'teacher' и 'student'
      if (currentUser.current_role === 'teacher') {
        newRole = 'student';
      } else if (currentUser.current_role === 'student') {
        newRole = 'teacher';
      } else {
        throw new AppError('Для гостевого аккаунта укажите targetRole: "teacher" или "student"', 400);
      }
    }

    // 3. Запрос хэша пароля из БД и сверка пароля
    const [rows] = await pool.query<IUser[]>(
      'SELECT password_hash FROM users WHERE id = ? LIMIT 1',
      [currentUser.id]
    );

    if (!rows || rows.length === 0) {
      throw new AppError('Пользователь не найден', 404);
    }

    const isMatch = await bcrypt.compare(password, rows[0].password_hash);
    if (!isMatch) {
      throw new AppError(
        'Неверный пароль. Переключение роли отклонено в целях безопасности',
        401
      );
    }

    // 4. Обновление роли в базе данных
    await pool.query('UPDATE users SET current_role = ? WHERE id = ?', [newRole, currentUser.id]);

    const updatedUser: IUserSafe = {
      ...currentUser,
      current_role: newRole,
    };

    // 5. Выпуск нового JWT токена с обновленной ролью
    const token = generateToken({
      userId: currentUser.id,
      email: currentUser.email,
      role: newRole,
    });

    const response: ApiResponse<IAuthResponse> = {
      success: true,
      message: `Роль успешно изменена на "${newRole === 'teacher' ? 'Преподаватель' : 'Учащийся'}"`,
      data: {
        token,
        user: updatedUser,
        needsRoleSelection: false,
      },
    };

    res.status(200).json(response);
  }

  /**
   * Получение данных текущего авторизованного пользователя
   * GET /api/auth/me
   */
  public static async getMe(req: Request, res: Response): Promise<void> {
    const user = req.user!;

    const response: ApiResponse<{ user: IUserSafe; needsRoleSelection: boolean }> = {
      success: true,
      data: {
        user,
        needsRoleSelection: user.current_role === 'guest',
      },
    };

    res.status(200).json(response);
  }
}
