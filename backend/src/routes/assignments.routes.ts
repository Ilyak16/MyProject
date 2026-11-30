import { Router, Request, Response, NextFunction } from 'express';
import { AssignmentsController } from '../controllers/assignments.controller';
import { SubmissionsController } from '../controllers/submissions.controller';
import { CommentsController } from '../controllers/comments.controller';
import { authenticate, requireTeacher, requireStudent, requireActiveRole } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';
import { uploadMultiple, uploadSingle } from '../middlewares/upload.middleware';

export const assignmentsRouter = Router({ mergeParams: true });

/**
 * Middleware для опциональной загрузки нескольких файлов через multipart/form-data
 */
function optionalUploadMultiple(req: Request, res: Response, next: NextFunction) {
  if (req.is('multipart/form-data')) {
    return uploadMultiple('files', 10)(req, res, next);
  }
  next();
}

/**
 * Middleware для опциональной загрузки одного файла через multipart/form-data
 */
function optionalUploadSingle(req: Request, res: Response, next: NextFunction) {
  if (req.is('multipart/form-data')) {
    return uploadSingle('file')(req, res, next);
  }
  next();
}

// Задача 5.1: Создание учебного задания с файлами (только создатель-преподаватель)
assignmentsRouter.post(
  '/',
  authenticate,
  requireTeacher,
  optionalUploadMultiple,
  asyncHandler(AssignmentsController.createAssignment)
);

// Задача 5.1: Получение списка заданий курса
assignmentsRouter.get(
  '/',
  authenticate,
  requireActiveRole,
  asyncHandler(AssignmentsController.getCourseAssignments)
);

// Задача 5.2: Отправка решения задания учащимся (текст и/или файлы)
assignmentsRouter.post(
  '/:assignmentId/submit',
  authenticate,
  requireStudent,
  optionalUploadMultiple,
  asyncHandler(AssignmentsController.submitAssignment)
);
assignmentsRouter.post(
  '/:id/submit',
  authenticate,
  requireStudent,
  optionalUploadMultiple,
  asyncHandler(AssignmentsController.submitAssignment)
);

// Задача 5.3: Получение списка решений задания для преподавателя
assignmentsRouter.get(
  '/:assignmentId/submissions',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.getAssignmentSubmissions)
);
assignmentsRouter.get(
  '/:id/submissions',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.getAssignmentSubmissions)
);

// Задача 5.3: Оценивание конкретной работы (алиас внутри assignments)
assignmentsRouter.patch(
  '/:assignmentId/submissions/:submissionId/grade',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.gradeSubmission)
);
assignmentsRouter.patch(
  '/:id/submissions/:submissionId/grade',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.gradeSubmission)
);

// Просмотр своего решения учащимся (Задача 5.2, 5.3)
assignmentsRouter.get(
  '/:assignmentId/my-submission',
  authenticate,
  requireStudent,
  asyncHandler(AssignmentsController.getMySubmission)
);
assignmentsRouter.get(
  '/:id/my-submission',
  authenticate,
  requireStudent,
  asyncHandler(AssignmentsController.getMySubmission)
);

// Получение отдельного задания по ID
assignmentsRouter.get(
  '/:id',
  authenticate,
  requireActiveRole,
  asyncHandler(AssignmentsController.getAssignmentById)
);

// Редактирование задания преподавателем
assignmentsRouter.patch(
  '/:id',
  authenticate,
  requireTeacher,
  asyncHandler(AssignmentsController.updateAssignment)
);

// Удаление задания преподавателем
assignmentsRouter.delete(
  '/:id',
  authenticate,
  requireTeacher,
  asyncHandler(AssignmentsController.deleteAssignment)
);

// Задача 6.1: Получение комментариев к заданию (Преподаватель и Учащийся)
assignmentsRouter.get(
  '/:assignmentId/comments',
  authenticate,
  requireActiveRole,
  asyncHandler(CommentsController.getAssignmentComments)
);
assignmentsRouter.get(
  '/:id/comments',
  authenticate,
  requireActiveRole,
  asyncHandler(CommentsController.getAssignmentComments)
);

// Задача 6.1: Оставить комментарий к заданию с опциональным файлом
assignmentsRouter.post(
  '/:assignmentId/comments',
  authenticate,
  requireActiveRole,
  optionalUploadSingle,
  asyncHandler(CommentsController.createComment)
);
assignmentsRouter.post(
  '/:id/comments',
  authenticate,
  requireActiveRole,
  optionalUploadSingle,
  asyncHandler(CommentsController.createComment)
);

// Удаление комментария внутри задания (автор или преподаватель курса)
assignmentsRouter.delete(
  '/:assignmentId/comments/:commentId',
  authenticate,
  requireActiveRole,
  asyncHandler(CommentsController.deleteComment)
);
assignmentsRouter.delete(
  '/:id/comments/:commentId',
  authenticate,
  requireActiveRole,
  asyncHandler(CommentsController.deleteComment)
);
