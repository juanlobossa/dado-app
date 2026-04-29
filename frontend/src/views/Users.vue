<template>
  <div class="space-y-4">
    <div class="card p-4 flex justify-between items-center">
      <h3 class="font-semibold">Usuarios del sistema</h3>
      <button class="btn-primary" @click="openCreate()">+ Nuevo usuario</button>
    </div>

    <div class="card overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
          <tr><th class="px-4 py-3 w-16">Foto</th><th>Nombre</th><th>Email</th><th>Rol</th><th>Estado</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="u in users" :key="u.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="px-4 py-2">
              <button class="relative group" @click="triggerUpload(u)" title="Cambiar foto">
                <UserAvatar :user="u" size="md" />
                <span class="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs transition">📷</span>
              </button>
            </td>
            <td class="px-4 py-2 font-medium">{{ u.name }}</td>
            <td class="px-4 py-2">{{ u.email }}</td>
            <td class="px-4 py-2">
              <span class="badge" :class="roleBadge(u.role)">{{ ROLE_LABELS[u.role] || u.role }}</span>
            </td>
            <td class="px-4 py-2">
              <span class="badge" :class="u.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'">
                {{ u.active ? 'Activo' : 'Inactivo' }}
              </span>
            </td>
            <td class="px-4 py-2 text-right whitespace-nowrap">
              <button class="btn-ghost px-2 py-1 text-sm" @click="openEdit(u)">✏️</button>
              <button v-if="u.active" class="btn-ghost px-2 py-1 text-sm text-red-600" @click="remove(u)">🗑️</button>
            </td>
          </tr>
        </tbody>
      </table>
      <input ref="fileInput" type="file" accept="image/*" class="hidden" @change="onFile" />
    </div>

    <Modal v-model="showForm" :title="editing ? 'Editar usuario' : 'Nuevo usuario'">
      <form id="user-form" @submit.prevent="save" class="space-y-3">
        <div>
          <label class="label">Nombre *</label>
          <input v-model="form.name" class="input" required />
        </div>
        <div>
          <label class="label">Email *</label>
          <input v-model="form.email" type="email" class="input" required />
        </div>
        <div>
          <label class="label">{{ editing ? 'Nueva contraseña (opcional)' : 'Contraseña *' }}</label>
          <input v-model="form.password" type="password" class="input" :required="!editing" minlength="6" />
        </div>
        <div>
          <label class="label">Rol</label>
          <select v-model="form.role" class="input">
            <option value="SELLER">Vendedor</option>
            <option value="ADMIN">Administrador</option>
            <option value="CLIENT">Cliente</option>
          </select>
        </div>
        <label v-if="editing" class="flex items-center gap-2 text-sm">
          <input v-model="form.active" type="checkbox" /> Activo
        </label>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" form="user-form" type="submit">Guardar</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import Modal from '../components/Modal.vue';
import UserAvatar from '../components/UserAvatar.vue';
import { useNotifStore } from '../stores/notif';
import { useAuthStore } from '../stores/auth';

const ROLE_LABELS = { ADMIN: 'Administrador', SELLER: 'Vendedor', CLIENT: 'Cliente' };
function roleBadge(role) {
  return {
    ADMIN: 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300',
    SELLER: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
    CLIENT: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  }[role] || 'bg-slate-100 text-slate-700';
}

const users = ref([]);
const showForm = ref(false);
const editing = ref(null);
const form = ref(empty());
const notif = useNotifStore();
const auth = useAuthStore();

const fileInput = ref(null);
const targetUserId = ref(null);
function triggerUpload(u) { targetUserId.value = u.id; fileInput.value?.click(); }
async function onFile(e) {
  const file = e.target.files?.[0];
  if (!file || !targetUserId.value) return;
  if (file.size > 5 * 1024 * 1024) { notif.toast('Máximo 5MB', 'error'); return; }
  const fd = new FormData();
  fd.append('avatar', file);
  try {
    const { data } = await api.post(`/auth/users/${targetUserId.value}/avatar`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    notif.toast('Foto actualizada', 'success');
    if (auth.user?.id === targetUserId.value) auth.updateUser({ avatar: data.avatar });
    await load();
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al subir foto', 'error');
  } finally {
    e.target.value = '';
    targetUserId.value = null;
  }
}

function empty() { return { name: '', email: '', password: '', role: 'SELLER', active: true }; }

async function load() { users.value = (await api.get('/auth/users')).data; }

function openCreate() { editing.value = null; form.value = empty(); showForm.value = true; }
function openEdit(u) {
  editing.value = u;
  form.value = { name: u.name, email: u.email, password: '', role: u.role, active: u.active };
  showForm.value = true;
}

async function save() {
  try {
    if (editing.value) {
      const data = { ...form.value };
      if (!data.password) delete data.password;
      await api.put(`/auth/users/${editing.value.id}`, data);
      notif.toast('Usuario actualizado', 'success');
    } else {
      await api.post('/auth/users', form.value);
      notif.toast('Usuario creado', 'success');
    }
    showForm.value = false;
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error', 'error');
  }
}

async function remove(u) {
  if (!confirm(`¿Desactivar a ${u.name}?`)) return;
  await api.delete(`/auth/users/${u.id}`);
  load();
}

onMounted(load);
</script>
