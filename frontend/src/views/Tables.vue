<template>
  <div class="space-y-4">
    <!-- Toolbar -->
    <div class="card p-4 flex flex-wrap gap-3 items-center justify-between">
      <div class="flex items-center gap-4 text-sm flex-wrap">
        <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-green-500"></span> Libre</span>
        <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-red-500"></span> Ocupada</span>
        <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-amber-400"></span> Reservada</span>
      </div>
      <div class="flex gap-2 flex-wrap">
        <button class="btn-secondary" @click="addTable">+ Nueva mesa</button>
        <label v-if="auth.isAdmin" class="btn-secondary cursor-pointer">
          🖼️ Subir plano
          <input type="file" accept="image/*" class="hidden" @change="uploadPlan" />
        </label>
      </div>
    </div>

    <!-- Canvas -->
    <div class="card p-4">
      <div ref="canvas"
           class="relative w-full border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl overflow-hidden select-none"
           :style="{ height: '600px', backgroundColor: '#f8fafc' }">
        <img v-if="plan?.image" :src="plan.image" class="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-90" />
        <div v-else class="absolute inset-0 flex items-center justify-center text-slate-400 pointer-events-none">
          <p class="text-center">
            <span class="text-5xl block mb-2">🗺️</span>
            Sube una imagen del plano para visualizar el local
          </p>
        </div>

        <!-- Mesas -->
        <div
          v-for="t in tables" :key="t.id"
          class="absolute w-24 h-24 rounded-xl shadow-lg flex flex-col items-center justify-center text-white font-semibold text-sm transition-shadow hover:shadow-2xl border-2 border-white/40 select-none"
          :class="statusBg(t.status)"
          :style="{ left: t.x + 'px', top: t.y + 'px', touchAction: 'none', cursor: 'move' }"
          @pointerdown="startDrag($event, t)"
        >
          <span class="text-2xl">🎲</span>
          <span class="truncate max-w-[80%]">{{ t.name }}</span>
          <span class="text-[10px] opacity-90">{{ statusLabel(t.status) }}</span>
        </div>
      </div>
      <p class="text-xs text-slate-500 mt-2">💡 Arrastra las mesas para reposicionarlas. Haz clic para editar estado y horario.</p>
    </div>

    <!-- Modal mesa -->
    <Modal v-model="showForm" :title="editing?.id ? `Mesa: ${editing.name}` : 'Nueva mesa'">
      <form id="table-form" @submit.prevent="save" class="space-y-3">
        <div>
          <label class="label">Nombre *</label>
          <input v-model="form.name" class="input" required />
        </div>
        <div>
          <label class="label">Estado</label>
          <select v-model="form.status" class="input">
            <option value="FREE">Libre</option>
            <option value="OCCUPIED">Ocupada</option>
            <option value="RESERVED">Reservada</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Inicio</label>
            <input v-model="form.startTime" type="datetime-local" class="input" />
          </div>
          <div>
            <label class="label">Fin</label>
            <input v-model="form.endTime" type="datetime-local" class="input" />
          </div>
        </div>
        <div>
          <label class="label">Cliente</label>
          <input v-model="form.customer" class="input" />
        </div>
        <div>
          <label class="label">Teléfono</label>
          <input v-model="form.phone" class="input" placeholder="+56 9 1234 5678" />
        </div>
        <div>
          <label class="label">Notas</label>
          <textarea v-model="form.notes" rows="2" class="input"></textarea>
        </div>
      </form>
      <template #footer>
        <button v-if="editing?.id && auth.isAdmin" class="btn-danger mr-auto" @click="remove">Eliminar</button>
        <button v-if="editing?.id && form.phone" class="btn-secondary" type="button" @click="sendWhatsapp">📱 WhatsApp</button>
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" form="table-form" type="submit">Guardar</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import Modal from '../components/Modal.vue';
import { useAuthStore } from '../stores/auth';
import { useNotifStore } from '../stores/notif';

const auth = useAuthStore();
const notif = useNotifStore();

const plan = ref(null);
const tables = ref([]);
const showForm = ref(false);
const editing = ref(null);
const form = ref(emptyForm());
const canvas = ref(null);

let dragState = null;

function emptyForm() {
  return { name: '', status: 'FREE', startTime: '', endTime: '', customer: '', phone: '', notes: '' };
}

