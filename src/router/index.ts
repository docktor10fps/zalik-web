import { createRouter, createWebHistory } from 'vue-router'

import { setUnauthorizedHandler } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    auth?: boolean
    guest?: boolean
    // the bottom nav tab that stays highlighted on a nested screen
    tab?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/AuthView.vue'),
      props: { mode: 'login' },
      meta: { guest: true, title: 'Вхід' },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/AuthView.vue'),
      props: { mode: 'register' },
      meta: { guest: true, title: 'Реєстрація' },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      meta: { auth: true },
      children: [
        {
          path: '',
          name: 'home',
          component: () => import('@/views/HomeView.vue'),
          meta: { title: 'Головна' },
        },
        {
          path: 'workout/:id(\\d+)',
          name: 'workout',
          component: () => import('@/views/WorkoutView.vue'),
          props: true,
          meta: { title: 'Тренування', tab: 'home' },
        },
        {
          path: 'plans',
          name: 'plans',
          component: () => import('@/views/PlansView.vue'),
          meta: { title: 'Тренування' },
        },
        {
          path: 'plans/new',
          name: 'plan-create',
          component: () => import('@/views/PlanFormView.vue'),
          meta: { title: 'Нове тренування', tab: 'plans' },
        },
        {
          path: 'plans/:id(\\d+)',
          name: 'plan-edit',
          component: () => import('@/views/PlanFormView.vue'),
          props: true,
          meta: { title: 'Редагувати тренування', tab: 'plans' },
        },
        {
          path: 'plans/exercises',
          name: 'exercises',
          component: () => import('@/views/ExercisesView.vue'),
          meta: { title: 'Вправи', tab: 'plans' },
        },
        {
          path: 'plans/exercises/new',
          name: 'exercise-create',
          component: () => import('@/views/ExerciseFormView.vue'),
          meta: { title: 'Нова вправа', tab: 'plans' },
        },
        {
          path: 'plans/exercises/:id(\\d+)',
          name: 'exercise-edit',
          component: () => import('@/views/ExerciseFormView.vue'),
          props: true,
          meta: { title: 'Редагувати вправу', tab: 'plans' },
        },
        {
          path: 'history',
          name: 'history',
          component: () => import('@/views/HistoryView.vue'),
          meta: { title: 'Історія' },
        },
        {
          path: 'history/:id(\\d+)',
          name: 'history-workout',
          component: () => import('@/views/WorkoutView.vue'),
          // the same screen as a live workout, only its way back leads to the history
          props: (route) => ({ id: String(route.params.id), from: 'history' }),
          meta: { title: 'Тренування', tab: 'history' },
        },
        {
          path: 'friends',
          name: 'friends',
          component: () => import('@/views/FriendsView.vue'),
          meta: { title: 'Друзі' },
        },
        {
          path: 'friends/:id(\\d+)',
          name: 'friend',
          component: () => import('@/views/FriendView.vue'),
          props: true,
          meta: { title: 'Профіль друга', tab: 'friends' },
        },
        {
          path: 'profile',
          name: 'profile',
          component: () => import('@/views/ProfileView.vue'),
          meta: { title: 'Профіль' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  await auth.restore()

  if (to.meta.auth && !auth.isAuthenticated) return { name: 'login' }
  if (to.meta.guest && auth.isAuthenticated) return { name: 'home' }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Zalik` : 'Zalik'
})

setUnauthorizedHandler(() => {
  useAuthStore().forget()
  router.push({ name: 'login' })
})

export default router
