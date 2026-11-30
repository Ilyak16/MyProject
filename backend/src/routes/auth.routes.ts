import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';

export const authRouter = Router();

// Задача 2.1: Вход / Регистрация по Email и Паролю
authRouter.post('/login', asyncHandler(AuthController.login));

// Задача 2.2: Выбор роли Гостем
authRouter.post('/select-role', authenticate, asyncHandler(AuthController.selectRole));

// Задача 2.2 + Спец. требование: Переключение роли с проверкой пароля
authRouter.patch('/switch-role', authenticate, asyncHandler(AuthController.switchRole));

// Получение профиля текущего пользователя
authRouter.get('/me', authenticate, asyncHandler(AuthController.getMe));