function statusBg(s) {
  return ({
    FREE: 'bg-green-500 hover:bg-green-600',
    OCCUPIED: 'bg-red-500 hover:bg-red-600',
    RESERVED: 'bg-amber-400 hover:bg-amber-500',
  })[s] || 'bg-slate-500';
}
function statusLabel(s) { return ({ FREE: 'Libre', OCCUPIED: 'Ocupada', RESERVED: 'Reservada' })[s] || s; }

async function load() {
  const [{ data: p }, { data: ts }] = await Promise.all([
    api.get('/tables/plan'),
    api.get('/tables'),
  ]);
  plan.value = p;
  tables.value = ts;
}

// --- Drag & drop unificado con Pointer Events (mouse + touch + pen) -----
function startDrag(e, table) {
  if (e.button === 2) return; // ignora click derecho
  // Captura el puntero al elemento para garantizar pointermove/up aunque salga
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
  dragState = {
    table,
    pointerId: e.pointerId,
    startX: e.clientX, startY: e.clientY,
    origX: table.x, origY: table.y,
    moved: false,
    target: e.currentTarget,
  };
  e.currentTarget.addEventListener('pointermove', onDrag);
  e.currentTarget.addEventListener('pointerup', endDrag);
  e.currentTarget.addEventListener('pointercancel', endDrag);
}

function onDrag(e) {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragState.moved = true;
  const rect = canvas.value.getBoundingClientRect();
  const newX = Math.max(0, Math.min(rect.width - 96, dragState.origX + dx));
  const newY = Math.max(0, Math.min(rect.height - 96, dragState.origY + dy));
  dragState.table.x = newX;
  dragState.table.y = newY;
}

async function endDrag(e) {
  if (!dragState) return;
  const ds = dragState; dragState = null;
  try { ds.target.releasePointerCapture(ds.pointerId); } catch (_) {}
  ds.target.removeEventListener('pointermove', onDrag);
  ds.target.removeEventListener('pointerup', endDrag);
  ds.target.removeEventListener('pointercancel', endDrag);

  if (ds.moved) {
    try {
      await api.put(`/tables/${ds.table.id}`, { x: ds.table.x, y: ds.table.y });
    } catch (err) { notif.toast('No se pudo guardar la posición', 'error'); }
  } else {
    // Tap/click sin arrastre → abrir editor
    openTable(ds.table);
  }
}

function openTable(t) {
  editing.value = t;
  form.value = {
    name: t.name,
    status: t.status,
    startTime: t.startTime ? toLocalInput(t.startTime) : '',
    endTime: t.endTime ? toLocalInput(t.endTime) : '',
    customer: t.customer || '',
    phone: t.phone || '',
    notes: t.notes || '',
  };
  showForm.value = true;
}

function toLocalInput(iso) {
  const d = new Date(iso);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 16);
}

function addTable() {
  editing.value = { id: null };
  form.value = { ...emptyForm(), name: `Mesa ${tables.value.length + 1}` };
  showForm.value = true;
}

async function save() {
  const payload = { ...form.value };
  if (!payload.startTime) payload.startTime = null;
  if (!payload.endTime) payload.endTime = null;
  try {
    if (editing.value?.id) {
      await api.put(`/tables/${editing.value.id}`, payload);
      notif.toast('Mesa actualizada', 'success');
    } else {
      await api.post('/tables', { ...payload, x: 60, y: 60 });
      notif.toast('Mesa creada', 'success');
    }
    showForm.value = false;
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al guardar', 'error');
  }
}

async function remove() {
  if (!confirm(`¿Eliminar ${editing.value.name}?`)) return;
  try {
    await api.delete(`/tables/${editing.value.id}`);
    notif.toast('Mesa eliminada', 'success');
    showForm.value = false;
    await load();
  } catch (e) { notif.toast('No se pudo eliminar', 'error'); }
}

async function uploadPlan(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const fd = new FormData();
  fd.append('image', file);
  try {
    const { data } = await api.post('/tables/plan/image', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    plan.value = data;
    notif.toast('Plano actualizado', 'success');
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al subir plano', 'error');
  }
}

async function sendWhatsapp() {
  const t = editing.value;
  const msg = `Hola ${form.value.customer || ''}, te recordamos tu reserva en ${t.name} a las ${form.value.startTime || ''}`;
  await api.post('/whatsapp/send', { to: form.value.phone, message: msg, context: 'TABLE_REMINDER' });
  notif.toast('Mensaje WhatsApp simulado (ver consola backend)', 'info');
}

onMounted(load);
</script>
