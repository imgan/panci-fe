<!-- Layout utama CMS: sidebar menu, header profil & area konten -->
<script setup>
import { ElMessageBox } from 'element-plus';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { menuGroups, resources } from '@/config/resources';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const collapsed = ref(false);

const groups = computed(() =>
  menuGroups
    .map((g) => ({ ...g, items: g.items.filter((k) => auth.hasRole(resources[k].roles)).map((k) => ({ key: k, ...resources[k] })) }))
    .filter((g) => g.items.length),
);

const activeMenu = computed(() => (route.name === 'member-detail' ? '/members' : route.path));

async function logout() {
  await ElMessageBox.confirm('Keluar dari CMS?', 'Logout', { confirmButtonText: 'Keluar', cancelButtonText: 'Batal', type: 'warning' });
  auth.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <el-container class="layout">
    <el-aside :width="collapsed ? '72px' : '248px'" class="aside">
      <div class="brand">
        <div class="logo"><el-icon><Food /></el-icon></div>
        <div v-if="!collapsed">
          <strong>Pancious CMS</strong>
          <span>BitePoints · RasaClub</span>
        </div>
      </div>
      <el-scrollbar>
        <el-menu :default-active="activeMenu" :collapse="collapsed" router class="menu">
          <el-menu-item index="/">
            <el-icon><Odometer /></el-icon>
            <template #title>Dashboard</template>
          </el-menu-item>
          <el-menu-item-group v-for="g in groups" :key="g.title" :title="collapsed ? '' : g.title">
            <el-menu-item v-for="item in g.items" :key="item.key" :index="`/${item.key}`">
              <el-icon><component :is="item.icon" /></el-icon>
              <template #title>{{ item.title }}</template>
            </el-menu-item>
          </el-menu-item-group>
        </el-menu>
      </el-scrollbar>
    </el-aside>

    <el-container>
      <el-header class="header">
        <el-button text circle @click="collapsed = !collapsed">
          <el-icon size="20"><component :is="collapsed ? 'Expand' : 'Fold'" /></el-icon>
        </el-button>
        <div class="header-title">{{ route.meta.title }}</div>
        <el-dropdown trigger="click">
          <div class="user">
            <el-avatar size="small" class="avatar">{{ auth.admin?.name?.[0] ?? 'A' }}</el-avatar>
            <div class="user-info">
              <strong>{{ auth.admin?.name }}</strong>
              <span>{{ auth.admin?.role }}</span>
            </div>
            <el-icon><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item @click="router.push({ name: 'profile' })"><el-icon><User /></el-icon>Profil & Password</el-dropdown-item>
              <el-dropdown-item divided @click="logout"><el-icon><SwitchButton /></el-icon>Logout</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>
      <el-main class="main">
        <RouterView :key="route.fullPath.split('?')[0]" />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped lang="scss">
.layout { height: 100vh; }
.aside {
  background: #fff;
  border-right: 1px solid #e7eeff;
  display: flex;
  flex-direction: column;
  transition: width 0.2s;
  overflow: hidden;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 16px;
  border-bottom: 1px solid #e7eeff;
  white-space: nowrap;
  strong { display: block; color: var(--el-color-primary); font-size: 16px; }
  span { font-size: 11px; color: var(--pc-muted); }
}
.logo {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 20px;
  background: linear-gradient(135deg, #a33900, #cc4900);
}
.menu { border-right: none; }
.header {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #fff;
  border-bottom: 1px solid #e7eeff;
}
.header-title { flex: 1; font-weight: 600; }
.user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.avatar { background: var(--el-color-primary); }
.user-info {
  line-height: 1.2;
  strong { display: block; font-size: 13px; }
  span { font-size: 11px; color: var(--pc-muted); }
}
.main { background: var(--pc-surface); padding: 24px; }
</style>
