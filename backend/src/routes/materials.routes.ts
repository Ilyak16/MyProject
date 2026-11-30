import { Router, Request, Response, NextFunction } from 'express';
import { MaterialsController } from '../controllers/materials.controller';
import { authenticate, requireTeacher, requireActiveRole } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';
import { uploadMultiple } from '../middlewares/upload.middleware';

export const materialsRouter = Router({ mergeParams: true });

/**
 * Middleware для поддержки как multipart/form-data (загрузка файлов), так и application/json
 */
function optionalUploadMultiple(req: Request, res: Response, next: NextFunction) {
  if (req.is('multipart/form-data')) {
    return uploadMultiple('files', 10)(req, res, next);
  }
  next();
}

// Задача 4.1: Публикация объявлений и материалов со вложениями (только создатель-преподаватель)
materialsRouter.post(
  '/',
  authenticate,
  requireTeacher,
  optionalUploadMultiple,
  asyncHandler(MaterialsController.createMaterial)
);

// Задача 4.2: Получение ленты материалов курса в обратном хронологическом порядке
materialsRouter.get(
  '/',
  authenticate,
  requireActiveRole,
  asyncHandler(MaterialsController.getCourseMaterials)
);

// Получение отдельного материала по ID
materialsRouter.get(
  '/:id',
  authenticate,
  requireActiveRole,
  asyncHandler(MaterialsController.getMaterialById)
);

// Удаление учебного материала (только создатель-преподаватель)
materialsRouter.delete(
  '/:id',
  authenticate,
  requireTeacher,
  asyncHandler(MaterialsController.deleteMaterial)
);
