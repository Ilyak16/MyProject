<script setup lang="ts">
/* ================================================================
   Задача 9.2: Вкладка «Пользователи» (CoursePeopleTab)
   - Список преподавателей курса
   - Карточка с уникальным кодом курса и кнопкой копирования
   - Список учащихся с фильтрами («Все», «Зачислены», «Приглашены»)
   - Кнопка «Добавить учащегося» и модальное окно приглашения по Email
   - Возможность исключения учащегося / отзыва приглашения
   ================================================================ */

import { ref, computed, onMounted, watch } from 'vue';
import { useCourseMembersStore } from '@/stores/courseMembers';
import type { ICourseWithDetails, ICourseMemberWithDetails, IInviteResult } from '@/types';
import InviteStudentModal from '@/components/modals/InviteStudentModal.vue';

const props = defineProps<{
  course: ICourseWithDetails;
  isTeacher?: boolean;
}>();

const emit = defineEmits<{
  (e: 'toast', message: string, type: 'success' | 'error' | 'info'): void;
}>();

const membersStore = useCourseMembersStore();

// Состояния вкладки
const searchQuery = ref('');
const activeFilter = ref<'all' | 'joined' | 'invited'>('all');
const isCodeCopied = ref(false);
const memberToRemove = ref<ICourseMemberWithDetails | null>(null);
const isDeleting = ref(false);

onMounted(() => {
  membersStore.fetchMembers(props.course.id);
});

watch(
  () => props.course.id,
  (newId) => {
    if (newId) {
      membersStore.fetchMembers(newId);
    }
  }
);

// Инициалы для аватарок
function getInitials(name?: string, email?: string): string {
  const target = name || email || 'Ученик';
  const parts = target.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return target.substring(0, 2).toUpperCase();
}

// Форматирование даты вступления/приглашения
function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return 'Недавно';
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return 'Недавно';
  }
}

// Отфильтрованные учащиеся (поиск + статус)
const filteredStudents = computed(() => {
  let list = membersStore.members;

  // Фильтр по статусу
  if (activeFilter.value === 'joined') {
    list = list.filter((m) => m.status === 'joined');
  } else if (activeFilter.value === 'invited') {
    list = list.filter((m) => m.status === 'invited');
  }

  // Фильтр по поисковой строке
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter((m) => {
      const nameMatch = (m.name || '').toLowerCase().includes(q);
      const emailMatch = (m.email || '').toLowerCase().includes(q);
      return nameMatch || emailMatch;
    });
  }

  return list;
});

// Копирование кода доступа курса
async function copyJoinCode() {
  if (!props.course.join_code) return;

  try {
    await navigator.clipboard.writeText(props.course.join_code);
    isCodeCopied.value = true;
    emit('toast', `Код курса ${props.course.join_code} скопирован в буфер`, 'success');
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  } catch {
    const input = document.createElement('input');
    input.value = props.course.join_code;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    isCodeCopied.value = true;
    emit('toast', `Код курса ${props.course.join_code} скопирован`, 'success');
    setTimeout(() => {
      isCodeCopied.value = false;
    }, 2500);
  }
}

// Обработка успешного приглашения
function handleStudentInvited(result: IInviteResult) {
  emit('toast', `Приглашение для ${result.studentEmail} успешно отправлено!`, 'success');
}

// Исключение учащегося / отмена приглашения
function confirmRemoveMember(member: ICourseMemberWithDetails) {
  memberToRemove.value = member;
}

async function handleRemoveMember() {
  if (!memberToRemove.value || isDeleting.value) return;

  isDeleting.value = true;
  const member = memberToRemove.value;

  try {
    await membersStore.removeMember(props.course.id, member.student_id);
    const msg = member.status === 'invited'
      ? `Приглашение для ${member.name || member.email} отменено`
      : `Учащийся ${member.name} исключен из курса`;
    emit('toast', msg, 'info');
    memberToRemove.value = null;
  } catch (err: any) {
    emit('toast', err.message || 'Ошибка исключения учащегося', 'error');
  } finally {
    isDeleting.value = false;
  }
}
</script>

