/* ================================================================
   Сервис аутентификации — обертки над API-эндпоинтами /api/auth/*
   ================================================================ */

import api from './index';
import type { ApiResponse, IAuthResponse, IUserSafe, UserRole } from '@/types';

export const authService = {
  /**
   * Вход / регистрация по Email и паролю
   * POST /api/auth/login
   */
  async login(email: string, password: string, name?: string): Promise<IAuthResponse> {
    const { data } = await api.post<ApiResponse<IAuthResponse>>('/auth/login', {
      email,
      password,
      name,
    });
    return data.data!;
  },

  /**
   * Первый выбор роли (для пользователя со статусом 'guest')
   * POST /api/auth/select-role
   */
  async selectRole(role: UserRole): Promise<IAuthResponse> {
    const { data } = await api.post<ApiResponse<IAuthResponse>>('/auth/select-role', {
      role,
    });
    return data.data!;
  },

  /**
   * Переключение роли с подтверждением пароля
   * PATCH /api/auth/switch-role
   */
  async switchRole(password: string, targetRole?: UserRole): Promise<IAuthResponse> {
    const { data } = await api.patch<ApiResponse<IAuthResponse>>('/auth/switch-role', {
      password,
      targetRole,
    });
    return data.data!;
  },

  /**
   * Получение данных текущего пользователя
   * GET /api/auth/me
   */
  async getMe(): Promise<{ user: IUserSafe; needsRoleSelection: boolean }> {
    const { data } = await api.get<ApiResponse<{ user: IUserSafe; needsRoleSelection: boolean }>>('/auth/me');
    return data.data!;
  },
};
