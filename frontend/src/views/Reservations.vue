<template>
  <div class="space-y-4">
    <div class="card p-4 flex flex-wrap gap-3 items-center justify-between">
      <div class="flex gap-2 items-center flex-wrap">
        <label class="label !mb-0">Filtro estado:</label>
        <select v-model="filterStatus" class="input !w-auto" @change="load">
          <option value="">Todos</option>
          <option v-for="s in STATUSES" :key="s" :value="s">{{ statusLabel(s) }}</option>
        </select>
      </div>
      <button class="btn-primary" @click="openCreate()">+ Nueva reserva</button>
    </div>

    <div class="card overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
          <tr>
            <th class="px-4 py-3">Código</th>
            <th class="px-4 py-3">Fecha</th>
            <th class="px-4 py-3">Cliente</th>
            <th class="px-4 py-3">Pers.</th>
            <th class="px-4 py-3">Mesa</th>
            <th class="px-4 py-3">Estado</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in reservations" :key="r.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="px-4 py-2 font-medium">{{ r.code }}</td>
            <td class="px-4 py-2">{{ new Date(r.date).toLocaleString('es-CL') }}</td>
            <td class="px-4 py-2">
              <div>{{ r.customerName }}</div>
              <div class="text-xs text-slate-500">{{ r.customerEmail }}{{ r.customerPhone ? ' · ' + r.customerPhone : '' }}</div>
            </td>
            <td class="px-4 py-2 text-center">{{ r.partySize }}</td>
            <td class="px-4 py-2">{{ tableName(r.tableId) }}</td>
            <td class="px-4 py-2">
              <span class="badge" :class="statusClass(r.status)">{{ statusLabel(r.status) }}</span>
            </td>
            <td class="px-4 py-2 text-right whitespace-nowrap">
              <button class="btn-ghost px-2 py-1 text-sm" @click="openManage(r)" title="Gestionar">⚙️</button>
              <button v-if="auth.isAdmin" class="btn-ghost px-2 py-1 text-sm text-red-600" @click="remove(r)" title="Eliminar">🗑️</button>
            </td>
          </tr>
          <tr v-if="!reservations.length"><td colspan="7" class="text-center text-slate-500 py-8">Sin reservas</td></tr>
        </tbody>
      </table>
    </div>

    <Modal v-model="showForm" :title="editing?.id ? `Reserva ${editing.code}` : 'Nueva reserva'">
      <form id="res-form" @submit.prevent="save" class="space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Cliente *</label>
            <input v-model="form.customerName" class="input" required />
          </div>
          <div>
            <label class="label">Email *</label>
            <input v-model="form.customerEmail" type="email" class="input" required />
          </div>
          <div>
            <label class="label">Teléfono</label>
            <input v-model="form.customerPhone" class="input" placeholder="+56 9 ..." />
          </div>
          <div>
            <label class="label">Personas</label>
            <input v-model.number="form.partySize" type="number" min="1" max="50" class="input" />
          </div>
          <div>
            <label class="label">Fecha y hora *</label>
            <input v-model="form.date" type="datetime-local" class="input" required />
          </div>
          <div>
            <label class="label">Duración (min)</label>
            <input v-model.number="form.durationMin" type="number" min="30" max="480" class="input" />
          </div>
        </div>
        <div>
          <label class="label">Mesa</label>
          <select v-model="form.tableId" class="input">
            <option :value="null">— sin asignar —</option>
            <option v-for="t in tables" :key="t.id" :value="t.id">{{ t.name }} ({{ statusLabelTable(t.status) }})</option>
          </select>
        </div>
        <div v-if="editing?.id">
          <label class="label">Estado</label>
          <select v-model="form.status" class="input">
            <option v-for="s in STATUSES" :key="s" :value="s">{{ statusLabel(s) }}</option>
          </select>
        </div>
        <div>
          <label class="label">Notas</label>
          <textarea v-model="form.notes" class="input" rows="2"></textarea>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" form="res-form" type="submit">Guardar</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import Modal from '../components/Modal.vue';
import { useNotifStore } from '../stores/notif';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();

const STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'];
const STATUS_LABELS = { PENDING: 'Pendiente', CONFIRMED: 'Confirmada', REJECTED: 'Rechazada', CANCELLED: 'Cancelada', COMPLETED: 'Completada' };
const STATUS_CLASSES = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  CONFIRMED: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  REJECTED: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  CANCELLED: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  COMPLETED: 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300',
};

const reservations = ref([]);
const tables = ref([]);
const filterStatus = ref('');
const showForm = ref(false);
const editing = ref(null);
const form = ref(empty());
const notif = useNotifStore();

function empty() {
  return { customerName: '', customerEmail: '', customerPhone: '', partySize: 2, date: '', durationMin: 120, tableId: null, status: 'PENDING', notes: '' };
}
function statusLabel(s) { return STATUS_LABELS[s] || s; }
function statusClass(s) { return STATUS_CLASSES[s] || ''; }
function statusLabelTable(s) { return ({ FREE: 'Libre', OCCUPIED: 'Ocupada', RESERVED: 'Reservada' })[s] || s; }
function tableName(id) { return id ? (tables.value.find((t) => t.id === id)?.name || `#${id}`) : '—'; }

async function load() {
  const params = filterStatus.value ? { status: filterStatus.value } : {};
  const [{ data: rs }, { data: ts }] = await Promise.all([
    api.get('/reservations', { params }),
    api.get('/tables'),
  ]);
  reservations.value = rs;
  tables.value = ts;
}

function toLocalInput(iso) {
  const d = new Date(iso);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 16);
}

function openCreate() {
  editing.value = null;
  form.value = empty();
  showForm.value = true;
}

function openManage(r) {
  editing.value = r;
  form.value = {
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    customerPhone: r.customerPhone || '',
    partySize: r.partySize,
    date: toLocalInput(r.date),
    durationMin: r.durationMin,
    tableId: r.tableId,
    status: r.status,
    notes: r.notes || '',
  };
  showForm.value = true;
}

async function remove(r) {
  if (!confirm(`¿Eliminar definitivamente la reserva ${r.code} de ${r.customerName}?`)) return;
  try {
    await api.delete(`/reservations/${r.id}`);
    notif.toast('Reserva eliminada', 'success');
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al eliminar', 'error');
  }
}

async function save() {
  try {
    if (editing.value?.id) {
      await api.put(`/reservations/${editing.value.id}`, {
        status: form.value.status,
        tableId: form.value.tableId,
        notes: form.value.notes,
      });
      notif.toast('Reserva actualizada · email enviado', 'success');
    } else {
      await api.post('/reservations', { ...form.value });
      notif.toast('Reserva creada', 'success');
    }
    showForm.value = false;
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al guardar', 'error');
  }
}

onMounted(load);
</script>
