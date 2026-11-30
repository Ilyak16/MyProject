<script setup lang="ts">
/* ================================================================
   Задача 8.2: Панель уведомлений о приглашениях в курс (Учащийся)
   Отображение входящих приглашений от преподавателей
   с кнопками «Присоединиться» и «Отклонить»
   ================================================================ */

import { ref } from 'vue';
import { useInvitationsStore } from '@/stores/invitations';
import type { ICourseWithDetails, IInvitation } from '@/types';

const emit = defineEmits<{
  (e: 'joined', course: ICourseWithDetails): void;
  (e: 'toast', message: string, type: 'success' | 'info'): void;
}>();

const invitationsStore = useInvitationsStore();

const acceptingId = ref<number | null>(null);
const decliningId = ref<number | null>(null);
const isCollapsed = ref(false);

async function handleAccept(invitation: IInvitation) {
  if (acceptingId.value || decliningId.value) return;

  acceptingId.value = invitation.invitation_id;
  try {
    const course = await invitationsStore.acceptInvitation(invitation.invitation_id);
    emit('joined', course);
    emit('toast', `Вы успешно присоединились к курсу «${course.title}»!`, 'success');
  } catch (err: any) {
    emit('toast', err.message || 'Ошибка принятия приглашения', 'info');
  } finally {
    acceptingId.value = null;
  }
}

async function handleDecline(invitation: IInvitation) {
  if (acceptingId.value || decliningId.value) return;

  decliningId.value = invitation.invitation_id;
  try {
    await invitationsStore.declineInvitation(invitation.invitation_id);
    emit('toast', `Приглашение в курс «${invitation.course_title}» отклонено`, 'info');
  } catch (err: any) {
    emit('toast', err.message || 'Ошибка отклонения приглашения', 'info');
  } finally {
    decliningId.value = null;
  }
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}
</script>

<template>
  <Transition name="panel-slide">
    <section
      v-if="invitationsStore.hasInvitations"
      class="invitations-panel animate-fade-in"
      aria-label="Входящие приглашения в курсы"
    >
      <!-- Шапка панели приглашений -->
      <div class="panel-header">
        <div class="panel-title-group">
          <div class="panel-icon-wrap">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span class="notification-indicator"></span>
          </div>
          <div>
            <h2 class="panel-title">Приглашения в курсы</h2>
            <p class="panel-subtitle">
              Преподаватели пригласили вас присоединиться к учебным группам
            </p>
          </div>
        </div>

        <div class="panel-header-actions">
          <span class="invitations-counter-pill">
            {{ invitationsStore.invitationsCount }} {{ invitationsStore.invitationsCount === 1 ? 'приглашение' : 'приглашения' }}
          </span>
          <button
            class="btn-toggle-collapse"
            @click="isCollapsed = !isCollapsed"
            :title="isCollapsed ? 'Развернуть' : 'Свернуть'"
          >
            <svg
              class="chevron-icon"
              :class="{ 'chevron-icon--collapsed': isCollapsed }"
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="18 15 12 9 6 15"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- Список карточек приглашений -->
      <TransitionGroup
        v-if="!isCollapsed"
        name="invitation-card"
        tag="div"
        class="invitations-list"
      >
        <article
          v-for="invitation in invitationsStore.invitations"
          :key="invitation.invitation_id"
          class="invitation-item-card"
        >
          <!-- Левая часть: информация о курсе -->
          <div class="invitation-main-info">
            <div class="invitation-subject-row">
              <span class="invitation-subject-tag">{{ invitation.course_subject }}</span>
              <span class="invitation-date">{{ formatDate(invitation.invited_at) }}</span>
            </div>

            <h3 class="invitation-course-title">
              {{ invitation.course_title }}
            </h3>

            <p v-if="invitation.course_description" class="invitation-course-desc">
              {{ invitation.course_description }}
            </p>

            <div class="invitation-teacher-row">
              <div class="teacher-avatar-tiny">
                <span>{{ (invitation.teacher_name || 'ПР').substring(0, 2).toUpperCase() }}</span>
              </div>
              <span class="invitation-teacher-name">{{ invitation.teacher_name }}</span>
              <span class="invitation-teacher-email">({{ invitation.teacher_email }})</span>
            </div>
          </div>

          <!-- Правая часть: кнопки действий -->
          <div class="invitation-actions">
            <!-- Кнопка «Присоединиться» -->
            <button
              :id="`btn-accept-invitation-${invitation.invitation_id}`"
              class="btn-accept"
              :disabled="acceptingId === invitation.invitation_id || decliningId === invitation.invitation_id"
              @click="handleAccept(invitation)"
              title="Принять приглашение и вступить в курс"
            >
              <svg v-if="acceptingId === invitation.invitation_id" class="spinner" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              <span>{{ acceptingId === invitation.invitation_id ? 'Вступление...' : 'Присоединиться' }}</span>
            </button>

            <!-- Кнопка «Отклонить» -->
            <button
              :id="`btn-decline-invitation-${invitation.invitation_id}`"
              class="btn-decline"
              :disabled="acceptingId === invitation.invitation_id || decliningId === invitation.invitation_id"
              @click="handleDecline(invitation)"
              title="Отклонить приглашение"
            >
              <svg v-if="decliningId === invitation.invitation_id" class="spinner" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
              </svg>
              <svg v-else xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
              <span>Отклонить</span>
            </button>
          </div>
        </article>
      </TransitionGroup>
    </section>
  </Transition>
