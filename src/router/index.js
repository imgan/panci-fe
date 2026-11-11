import { createRouter, createWebHistory } from 'vue-router';

import { resources } from '@/config/resources';
import { useAuthStore } from '@/stores/auth';

// Route aplikasi + guard autentikasi & role
const resourceRoutes = Object.entries(resources).map(([key, r]) => ({
  path: key,
  name: key,
  component: () => import('@/views/CrudView.vue'),
  props: { resourceKey: key },
  meta: { title: r.title, roles: r.roles },
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true, title: 'Login' } },
    {
      path: '/',
      component: () => import('@/layouts/AdminLayout.vue'),
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/DashboardView.vue'), meta: { title: 'Dashboard' } },
        ...resourceRoutes,
        { path: 'members/:id', name: 'member-detail', component: () => import('@/views/MemberDetailView.vue'), props: true, meta: { title: 'Detail Member' } },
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
  if (!auth.hasRole(to.meta.roles)) return { name: 'dashboard' };
  return true;
});

router.afterEach((to) => {
  document.title = `${to.meta.title ?? 'CMS'} · Pancious CMS`;
});

export default router;
