<script setup lang="ts">
/* ================================================================
   Задача 7.2: Экран выбора роли
   Кнопки: «Я Преподаватель» (кораллово-розовый) и «Я Студент» (бирюзово-зеленый)
   ================================================================ */

import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import type { UserRole } from '@/types';

const router = useRouter();
const authStore = useAuthStore();

const selectedRole = ref<UserRole | null>(null);
const isSubmitting = ref(false);
const formError = ref('');

async function handleSelectRole(role: UserRole) {
  if (isSubmitting.value) return;

  selectedRole.value = role;
  isSubmitting.value = true;
  formError.value = '';

  try {
    await authStore.selectRole(role);
    router.push({ name: 'Home' });
  } catch (err: any) {
    formError.value = err.message || 'Ошибка выбора роли';
    selectedRole.value = null;
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="select-role-page">
    <!-- Фоновые декоративные элементы -->
    <div class="role-bg-decoration">
      <div class="bg-orb bg-orb--teacher"></div>
      <div class="bg-orb bg-orb--student"></div>
    </div>

    <div class="role-card animate-fade-in-up">
      <!-- Приветствие -->
      <div class="role-header">
        <div class="role-avatar">
          <span class="role-avatar-text">{{ authStore.userInitials }}</span>
        </div>
        <h1 class="role-title">Добро пожаловать, {{ authStore.userName }}!</h1>
        <p class="role-subtitle">Выберите тип аккаунта, чтобы начать работу</p>
      </div>

      <!-- Выбор роли -->
      <div class="role-options">
        <!-- Преподаватель -->
        <button
          id="select-role-teacher"
          class="role-option role-option--teacher"
          :class="{ 'role-option--selected': selectedRole === 'teacher', 'role-option--disabled': isSubmitting && selectedRole !== 'teacher' }"
          @click="handleSelectRole('teacher')"
          :disabled="isSubmitting"
        >
          <div class="role-option-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          </div>
          <span class="role-option-label">Я Преподаватель</span>
          <p class="role-option-desc">Создавайте курсы, публикуйте материалы, выдавайте задания и оценивайте работы учащихся</p>
          <div v-if="isSubmitting && selectedRole === 'teacher'" class="role-loading">
            <svg class="spinner" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
          </div>
        </button>

        <!-- Учащийся -->
        <button
          id="select-role-student"
          class="role-option role-option--student"
          :class="{ 'role-option--selected': selectedRole === 'student', 'role-option--disabled': isSubmitting && selectedRole !== 'student' }"
          @click="handleSelectRole('student')"
          :disabled="isSubmitting"
        >
          <div class="role-option-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
              <path d="M6 12v5c0 1.1 2.7 3 6 3s6-1.9 6-3v-5"/>
            </svg>
          </div>
          <span class="role-option-label">Я Студент</span>
          <p class="role-option-desc">Присоединяйтесь к курсам, изучайте материалы, сдавайте задания и отслеживайте свои оценки</p>
          <div v-if="isSubmitting && selectedRole === 'student'" class="role-loading">
            <svg class="spinner" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
          </div>
        </button>
      </div>

      <!-- Ошибка -->
      <Transition name="slide-fade">
        <div v-if="formError" class="role-error">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
          <span>{{ formError }}</span>
        </div>
      </Transition>

      <!-- Подсказка -->
      <p class="role-hint">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
        </svg>
        Роль можно изменить в любой момент через меню профиля
      </p>
    </div>
  </div>
</template>

<style scoped>
.select-role-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  padding: 20px;
  background: var(--color-background);
}

/* Фоновые декоративные орбы */
.role-bg-decoration {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.bg-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.12;
}

.bg-orb--teacher {
  width: 500px;
  height: 500px;
  background: var(--color-coral);
  top: -150px;
  left: -100px;
}

.bg-orb--student {
  width: 500px;
  height: 500px;
  background: var(--color-teal);
  bottom: -150px;
  right: -100px;
}

.dark .bg-orb--teacher { background: var(--color-neon-pink); opacity: 0.08; }
.dark .bg-orb--student { background: var(--color-neon-cyan); opacity: 0.08; }

/* Карточка выбора роли */
.role-card {
  width: 100%;
  max-width: 480px;
  background: var(--color-surface);
  border-radius: var(--radius-2xl);
  padding: 40px 36px;
  box-shadow: var(--shadow-modal);
  position: relative;
  z-index: 1;
  border: 1px solid var(--color-border);
}

/* Заголовок */
.role-header {
  text-align: center;
  margin-bottom: 32px;
}

.role-avatar {
  width: 64px;
  height: 64px;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, var(--color-primary), #6366f1);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.role-avatar-text {
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
}

.role-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-bottom: 6px;
}

.role-subtitle {
  font-size: 14px;
  color: var(--color-text-secondary);
}

/* Опции ролей */
.role-options {
  display: flex;
  gap: 16px;
  margin-bottom: 20px;
}

.role-option {
  flex: 1;
  padding: 24px 16px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  cursor: pointer;
  transition: all var(--transition-normal);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
  position: relative;
  overflow: hidden;
  font-family: inherit;
}

.role-option:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: var(--shadow-card-hover);
}

.role-option--teacher:hover:not(:disabled),
.role-option--teacher.role-option--selected {
  border-color: var(--color-coral);
  background: var(--color-coral-light);
}

.role-option--student:hover:not(:disabled),
.role-option--student.role-option--selected {
  border-color: var(--color-teal);
  background: var(--color-teal-light);
}

.role-option--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.role-option-icon {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
}

.role-option--teacher .role-option-icon {
  background: var(--color-coral-light);
  color: var(--color-coral);
}

.role-option--student .role-option-icon {
  background: var(--color-teal-light);
  color: var(--color-teal);
}

.dark .role-option--teacher .role-option-icon {
  background: rgba(255, 107, 107, 0.15);
  color: #ff6b6b;
}

.dark .role-option--student .role-option-icon {
  background: rgba(52, 211, 153, 0.15);
  color: #34d399;
}

.role-option-label {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-primary);
}

.role-option-desc {
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.role-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.8);
  border-radius: var(--radius-lg);
}

.dark .role-loading {
  background: rgba(26, 34, 52, 0.8);
}

/* Ошибка */
.role-error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: var(--color-coral-light);
  color: var(--color-coral);
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 16px;
}

/* Подсказка */
.role-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-muted);
  text-align: center;
}

/* Spinner */
.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Transitions */
.slide-fade-enter-active { transition: all 250ms ease-out; }
.slide-fade-leave-active { transition: all 200ms ease-in; }
.slide-fade-enter-from { opacity: 0; transform: translateY(-8px); }
.slide-fade-leave-to { opacity: 0; transform: translateY(-8px); }

@media (max-width: 480px) {
  .role-card {
    padding: 28px 20px;
  }

  .role-options {
    flex-direction: column;
  }
}
</style>
