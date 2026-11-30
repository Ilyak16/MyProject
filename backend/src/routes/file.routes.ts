import { Router } from 'express';
import { FileController } from '../controllers/file.controller';
import { uploadSingle, uploadMultiple } from '../middlewares/upload.middleware';
import { asyncHandler } from '../middlewares/errorHandler';

export const fileRouter = Router();

// Загрузка одиночного файла (поле "file")
fileRouter.post('/upload', uploadSingle('file'), asyncHandler(FileController.uploadSingle));

// Загрузка нескольких файлов (поле "files", до 10 файлов)
fileRouter.post('/upload-multiple', uploadMultiple('files', 10), asyncHandler(FileController.uploadMultiple));

// Получение информации о файле
fileRouter.get('/info/:filename', asyncHandler(FileController.getFileInfo));

// Скачивание / получение файла по имени (GET /api/files/:filename)
fileRouter.get('/:filename', asyncHandler(FileController.getFile));

// Удаление файла
fileRouter.delete('/:filename', asyncHandler(FileController.deleteFile));
