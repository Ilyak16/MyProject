/* ================================================================
   Конфигурация Axios — HTTP-клиент для взаимодействия с Backend API
   Автоматическая подстановка JWT-токена и обработка ошибок
   ================================================================ */

import axios from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ======= Request interceptor — добавление JWT токена =======
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ======= Response interceptor — обработка ошибок =======
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;

      // 401 — токен истек или невалиден: перенаправление на вход
      if (status === 401) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        // Вместо прямого перенаправления бросаем ошибку
        // которую обработает компонент или store
      }

      // Возвращаем серверное сообщение об ошибке с HTTP-статусом
      const message = data?.message || 'Произошла ошибка на сервере';
      const apiErr = new Error(message) as Error & { status?: number };
      apiErr.status = status;
      return Promise.reject(apiErr);
    }

    if (error.request) {
      return Promise.reject(new Error('Сервер не отвечает. Проверьте подключение к сети'));
    }

    return Promise.reject(error);
  }
);

export default api;
