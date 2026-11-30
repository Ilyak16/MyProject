import { Router } from 'express';
import { SubmissionsController } from '../controllers/submissions.controller';
import { authenticate, requireTeacher, requireActiveRole } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';

export const submissionsRouter = Router();

// Задача 5.3: Оценивание работы преподавателем (PATCH и PUT)
submissionsRouter.patch(
  '/:submissionId/grade',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.gradeSubmission)
);

submissionsRouter.patch(
  '/:id/grade',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.gradeSubmission)
);

submissionsRouter.put(
  '/:submissionId/grade',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.gradeSubmission)
);

submissionsRouter.put(
  '/:id/grade',
  authenticate,
  requireTeacher,
  asyncHandler(SubmissionsController.gradeSubmission)
);

// Просмотр решения по ID (преподаватель курса или автор-учащийся)
submissionsRouter.get(
  '/:submissionId',
  authenticate,
  requireActiveRole,
  asyncHandler(SubmissionsController.getSubmissionById)
);

submissionsRouter.get(
  '/:id',
  authenticate,
  requireActiveRole,
  asyncHandler(SubmissionsController.getSubmissionById)
);