</template>

<style scoped>
.invitations-panel {
  background: var(--color-surface);
  border: 1.5px solid rgba(16, 185, 129, 0.35);
  border-radius: var(--radius-2xl);
  padding: 20px 24px;
  margin-bottom: 28px;
  box-shadow: 0 4px 18px rgba(16, 185, 129, 0.08);
  position: relative;
  overflow: hidden;
}

.invitations-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, var(--color-teal), var(--color-primary));
}

/* Шапка панели */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.panel-title-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.panel-icon-wrap {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-full);
  background: var(--color-teal-light);
  color: var(--color-teal);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.notification-indicator {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-coral);
  box-shadow: 0 0 0 2px var(--color-surface);
  animation: pulse-dot 1.8s infinite;
}

@keyframes pulse-dot {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.3); opacity: 0.8; }
}

.panel-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.panel-subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 2px 0 0 0;
}

.panel-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.invitations-counter-pill {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: var(--radius-full);
  background: var(--color-teal-light);
  color: var(--color-teal);
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.btn-toggle-collapse {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border);
  background: var(--color-background);
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-toggle-collapse:hover {
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.chevron-icon {
  transition: transform var(--transition-normal);
}

.chevron-icon--collapsed {
  transform: rotate(180deg);
}

/* Список приглашений */
.invitations-list {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Карточка отдельного приглашения */
.invitation-item-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 20px;
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  transition: all var(--transition-fast);
}

.invitation-item-card:hover {
  border-color: rgba(16, 185, 129, 0.4);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
}

.invitation-main-info {
  flex: 1;
}

.invitation-subject-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}

.invitation-subject-tag {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  background: rgba(16, 185, 129, 0.15);
  color: var(--color-teal);
}

.invitation-date {
  font-size: 11px;
  color: var(--color-text-muted);
}

.invitation-course-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 6px 0;
  line-height: 1.35;
}

.invitation-course-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.4;
  margin: 0 0 8px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.invitation-teacher-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.teacher-avatar-tiny {
  width: 22px;
  height: 22px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--color-primary), #6366f1);
  color: #ffffff;
  font-size: 9px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.invitation-teacher-name {
  font-weight: 600;
  color: var(--color-text-primary);
}

.invitation-teacher-email {
  color: var(--color-text-muted);
}

/* Кнопки действий */
.invitation-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.btn-accept {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border: none;
  border-radius: var(--radius-lg);
  background: var(--color-teal);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
  box-shadow: 0 3px 10px rgba(16, 185, 129, 0.25);
}

.btn-accept:hover:not(:disabled) {
  background: #059669;
  transform: translateY(-1px);
  box-shadow: 0 5px 14px rgba(16, 185, 129, 0.35);
}

.btn-decline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-decline:hover:not(:disabled) {
  background: var(--color-coral-light);
  border-color: rgba(255, 107, 107, 0.3);
  color: var(--color-coral);
}

.btn-accept:disabled,
.btn-decline:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Animations */
.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: all 300ms ease-out;
}

.panel-slide-enter-from,
.panel-slide-leave-to {
  opacity: 0;
  transform: translateY(-12px);
}

.invitation-card-enter-active,
.invitation-card-leave-active {
  transition: all 250ms ease;
}

.invitation-card-enter-from,
.invitation-card-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-8px);
}

@media (max-width: 768px) {
  .invitation-item-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .invitation-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