<template>
  <div class="people-tab animate-fade-in">
    <!-- КАРТОЧКА УНИКАЛЬНОГО КОДА КУРСА (для Преподавателя и Учащихся) -->
    <div id="people-course-code-card" class="course-code-banner">
      <div class="code-banner-icon">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      </div>

      <div class="code-banner-info">
        <div class="code-banner-title-row">
          <span class="code-banner-title">Код доступа к курсу</span>
          <span class="code-banner-badge">{{ course.join_code }}</span>
        </div>
        <p class="code-banner-desc">
          Передайте этот уникальный 7-значный код учащимся — они смогут ввести его в модальном окне «Присоединиться к курсу» на главной странице для мгновенного зачисления.
        </p>
      </div>

      <div class="code-banner-actions">
        <button
          type="button"
          id="btn-copy-people-code"
          class="btn-copy-code"
          :class="{ 'btn-copy-code--copied': isCodeCopied }"
          @click="copyJoinCode"
        >
          <svg v-if="isCodeCopied" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          <span>{{ isCodeCopied ? 'Скопировано!' : 'Скопировать код' }}</span>
        </button>
      </div>
    </div>

    <!-- 1. СЕКЦИЯ: ПРЕПОДАВАТЕЛИ -->
    <section class="people-section" aria-labelledby="heading-teachers">
      <div class="section-header">
        <div class="section-title-group">
          <h2 id="heading-teachers" class="section-title">
            Преподаватели
          </h2>
          <span class="count-pill">1</span>
        </div>
      </div>

      <div class="teacher-list">
        <div class="person-card teacher-card">
          <div class="person-avatar avatar--teacher">
            {{ getInitials(course.teacher_name, course.teacher_email) }}
          </div>
          <div class="person-meta">
            <div class="person-name-row">
              <span class="person-name">{{ course.teacher_name || 'Преподаватель курса' }}</span>
              <span class="role-badge role-badge--teacher">Преподаватель</span>
            </div>
            <span class="person-email">{{ course.teacher_email || 'teacher@edu.local' }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. СЕКЦИЯ: УЧАЩИЕСЯ -->
    <section class="people-section" aria-labelledby="heading-students">
      <div class="section-header">
        <div class="section-title-group">
          <h2 id="heading-students" class="section-title">
            Учащиеся
          </h2>
          <span class="count-pill">{{ membersStore.totalCount }}</span>
        </div>

        <!-- Кнопка «Добавить учащегося» для преподавателя -->
        <button
          v-if="isTeacher"
          id="btn-open-invite-modal"
          type="button"
          class="btn-add-student"
          @click="membersStore.openInviteModal"
          title="Пригласить учащегося по Email"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Добавить учащегося</span>
        </button>
      </div>

      <!-- Фильтры и поиск по учащимся -->
      <div class="students-filter-bar">
        <!-- Поиск -->
        <div class="search-input-wrap">
          <svg class="search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            v-model="searchQuery"
            type="text"
            class="search-input"
            placeholder="Поиск учащегося по имени или email..."
          />
          <button
            v-if="searchQuery"
            type="button"
            class="btn-clear-search"
            @click="searchQuery = ''"
          >
            ×
          </button>
        </div>

        <!-- Переключатель категорий статуса -->
        <div class="filter-chips">
          <button
            type="button"
            class="filter-chip"
            :class="{ 'filter-chip--active': activeFilter === 'all' }"
            @click="activeFilter = 'all'"
          >
            Все ({{ membersStore.totalCount }})
          </button>
          <button
            type="button"
            class="filter-chip"
            :class="{ 'filter-chip--active': activeFilter === 'joined' }"
            @click="activeFilter = 'joined'"
          >
            Зачислены ({{ membersStore.joinedCount }})
          </button>
          <button
            v-if="membersStore.invitedCount > 0"
            type="button"
            class="filter-chip"
            :class="{ 'filter-chip--active': activeFilter === 'invited' }"
            @click="activeFilter = 'invited'"
          >
            Приглашены ({{ membersStore.invitedCount }})
          </button>
        </div>
      </div>

      <!-- СОСТОЯНИЕ ЗАГРУЗКИ (SKELETONS) -->
      <div v-if="membersStore.loading && membersStore.members.length === 0" class="students-list">
        <div v-for="i in 3" :key="i" class="person-card-skeleton animate-pulse">
          <div class="skeleton-avatar"></div>
          <div class="skeleton-meta">
            <div class="skeleton-line line-name"></div>
            <div class="skeleton-line line-email"></div>
          </div>
        </div>
      </div>

      <!-- ПУСТОЙ СПИСОК УЧАЩИХСЯ -->
      <div v-else-if="filteredStudents.length === 0" class="empty-students-card">
        <div class="empty-icon-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <line x1="23" y1="11" x2="17" y2="11"/>
          </svg>
        </div>
        <h3 class="empty-title">
          {{ searchQuery ? 'Ничего не найдено' : 'В этом курсе пока нет учащихся' }}
        </h3>
        <p class="empty-desc">
          {{ searchQuery
            ? 'Попробуйте изменить поисковый запрос или сбросить фильтры.'
            : (isTeacher
              ? 'Нажмите «Добавить учащегося», чтобы отправить приглашение по Email, или поделитесь кодом курса.'
              : 'В курс пока никто не зачислен.')
          }}
        </p>
        <button
          v-if="isTeacher && !searchQuery"
          type="button"
          class="btn-empty-invite"
          @click="membersStore.openInviteModal"
        >
          Пригласить первого учащегося
        </button>
      </div>

      <!-- СПИСОК УЧАЩИХСЯ -->
      <div v-else class="students-list">
        <div
          v-for="student in filteredStudents"
          :key="student.id"
          class="person-card student-card animate-fade-in-up"
          :class="{ 'student-card--invited': student.status === 'invited' }"
          :id="`student-item-${student.student_id}`"
        >
          <!-- Аватарка студента -->
          <div
            class="person-avatar"
            :class="student.status === 'invited' ? 'avatar--invited' : 'avatar--student'"
          >
            {{ getInitials(student.name, student.email) }}
          </div>

          <!-- Метаданные -->
          <div class="person-meta">
            <div class="person-name-row">
              <span class="person-name">{{ student.name }}</span>

              <!-- Бейдж статуса -->
              <span
                v-if="student.status === 'joined'"
                class="status-badge status-badge--joined"
                title="Учащийся принял приглашение и зачислен в курс"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>Зачислен</span>
              </span>

              <span
                v-else
                class="status-badge status-badge--invited"
                title="Приглашение отправлено, ожидается подтверждение учащегося"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
                <span>Приглашение отправлено</span>
              </span>
            </div>

            <div class="person-sub-row">
              <span class="person-email">{{ student.email }}</span>
              <span class="dot-separator">•</span>
              <span class="person-date">
                {{ student.status === 'invited' ? 'Отправлено ' : 'Зачислен ' }}{{ formatDate(student.joined_at) }}
              </span>
            </div>
          </div>

          <!-- Действия для преподавателя (Удалить / Отменить) -->
          <div v-if="isTeacher" class="person-actions">
            <button
              type="button"
              :id="`btn-remove-member-${student.student_id}`"
              class="btn-remove-person"
              :title="student.status === 'invited' ? 'Отменить приглашение' : 'Исключить из курса'"
              @click="confirmRemoveMember(student)"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- МОДАЛЬНОЕ ОКНО «ДОБАВИТЬ УЧАЩЕГОСЯ» -->
    <InviteStudentModal
      :is-open="membersStore.isInviteModalOpen"
      :course-id="course.id"
      :course-title="course.title"
      :join-code="course.join_code"
      @close="membersStore.closeInviteModal"
      @invited="handleStudentInvited"
    />

    <!-- ДИАЛОГ ПОДТВЕРЖДЕНИЯ ИСКЛЮЧЕНИЯ УЧАЩЕГОСЯ -->
    <Transition name="modal-fade">
      <div
        v-if="memberToRemove"
        class="modal-backdrop"
        @click="memberToRemove = null"
      >
        <div class="confirm-card animate-scale-in" @click.stop>
          <div class="confirm-icon-box">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <h3 class="confirm-title">
            {{ memberToRemove.status === 'invited' ? 'Отменить приглашение?' : 'Исключить учащегося?' }}
          </h3>
          <p class="confirm-desc">
            Вы уверены, что хотите {{ memberToRemove.status === 'invited' ? 'отозвать приглашение для' : 'исключить из курса' }}
            <strong>{{ memberToRemove.name }}</strong> ({{ memberToRemove.email }})?
          </p>
          <div class="confirm-actions">
            <button
              type="button"
              class="btn-cancel-dialog"
              @click="memberToRemove = null"
              :disabled="isDeleting"
            >
              Отмена
            </button>
            <button
              type="button"
              class="btn-confirm-delete"
              @click="handleRemoveMember"
              :disabled="isDeleting"
            >
              <span>{{ isDeleting ? 'Выполняется...' : 'Да, подтвердить' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.people-tab {
  display: flex;
  flex-direction: column;
  gap: 32px;
  max-width: 900px;
  margin: 0 auto;
}

/* Карточка кода доступа курса */
.course-code-banner {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 20px 24px;
  display: flex;
  align-items: center;
  gap: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  flex-wrap: wrap;
}

.code-banner-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-xl);
  background: rgba(79, 70, 229, 0.12);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.code-banner-info {
  flex: 1;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.code-banner-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.code-banner-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.code-banner-badge {
  font-size: 14px;
  font-weight: 800;
  font-family: monospace;
  letter-spacing: 1.5px;
  background: rgba(79, 70, 229, 0.12);
  color: var(--color-primary);
  padding: 3px 10px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(79, 70, 229, 0.25);
}

.code-banner-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.45;
  margin: 0;
}

.btn-copy-code {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: var(--radius-lg);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.btn-copy-code:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
  background: var(--color-surface);
}

.btn-copy-code--copied {
  background: #10b981 !important;
  color: #ffffff !important;
  border-color: #10b981 !important;
}

/* Секции */
.people-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 2px solid var(--color-primary);
  padding-bottom: 12px;
  flex-wrap: wrap;
  gap: 12px;
}

.section-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -0.4px;
}

