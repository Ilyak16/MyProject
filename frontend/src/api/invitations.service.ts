/* ================================================================
   Сервис приглашений в курсы — обертки над API /api/invitations/*
   Задача 8.2: Просмотр и принятие приглашений в курсы (Учащийся)
   ================================================================ */

import api from './index';
import type { ApiResponse, ICourseWithDetails, IInvitation } from '@/types';

export const invitationsService = {
  /**
   * Получение списка активных приглашений в курсы для учащегося
   * GET /api/invitations
   */
  async getInvitations(): Promise<IInvitation[]> {
    const { data } = await api.get<ApiResponse<IInvitation[]>>('/invitations');
    return data.data || [];
  },

  /**
   * Принятие приглашения в курс
   * POST /api/invitations/:id/accept
   */
  async acceptInvitation(invitationId: number): Promise<ICourseWithDetails> {
    const { data } = await api.post<ApiResponse<ICourseWithDetails>>(`/invitations/${invitationId}/accept`);
    return data.data!;
  },

  /**
   * Отклонение приглашения в курс
   * POST /api/invitations/:id/decline
   */
  async declineInvitation(invitationId: number): Promise<void> {
    await api.post<ApiResponse<null>>(`/invitations/${invitationId}/decline`);
  },
};
