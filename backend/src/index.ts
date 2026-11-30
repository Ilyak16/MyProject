import { app } from './app';
import { env } from './config/env';
import { testConnection, db } from './config/db';

const server = app.listen(env.PORT, async () => {
  console.log(`=================================================`);
  console.log(`  🚀 Сервер запущен на http://localhost:${env.PORT}`);
  console.log(`  ⚙️  Режим работы: ${env.NODE_ENV}`);
  console.log(`  🌐 CORS разрешен для: ${env.CORS_ORIGIN.join(', ')}`);
  console.log(`  🩺 Проверка здоровья: http://localhost:${env.PORT}/api/health`);
  console.log(`=================================================`);

  // Проверка связи с базой данных
  await testConnection();
});

// Корректное завершение работы (Graceful Shutdown)
async function gracefulShutdown(signal: string) {
  console.log(`\nПолучен сигнал ${signal}. Завершение работы приложения...`);

  server.close(async () => {
    console.log('HTTP сервер остановлен.');
    try {
      await db.end();
      console.log('Пул подключений MySQL закрыт.');
    } catch (err) {
      console.error('Ошибка при закрытии пула MySQL:', err);
    }
    process.exit(0);
  });

  // Принудительное завершение через 10 секунд при зависании
  setTimeout(() => {
    console.error('Принудительное завершение процесса по таймауту.');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
