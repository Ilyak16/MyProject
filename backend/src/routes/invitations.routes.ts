import { Router } from 'express';
import { InvitationsController } from '../controllers/invitations.controller';
import { authenticate, requireStudent } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';

export const invitationsRouter = Router();

// Получение списка активных приглашений в курсы для учащегося (Задача 3.3)
invitationsRouter.get('/', authenticate, requireStudent, asyncHandler(InvitationsController.getInvitations));

// Принятие приглашения в курс (Задача 3.3)
invitationsRouter.post('/:id/accept', authenticate, requireStudent, asyncHandler(InvitationsController.acceptInvitation));

// Отклонение приглашения в курс
invitationsRouter.post('/:id/decline', authenticate, requireStudent, asyncHandler(InvitationsController.declineInvitation));
invitationsRouter.delete('/:id', authenticate, requireStudent, asyncHandler(InvitationsController.declineInvitation));
