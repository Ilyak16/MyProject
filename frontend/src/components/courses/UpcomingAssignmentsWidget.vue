<script setup lang="ts">
/* ================================================================
   Задача 9.1: Виджет предстоящих заданий (UpcomingAssignmentsWidget)
   Правый инфо-виджет на десктопе со списком дедлайнов и ссылкой
   «Посмотреть все» (переход на вкладку «Задания»).
   ================================================================ */

import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { IUpcomingAssignment } from '@/types';

const props = defineProps<{
  assignments?: IUpcomingAssignment[];
  courseId: number;
}>();

const emit = defineEmits<{
  (e: 'view-all'): void;
}>();

const router = useRouter();

function openAssignment(assignmentId: number) {
  router.push({
    name: 'AssignmentDetail',
    params: { courseId: props.courseId, assignmentId },
  });
}

// Форматирование даты дедлайна
function formatDeadline(isoString: string | null): string {
  if (!isoString) return 'Без срока сдачи';

  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;

    return d.toLocaleDateString('ru-RU', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

const upcomingList = computed(() => {
  return props.assignments || [];
});

const hasUpcoming = computed(() => {
  return upcomingList.value.length > 0;
});
</script>

<template>
  <aside class="upcoming-widget-card" aria-label="Предстоящие задания">
    <div class="widget-header">
      <div class="widget-title-group">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="widget-icon">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <h3 class="widget-title">Предстоящие</h3>
      </div>
    </div>

    <div class="widget-body">
      <!-- Есть предстоящие задания -->
      <div v-if="hasUpcoming" class="assignments-mini-list">
        <div
          v-for="item in upcomingList"
          :key="item.id"
          class="assignment-mini-item"
          @click="openAssignment(item.id)"
        >
          <div class="mini-item-indicator"></div>
          <div class="mini-item-details">
            <h4 class="mini-item-title" :title="item.title">{{ item.title }}</h4>
            <span class="mini-item-deadline">
              Срок: {{ formatDeadline(item.deadline) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Нет предстоящих заданий -->
      <div v-else class="empty-upcoming-box">
        <p class="empty-text">Сроков сдачи на этой неделе нет</p>
      </div>
    </div>

    <div class="widget-footer">
      <button
        type="button"
        id="btn-view-all-assignments"
        class="btn-view-all"
        @click="emit('view-all')"
      >
        <span>Посмотреть все</span>
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.upcoming-widget-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 18px 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.widget-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.widget-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.widget-icon {
  color: var(--color-primary);
}

.widget-title {
  font-size: 15px;
  font-weight: 700;
  margin: 0;
  color: var(--color-text-primary);
}

.widget-body {
  min-height: 48px;
}

/* Список мини-заданий */
.assignments-mini-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.assignment-mini-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-md);
  cursor: pointer;
  background: var(--color-surface-variant);
  transition: all var(--transition-fast);
}

.assignment-mini-item:hover {
  background: var(--color-surface-hover);
  transform: translateX(2px);
}

.mini-item-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-primary);
  margin-top: 6px;
  flex-shrink: 0;
}

.mini-item-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mini-item-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-primary);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-item-deadline {
  font-size: 11px;
  color: var(--color-text-secondary);
}

/* Пустое состояние */
.empty-upcoming-box {
  padding: 10px 0;
}

.empty-text {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 0;
  line-height: 1.4;
}

/* Подвал */
.widget-footer {
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid var(--color-border);
  padding-top: 10px;
}

.btn-view-all {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: none;
  color: var(--color-primary);
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
  transition: all var(--transition-fast);
}

.btn-view-all:hover {
  background: rgba(79, 70, 229, 0.08);
}
</style>
