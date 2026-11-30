import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env';
import { router } from './routes';
import { errorHandler } from './middlewares/errorHandler';
import { notFoundHandler } from './middlewares/notFoundHandler';

export const app: Application = express();

// Настройка CORS
app.use(
  cors({
    origin: (origin, callback) => {
      // Разрешаем запросы без origin (например, мобильные приложения, curl, postman)
      if (!origin) return callback(null, true);

      // Проверка на разрешенные источники или работу в режиме разработки
      if (env.IS_DEV || env.CORS_ORIGIN.includes(origin)) {
        return callback(null, true);
      }

      callback(new Error(`CORS блокировка: источник ${origin} не разрешен.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

// Парсинг JSON и URL-encoded данных
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Базовый информационный маршрут
app.get('/', (_req: Request, res: Response) => {
  res.json({
    name: 'Education Platform API',
    version: '1.0.0',
    status: 'running',
    docs: '/api/health',
  });
});

// Раздача статических учебных файлов из локального хранилища (/uploads)
app.use(
  env.UPLOAD.URL_PREFIX,
  express.static(env.UPLOAD.DIR, {
    dotfiles: 'ignore',
    index: false,
    maxAge: env.IS_PROD ? '7d' : 0,
  })
);

// Подключение основных API маршрутов
app.use('/api', router);

// Обработка несуществующих маршрутов (404)
app.use(notFoundHandler);

// Централизованная обработка ошибок (500, AppError, MySQL errors)
app.use(errorHandler);

export default app;
