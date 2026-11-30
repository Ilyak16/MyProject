<script setup lang="ts">
/* ================================================================
   Задача 9.1: Навигация курса (CourseNavigationTabs)
   Вкладки: «Лента», «Задания», «Пользователи», «Оценки»
   ================================================================ */

export type CourseTabId = 'feed' | 'assignments' | 'people' | 'grades';

interface TabItem {
  id: CourseTabId;
  label: string;
  teacherOnly?: boolean;
}

const props = defineProps<{
  activeTab: CourseTabId;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', tab: CourseTabId): void;
}>();

const tabs: TabItem[] = [
  { id: 'feed', label: 'Лента' },
  { id: 'assignments', label: 'Задания' },
  { id: 'people', label: 'Пользователи' },
  { id: 'grades', label: 'Оценки', teacherOnly: true },
];

function selectTab(id: CourseTabId) {
  emit('update:activeTab', id);
}
</script>

<template>
  <nav class="course-tabs-nav" aria-label="Разделы курса">
    <div class="tabs-container">
      <template v-for="tab in tabs" :key="tab.id">
        <button
          v-if="!tab.teacherOnly || isTeacher"
          type="button"
          class="tab-btn"
          :class="{ 'tab-btn--active': activeTab === tab.id }"
          :id="`course-tab-${tab.id}`"
          @click="selectTab(tab.id)"
        >
          <span>{{ tab.label }}</span>
          <div v-if="activeTab === tab.id" class="tab-indicator" />
        </button>
      </template>
    </div>
  </nav>
</template>

<style scoped>
.course-tabs-nav {
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 24px;
}

.tabs-container {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}

.tabs-container::-webkit-scrollbar {
  display: none;
}

.tab-btn {
  position: relative;
  background: transparent;
  border: none;
  padding: 12px 20px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-secondary);
  cursor: pointer;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  transition: all var(--transition-fast);
  white-space: nowrap;
  font-family: inherit;
}

.tab-btn:hover {
  color: var(--color-text-primary);
  background: var(--color-surface);
}

.tab-btn--active {
  color: var(--color-primary);
  font-weight: 700;
}

.tab-indicator {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--color-primary);
  border-radius: 3px 3px 0 0;
  box-shadow: 0 0 8px rgba(79, 70, 229, 0.4);
}
</style>
