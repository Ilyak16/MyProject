import { Request, Response } from 'express';
import { db } from '../config/db';
import { env } from '../config/env';

/**
 * Проверка жизнеспособности сервера и базы данных
 */
export async function getHealthStatus(_req: Request, res: Response): Promise<void> {
  let dbStatus = 'disconnected';
  let dbLatencyMs: number | null = null;

  try {
    const startTime = Date.now();
    await db.query('SELECT 1');
    dbLatencyMs = Date.now() - startTime;
    dbStatus = 'connected';
  } catch (error: any) {
    dbStatus = `error: ${error.message}`;
  }

  res.status(200).json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    database: {
      status: dbStatus,
      latency: dbLatencyMs !== null ? `${dbLatencyMs}ms` : null,
      host: env.DB.HOST,
      name: env.DB.NAME,
    },
  });
}
