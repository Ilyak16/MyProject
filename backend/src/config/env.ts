import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Определение корневой папки бэкенда (где лежат .env и uploads)
const backendRoot = path.resolve(__dirname, '../../');
const envFilePath = fs.existsSync(path.resolve(process.cwd(), '.env'))
  ? path.resolve(process.cwd(), '.env')
  : path.resolve(backendRoot, '.env');

// Загрузка переменных окружения
dotenv.config({ path: envFilePath });

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : ['http://localhost:5173', 'http://localhost:3000'],
  DB: {
    HOST: process.env.DB_HOST || 'localhost',
    PORT: parseInt(process.env.DB_PORT || '3306', 10),
    USER: process.env.DB_USER || 'root',
    PASSWORD: process.env.DB_PASSWORD || '',
    NAME: process.env.DB_NAME || 'education_platform',
    CONNECTION_LIMIT: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  },
  UPLOAD: {
    DIR: process.env.UPLOAD_DIR || (fs.existsSync(path.resolve(process.cwd(), 'uploads')) ? path.resolve(process.cwd(), 'uploads') : path.resolve(backendRoot, 'uploads')),
    MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || String(50 * 1024 * 1024), 10), // 50 МБ по умолчанию
    URL_PREFIX: process.env.UPLOAD_URL_PREFIX || '/uploads',
  },
  JWT: {
    SECRET: process.env.JWT_SECRET || 'secret-jwt-education-platform-token-key-2026',
    EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  },
  IS_PROD: process.env.NODE_ENV === 'production',
  IS_DEV: process.env.NODE_ENV !== 'production',
};
