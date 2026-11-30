/* ================================================================
   Задача 7.1: Vue Router с Navigation Guards
   Блокировка доступа к курсам для роли «Гость»
   ================================================================ */

import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

// ======= Определение маршрутов =======
const routes: RouteRecordRaw[] = [
  // --- Публичные маршруты (без авторизации) ---
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/pages/LoginPage.vue'),
    meta: { requiresAuth: false, title: 'Вход в систему' },
  },
  {
    path: '/select-role',
    name: 'SelectRole',
    component: () => import('@/pages/SelectRolePage.vue'),
    meta: { requiresAuth: true, requiresGuest: true, title: 'Выбор роли' },
  },

  // --- Защищенные маршруты (требуют авторизации и активной роли) ---
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    meta: { requiresAuth: true, requiresActiveRole: true },
    children: [
      {
        path: '',
        name: 'Home',
        component: () => import('@/pages/HomePage.vue'),
        meta: { title: 'Мои Курсы' },
      },
      {
        path: 'courses',
        name: 'Courses',
        component: () => import('@/pages/HomePage.vue'),
        meta: { title: 'Мои Курсы' },
      },
      {
        path: 'courses/:id',
        name: 'CourseDetail',
        component: () => import('@/pages/CoursePage.vue'),
        meta: { title: 'Курс' },
      },
      {
        path: 'courses/:courseId/assignments/:assignmentId',
        name: 'AssignmentDetail',
        component: () => import('@/pages/AssignmentDetailPage.vue'),
        meta: { title: 'Задание' },
      },
      {
        path: 'assignments/:id',
        name: 'AssignmentView',
        component: () => import('@/pages/AssignmentDetailPage.vue'),
        meta: { title: 'Задание' },
      },
      // Заглушки для будущих блоков (8, 9, 10, 11)
      {
        path: 'feed',
        name: 'Feed',
        component: () => import('@/pages/PlaceholderPage.vue'),
        meta: { title: 'Лента' },
      },
      {
        path: 'assignments',
        name: 'Assignments',
        component: () => import('@/pages/PlaceholderPage.vue'),
        meta: { title: 'Задания' },
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('@/pages/PlaceholderPage.vue'),
        meta: { title: 'Пользователи' },
      },
    ],
  },

  // --- 404 ---
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/pages/NotFoundPage.vue'),
    meta: { title: 'Страница не найдена' },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition || { top: 0 };
  },
});

// ======= Navigation Guards =======
router.beforeEach((to) => {
  const authStore = useAuthStore();

  // Обновление заголовка страницы
  const title = to.meta.title;
  document.title = title ? `${title} — Класс` : 'Класс — Образовательная платформа';

  const requiresAuth = to.matched.some((r) => r.meta.requiresAuth);
  const requiresGuest = to.matched.some((r) => r.meta.requiresGuest);
  const requiresActiveRole = to.matched.some((r) => r.meta.requiresActiveRole);

  // 1. Проверка аутентификации для защищенных маршрутов
  if (requiresAuth && !authStore.isAuthenticated) {
    return { name: 'Login', query: { redirect: to.fullPath } };
  }

  // 2. Если пользователь авторизован и идет на страницу логина — перенаправляем
  if ((to.name === 'Login' || to.path === '/login') && authStore.isAuthenticated) {
    if (authStore.isGuest) {
      return { name: 'SelectRole' };
    }
    return { name: 'Home' };
  }

  // 3. Маршрут требует роли 'guest' (страница выбора роли)
  if (requiresGuest && !authStore.isGuest) {
    return { name: 'Home' };
  }

  // 4. Маршрут требует активной роли (teacher/student) — блокировка гостя
  if (requiresActiveRole && authStore.isGuest) {
    return { name: 'SelectRole' };
  }
});

export default router;
