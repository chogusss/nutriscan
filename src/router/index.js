import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes = [
  {
    path: '/',
    name: 'welcome',
    component: () => import('@/views/WelcomeView.vue'),
    meta: { public: true },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, guestOnly: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/RegisterView.vue'),
    meta: { public: true, guestOnly: true },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('@/views/ForgotPasswordView.vue'),
    meta: { public: true, guestOnly: true },
  },
  {
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('@/views/ResetPasswordView.vue'),
    meta: { public: true },
  },
  {
    path: '/app',
    component: () => import('@/components/AppShell.vue'),
    meta: { requiresAuth: true },
    children: [
      { path: 'onboarding', name: 'onboarding', component: () => import('@/views/OnboardingView.vue') },
      { path: 'body-progress', name: 'body-progress', component: () => import('@/views/BodyProgressView.vue') },
      { path: 'meal-planner', name: 'meal-planner', component: () => import('@/views/MealPlannerView.vue') },
      { path: 'food-library', name: 'food-library', component: () => import('@/views/FoodLibraryView.vue') },
      { path: 'habits', name: 'habits', component: () => import('@/views/HabitsView.vue') },
      { path: 'assistant', name: 'nutrition-assistant', component: () => import('@/views/NutritionAssistantView.vue') },
      { path: 'health-calculator', name: 'health-calculator', component: () => import('@/views/HealthCalculatorView.vue') },
      { path: 'privacy', name: 'privacy-center', component: () => import('@/views/PrivacyCenterView.vue') },
      { path: '', name: 'dashboard', component: () => import('@/views/DashboardView.vue') },
      { path: 'scan', name: 'scan', component: () => import('@/views/ScanView.vue') },
      {
        path: 'scan/hasil/:id',
        name: 'scan-result',
        component: () => import('@/views/ScanResultView.vue'),
        props: true,
      },
      { path: 'diary', name: 'diary', component: () => import('@/views/DiaryView.vue') },
      { path: 'water', name: 'water', component: () => import('@/views/WaterView.vue') },
      { path: 'report', name: 'report', component: () => import('@/views/ReportView.vue') },
      { path: 'goals', name: 'nutrition-goals', component: () => import('@/views/NutritionGoalsView.vue') },
      { path: 'profile', name: 'profile', component: () => import('@/views/ProfileView.vue') },
      { path: 'settings', name: 'settings', component: () => import('@/views/SettingsView.vue') },
    ],
  },
  {
    path: '/admin',
    component: () => import('@/components/AdminShell.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
    children: [
      { path: '', name: 'admin-dashboard', component: () => import('@/views/admin/AdminDashboardView.vue') },
      { path: 'users', name: 'admin-users', component: () => import('@/views/admin/AdminUsersView.vue') },
      { path: 'logs', name: 'admin-logs', component: () => import('@/views/admin/AdminLogsView.vue') },
      { path: 'ai', name: 'admin-ai', component: () => import('@/views/admin/AdminAiView.vue') },
      { path: 'notifications', name: 'admin-notifications', component: () => import('@/views/admin/AdminNotificationsView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/app' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.ready) await auth.init()

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.requiresAdmin && !auth.isAdmin) {
    return { name: 'dashboard' }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'dashboard' }
  }

  return true
})

export default router
