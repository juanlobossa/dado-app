<template>
  <div class="min-h-screen flex bg-slate-50 dark:bg-slate-900">
    <!-- Sidebar -->
    <aside
      class="bg-parchment-50 dark:bg-brand-800 border-r border-brand-200 dark:border-brand-700 flex flex-col transition-all text-brand-900 dark:text-parchment-100"
      :class="ui.sidebarOpen ? 'w-64' : 'w-20'"
    >
      <div class="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-700">
        <div class="flex items-center gap-2 overflow-hidden">
          <img src="/logo-mascot.png" alt="La Posada del Dado" class="w-10 h-10 shrink-0 object-contain" @error="$event.target.src='/logo-mascot.svg'" />
          <span v-if="ui.sidebarOpen" class="font-display text-base leading-tight whitespace-nowrap">
            La Posada<br/><span class="text-brand-300">del Dado</span>
          </span>
        </div>
        <button class="btn-ghost p-2" @click="ui.toggleSidebar()" title="Alternar menú">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/></svg>
        </button>
      </div>

      <nav class="flex-1 p-3 space-y-1 overflow-y-auto">
        <!-- CLIENT -->
        <template v-if="auth.isClient">
          <NavLink to="/reservar" icon="🎲" label="Reservar mesa" />
        </template>

        <!-- STAFF -->
        <template v-if="auth.isStaff">
          <NavLink to="/dashboard" icon="📊" label="Dashboard" />
          <NavLink to="/sales" icon="🛒" label="Punto de Venta" />
          <NavLink to="/sales/history" icon="📜" label="Historial Ventas" />
          <NavLink to="/products" icon="📦" label="Productos" />
          <NavLink to="/tables" icon="🗺️" label="Mesas / Plano" />
          <NavLink to="/reservations" icon="📅" label="Reservas" />
          <NavLink to="/magic" icon="🃏" label="Cartas Magic" />
          <NavLink to="/ludoteca" icon="🎲" label="Ludoteca" />
          <NavLink to="/events" icon="🗓️" label="Eventos" />
        </template>

        <template v-if="auth.isAdmin">
          <div v-if="ui.sidebarOpen" class="pt-4 pb-1 px-3 text-xs uppercase font-semibold text-slate-400">Administración</div>
          <NavLink to="/users" icon="👥" label="Usuarios" />
          <NavLink to="/logs" icon="📝" label="Logs" />
          <NavLink to="/backups" icon="💾" label="Backups" />
          <NavLink to="/shopify" icon="🛍️" label="Shopify" />
        </template>
      </nav>

      <div class="p-3 border-t border-slate-200 dark:border-slate-700">
        <button class="btn-ghost w-full justify-start gap-3" @click="ui.toggleDark()">
          <span>{{ ui.dark ? '☀️' : '🌙' }}</span>
          <span v-if="ui.sidebarOpen">{{ ui.dark ? 'Modo claro' : 'Modo oscuro' }}</span>
        </button>
      </div>
    </aside>

    <!-- Main -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Topbar -->
      <header class="h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 flex items-center justify-between">
        <div>
          <h1 class="text-lg font-semibold">{{ pageTitle }}</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400">{{ today }}</p>
        </div>
        <div class="flex items-center gap-3">
          <NotificationsBell />
          <div class="flex items-center gap-3 pl-3 border-l border-slate-200 dark:border-slate-700">
            <div class="text-right hidden sm:block">
              <p class="text-sm font-medium">{{ auth.user?.name }}</p>
              <p class="text-xs text-slate-500">{{ roleLabel }}</p>
            </div>
            <button class="relative group" @click="avatarInput?.click()" title="Cambiar foto de perfil">
              <UserAvatar :user="auth.user" size="md" />
              <span class="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs transition">📷</span>
            </button>
            <input ref="avatarInput" type="file" accept="image/*" class="hidden" @change="onAvatarChange" />
            <button class="btn-ghost p-2" @click="logout" title="Cerrar sesión">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main class="flex-1 overflow-y-auto p-6">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import { useNotifStore } from '../stores/notif';
import NavLink from '../components/NavLink.vue';
import NotificationsBell from '../components/NotificationsBell.vue';
import UserAvatar from '../components/UserAvatar.vue';
import api from '../api/axios';

const auth = useAuthStore();
const ui = useUiStore();
const notif = useNotifStore();
const route = useRoute();

const titles = {
  dashboard: 'Dashboard',
  sales: 'Punto de Venta',
  'sales-history': 'Historial de Ventas',
  products: 'Gestión de Productos',
  tables: 'Mesas y Plano del Local',
  users: 'Usuarios del Sistema',
  logs: 'Logs de Actividad',
  reservations: 'Reservas',
  'client-reserve': 'Reserva tu mesa',
  backups: 'Backups de la base de datos',
  events: 'Planificador de Eventos',
  shopify: 'Integración Shopify',
};
const pageTitle = computed(() => titles[route.name] || 'La Posada del Dado');
const today = computed(() => new Date().toLocaleDateString('es-CL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));

const ROLE_LABELS = { ADMIN: 'Administrador', SELLER: 'Vendedor', CLIENT: 'Cliente' };
const roleLabel = computed(() => ROLE_LABELS[auth.user?.role] || '');

function logout() { auth.logout(); }

const avatarInput = ref(null);
async function onAvatarChange(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { notif.toast('Máximo 5MB', 'error'); return; }
  const fd = new FormData();
  fd.append('avatar', file);
  try {
    const { data } = await api.post(`/auth/users/${auth.user.id}/avatar`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    auth.updateUser({ avatar: data.avatar });
    notif.toast('Foto actualizada', 'success');
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al subir foto', 'error');
  } finally {
    e.target.value = '';
  }
}

onMounted(() => notif.startPolling());
onBeforeUnmount(() => notif.stopPolling());
</script>
