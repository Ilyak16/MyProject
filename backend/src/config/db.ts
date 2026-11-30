import mysql from 'mysql2/promise';
import { env } from './env';

// Создание пула соединений MySQL
export const db = mysql.createPool({
  host: env.DB.HOST,
  port: env.DB.PORT,
  user: env.DB.USER,
  password: env.DB.PASSWORD,
  database: env.DB.NAME,
  waitForConnections: true,
  connectionLimit: env.DB.CONNECTION_LIMIT,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  namedPlaceholders: true,
});

export const pool = db;

/**
 * Проверка подключения к базе данных.
 * Не крашит сервер, если БД ещё не поднята (так как база создается позже).
 */
export async function testConnection(): Promise<boolean> {
  try {
    const connection = await db.getConnection();
    console.log(`[MySQL] Успешное подключение к базе данных "${env.DB.NAME}" (${env.DB.HOST}:${env.DB.PORT})`);
    connection.release();
    return true;
  } catch (error: any) {
    console.warn(`[MySQL Warning] Не удалось подключиться к БД "${env.DB.NAME}": ${error.message}`);
    console.warn('[MySQL Warning] Сервер запущен, но операции с базой данных будут недоступны до запуска MySQL.');
    return false;
  }
}

export default db;