.count-pill {
  font-size: 13px;
  font-weight: 700;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  padding: 2px 10px;
  border-radius: var(--radius-full);
}

.btn-add-student {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: var(--radius-lg);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
  box-shadow: 0 2px 8px rgba(79, 70, 229, 0.3);
}

.btn-add-student:hover {
  background: var(--color-primary-hover);
  transform: translateY(-1px);
}

/* Фильтры учащихся */
.students-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 240px;
}

.search-icon {
  position: absolute;
  left: 12px;
  color: var(--color-text-secondary);
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 8px 32px 8px 36px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 13px;
  font-family: inherit;
  outline: none;
  transition: all var(--transition-fast);
}

.search-input:focus {
  border-color: var(--color-primary);
}

.btn-clear-search {
  position: absolute;
  right: 10px;
  background: transparent;
  border: none;
  font-size: 16px;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.filter-chips {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-chip {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: all var(--transition-fast);
}

.filter-chip:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.filter-chip--active {
  background: var(--color-primary);
  color: #ffffff;
  border-color: var(--color-primary);
}

.filter-chip--active:hover {
  background: var(--color-primary-hover);
  color: #ffffff;
}

/* Карточки людей */
.teacher-list,
.students-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.person-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 12px 18px;
  display: flex;
  align-items: center;
  gap: 16px;
  transition: all var(--transition-fast);
}

.person-card:hover {
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
}

.student-card--invited {
  opacity: 0.9;
  border-style: dashed;
}

.person-avatar {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
  color: #ffffff;
  flex-shrink: 0;
}

.avatar--teacher {
  background: linear-gradient(135deg, #f25c5c, #ec4899);
}

.avatar--student {
  background: linear-gradient(135deg, #3b82f6, #06b6d4);
}

.avatar--invited {
  background: linear-gradient(135deg, #f59e0b, #d97706);
}

.person-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.person-name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.person-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-primary);
}

.role-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: var(--radius-full);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.role-badge--teacher {
  background: rgba(242, 92, 92, 0.15);
  color: #f25c5c;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--radius-full);
}

.status-badge--joined {
  background: rgba(16, 185, 129, 0.15);
  color: #059669;
}

.status-badge--invited {
  background: rgba(245, 158, 11, 0.15);
  color: #d97706;
}

.person-sub-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.dot-separator {
  opacity: 0.5;
}

.person-actions {
  display: flex;
  align-items: center;
}

.btn-remove-person {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 6px;
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}

.btn-remove-person:hover {
  color: var(--color-danger);
  background: rgba(239, 68, 68, 0.1);
}

/* Пустой список учащихся */
.empty-students-card {
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-xl);
  padding: 40px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon-wrap {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-full);
  background: var(--color-surface-variant);
  color: var(--color-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
}

.empty-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 6px 0;
}

.empty-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  max-width: 440px;
  line-height: 1.45;
  margin: 0 0 16px 0;
}

.btn-empty-invite {
  background: var(--color-primary);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 18px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
}

/* Skeletons */
.person-card-skeleton {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 12px 18px;
  display: flex;
  align-items: center;
  gap: 16px;
}

.skeleton-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--color-surface-variant);
}

.skeleton-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.skeleton-line {
  height: 12px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-variant);
}

.line-name {
  width: 30%;
}

.line-email {
  width: 45%;
}

/* Диалог подтверждения */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: blur(4px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.confirm-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 28px;
  width: 100%;
  max-width: 440px;
  text-align: center;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
}

.confirm-icon-box {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-full);
  background: rgba(239, 68, 68, 0.1);
  color: var(--color-danger);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 14px;
}

.confirm-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 8px 0;
}

.confirm-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin: 0 0 20px 0;
}

.confirm-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.btn-cancel-dialog {
  background: var(--color-surface-variant);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  padding: 8px 18px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
}

.btn-confirm-delete {
  background: var(--color-danger);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 20px;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: inherit;
  transition: opacity var(--transition-fast);
}

.btn-confirm-delete:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* Анимации */
.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
