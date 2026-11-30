import { Router } from 'express';
import { CommentsController } from '../controllers/comments.controller';
import { authenticate, requireActiveRole } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';

export const commentsRouter = Router({ mergeParams: true });

// Удаление комментария (автор комментария или преподаватель курса)
commentsRouter.delete(
  '/:commentId',
  authenticate,
  requireActiveRole,
  asyncHandler(CommentsController.deleteComment)
);

commentsRouter.delete(
  '/:id',
  authenticate,
  requireActiveRole,
  asyncHandler(CommentsController.deleteComment)
);
