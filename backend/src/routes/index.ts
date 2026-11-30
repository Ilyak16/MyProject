import { Router } from 'express';
import { healthRouter } from './health.routes';
import { fileRouter } from './file.routes';
import { authRouter } from './auth.routes';
import { coursesRouter } from './courses.routes';
import { invitationsRouter } from './invitations.routes';
import { assignmentsRouter } from './assignments.routes';
import { submissionsRouter } from './submissions.routes';
import { commentsRouter } from './comments.routes';

export const router = Router();

// Базовые роуты
router.use('/health', healthRouter);
router.use('/files', fileRouter);
router.use('/auth', authRouter);
router.use('/courses', coursesRouter);
router.use('/invitations', invitationsRouter);
router.use('/assignments', assignmentsRouter);
router.use('/submissions', submissionsRouter);
router.use('/comments', commentsRouter);
