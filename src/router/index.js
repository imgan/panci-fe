import { createRouter, createWebHistory } from 'vue-router';

import { canOpen, resources } from '@/config/resources';
import { useAuthStore } from '@/stores/auth';

// Route aplikasi + guard autentikasi & permission (meta.resource = key permission view)
const resourceRoutes = Object.entries(resources).map(([key, r]) => ({
  path: key,
  name: key,
  component: r.view ?? (() => import('@/views/CrudView.vue')),
  props: { resourceKey: key },
  meta: { title: r.title, resource: key },
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true, title: 'Login' } },
    // Lupa password admin: minta link via email → atur password baru dari link (?token=...)
    { path: '/lupa-password', name: 'forgot-password', component: () => import('@/views/ForgotPasswordView.vue'), meta: { public: true, title: 'Lupa Password' } },
    { path: '/atur-password', name: 'reset-password', component: () => import('@/views/ResetPasswordView.vue'), meta: { public: true, title: 'Atur Password Baru' } },
    {
      path: '/',
      component: () => import('@/layouts/AdminLayout.vue'),
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/DashboardView.vue'), meta: { title: 'Dashboard' } },
        ...resourceRoutes,
        { path: 'members/:id', name: 'member-detail', component: () => import('@/views/MemberDetailView.vue'), props: true, meta: { title: 'Detail Member', resource: 'members' } },
        { path: 'profile', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: { title: 'Profil' } },
      ],
    },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue'), meta: { public: true, title: 'Tidak Ditemukan' } },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (to.meta.public) return to.name === 'login' && auth.isLoggedIn ? { name: 'dashboard' } : true;
  if (!auth.isLoggedIn) return { name: 'login', query: { redirect: to.fullPath } };
  try {
    await auth.fetchMe();
  } catch {
    auth.logout();
    return { name: 'login' };
  }
  if (to.meta.resource && !canOpen(auth, to.meta.resource)) return { name: 'dashboard' };
  return true;
});

router.afterEach((to) => {
  document.title = `${to.meta.title ?? 'CMS'} · Pancious CMS`;
});

export default router;
