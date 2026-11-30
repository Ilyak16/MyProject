/* ================================================================
   Задача 7.1: Auth Store (Pinia)
   Хранение токена, текущего пользователя и его активной роли
   ================================================================ */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { authService } from '@/api/auth.service';
import type { IUserSafe, UserRole } from '@/types';

export const useAuthStore = defineStore('auth', () => {
  // ======= State =======
  const token = ref<string | null>(localStorage.getItem('auth_token'));
  const user = ref<IUserSafe | null>(
    (() => {
      try {
        const stored = localStorage.getItem('auth_user');
        return stored ? JSON.parse(stored) : null;
      } catch {
        return null;
      }
    })()
  );
  const loading = ref(false);
  const error = ref<string | null>(null);
  const needsRoleSelection = ref(false);

  // ======= Getters =======
  const isAuthenticated = computed(() => !!token.value && !!user.value);
  const isGuest = computed(() => user.value?.current_role === 'guest');
  const isTeacher = computed(() => user.value?.current_role === 'teacher');
  const isStudent = computed(() => user.value?.current_role === 'student');
  const currentRole = computed(() => user.value?.current_role || 'guest');
  const userName = computed(() => user.value?.name || '');
  const userEmail = computed(() => user.value?.email || '');
  const userInitials = computed(() => {
    if (!user.value?.name) return '?';
    const parts = user.value.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  });

  // ======= Внутренние хелперы =======
  function _saveToStorage(t: string, u: IUserSafe) {
    localStorage.setItem('auth_token', t);
    localStorage.setItem('auth_user', JSON.stringify(u));
  }

  function _clearStorage() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  }

  // ======= Actions =======

  /**
   * Вход / регистрация по Email и паролю
   */
  async function login(email: string, password: string, name?: string) {
    loading.value = true;
    error.value = null;

    try {
      const result = await authService.login(email, password, name);
      token.value = result.token;
      user.value = result.user;
      needsRoleSelection.value = result.needsRoleSelection;
      _saveToStorage(result.token, result.user);
      return result;
    } catch (err: any) {
      error.value = err.message || 'Ошибка авторизации';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Первый выбор роли пользователем-гостем
   */
  async function selectRole(role: UserRole) {
    loading.value = true;
    error.value = null;

    try {
      const result = await authService.selectRole(role);
      token.value = result.token;
      user.value = result.user;
      needsRoleSelection.value = false;
      _saveToStorage(result.token, result.user);
      return result;
    } catch (err: any) {
      error.value = err.message || 'Ошибка выбора роли';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Переключение роли с подтверждением пароля (без выхода из аккаунта)
   */
  async function switchRole(password: string, targetRole?: UserRole) {
    loading.value = true;
    error.value = null;

    try {
      const result = await authService.switchRole(password, targetRole);
      token.value = result.token;
      user.value = result.user;
      _saveToStorage(result.token, result.user);
      return result;
    } catch (err: any) {
      error.value = err.message || 'Ошибка переключения роли';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Проверка текущей сессии и обновление данных пользователя
   */
  async function checkAuth() {
    if (!token.value) return false;

    loading.value = true;
    error.value = null;

    try {
      const result = await authService.getMe();
      user.value = result.user;
      needsRoleSelection.value = result.needsRoleSelection;
      localStorage.setItem('auth_user', JSON.stringify(result.user));
      return true;
    } catch {
      // Токен невалиден — выходим
      logout();
      return false;
    } finally {
      loading.value = false;
    }
  }

  /**
   * Выход из системы
   */
  function logout() {
    token.value = null;
    user.value = null;
    needsRoleSelection.value = false;
    error.value = null;
    _clearStorage();
  }

  /**
   * Очистка ошибки
   */
  function clearError() {
    error.value = null;
  }

  return {
    // State
    token,
    user,
    loading,
    error,
    needsRoleSelection,
    // Getters
    isAuthenticated,
    isGuest,
    isTeacher,
    isStudent,
    currentRole,
    userName,
    userEmail,
    userInitials,
    // Actions
    login,
    selectRole,
    switchRole,
    checkAuth,
    logout,
    clearError,
  };
});
