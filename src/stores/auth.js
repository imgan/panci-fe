import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { authApi } from '@/api';
import { tokenStorage } from '@/api/http';

// Store sesi admin (token, profil, hak akses)
export const useAuthStore = defineStore('auth', () => {
  const token = ref(tokenStorage.get());
  const admin = ref(null);

  const isLoggedIn = computed(() => !!token.value);
  const role = computed(() => admin.value?.role);
  const canWrite = computed(() => ['SUPER_ADMIN', 'ADMIN'].includes(role.value));
  const hasRole = (roles) => !roles?.length || roles.includes(role.value);

  async function login(email, password) {
    const res = await authApi.login(email, password);
    token.value = res.data.token;
    admin.value = res.data.admin;
    tokenStorage.set(token.value);
  }

  async function fetchMe() {
    if (!token.value || admin.value) return;
    admin.value = (await authApi.me()).data;
  }

  function logout() {
    token.value = null;
    admin.value = null;
    tokenStorage.clear();
  }

  return { token, admin, isLoggedIn, role, canWrite, hasRole, login, fetchMe, logout };
});
