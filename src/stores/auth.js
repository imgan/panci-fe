import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { authApi } from '@/api';
import { tokenStorage } from '@/api/http';

// Store sesi admin (token, profil, hak akses berbasis permission role)
export const useAuthStore = defineStore('auth', () => {
  const token = ref(tokenStorage.get());
  const admin = ref(null);

  const isLoggedIn = computed(() => !!token.value);
  const role = computed(() => admin.value?.role);
  const isSuperAdmin = computed(() => !!role.value?.isSystem);
  // Cek permission resource:aksi; role sistem selalu boleh
  const can = (resource, action = 'view') => isSuperAdmin.value || (role.value?.permissions?.[resource] ?? []).includes(action);

  async function login(email, password) {
    const res = await authApi.login(email, password);
    token.value = res.data.token;
    admin.value = res.data.admin;
    tokenStorage.set(token.value);
  }

  async function fetchMe(force = false) {
    if (!token.value || (admin.value && !force)) return;
    admin.value = (await authApi.me()).data;
  }

  function logout() {
    token.value = null;
    admin.value = null;
    tokenStorage.clear();
  }

  return { token, admin, isLoggedIn, role, isSuperAdmin, can, login, fetchMe, logout };
});
