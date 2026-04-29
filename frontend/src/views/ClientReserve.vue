<template>
  <div class="space-y-4">
    <!-- Hero / explicación -->
    <div class="card p-6 bg-gradient-to-r from-brand-600 to-brand-800 text-parchment-100 relative overflow-hidden">
      <img src="/logo-mascot.png" class="absolute right-4 top-1/2 -translate-y-1/2 w-32 h-32 opacity-30 object-contain" @error="$event.target.src='/logo-mascot.svg'" />
      <h2 class="text-3xl font-display mb-1">¡Reserva tu mesa en La Posada del Dado!</h2>
      <p class="text-parchment-200">Elige una mesa libre del plano y completa el formulario.
        Recibirás un email con la confirmación cuando aprobemos tu reserva.</p>
    </div>

    <!-- Plano (solo lectura) -->
    <div class="card p-4">
      <div class="flex items-center gap-4 text-sm flex-wrap mb-3">
        <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-green-500"></span> Libre (puedes reservar)</span>
        <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-red-500"></span> Ocupada</span>
        <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-amber-400"></span> Reservada</span>
      </div>
      <div class="relative w-full border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl overflow-hidden"
           style="height: 480px; background: #f8fafc;">
        <img v-if="plan?.image" :src="plan.image" class="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-90" />
        <div v-for="t in tables" :key="t.id"
             class="absolute w-24 h-24 rounded-xl shadow-lg flex flex-col items-center justify-center text-white font-semibold text-sm border-2 transition"
             :class="[statusBg(t.status), selectedTableId === t.id ? 'ring-4 ring-brand-300 border-white' : 'border-white/40', t.status === 'FREE' ? 'cursor-pointer hover:scale-105' : 'opacity-70 cursor-not-allowed']"
             :style="{ left: t.x + 'px', top: t.y + 'px' }"
             @click="selectTable(t)">
          <span class="text-2xl">🎲</span>
          <span class="truncate max-w-[80%]">{{ t.name }}</span>
          <span class="text-[10px] opacity-90">{{ statusLabel(t.status) }}</span>
        </div>
      </div>
      <p class="text-xs text-slate-500 mt-2">💡 Toca una mesa <b>libre</b> para seleccionarla.</p>
    </div>

    <!-- Formulario -->
    <div class="card p-5">
      <h3 class="font-semibold mb-3">Solicitar reserva</h3>
      <form @submit.prevent="submit" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="label">Nombre *</label>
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
          <input v-model.number="form.partySize" type="number" min="1" max="20" class="input" />
        </div>
        <div>
          <label class="label">Fecha y hora *</label>
          <input v-model="form.date" type="datetime-local" class="input" required />
        </div>
        <div>
          <label class="label">Duración (min)</label>
          <input v-model.number="form.durationMin" type="number" min="30" max="360" step="30" class="input" />
        </div>
        <div class="sm:col-span-2">
          <label class="label">Mesa preferida</label>
          <select v-model="form.tableId" class="input">
            <option :value="null">Cualquiera disponible</option>
            <option v-for="t in freeTables" :key="t.id" :value="t.id">{{ t.name }}</option>
          </select>
        </div>
        <div class="sm:col-span-2">
          <label class="label">Notas / preferencias</label>
          <textarea v-model="form.notes" rows="2" class="input" placeholder="Juego que quieren probar, cumpleaños, etc."></textarea>
        </div>
        <div class="sm:col-span-2 flex justify-end">
          <button class="btn-primary" :disabled="sending">{{ sending ? 'Enviando…' : '📩 Solicitar reserva' }}</button>
        </div>
      </form>
    </div>

    <!-- Mis reservas -->
    <div class="card p-5">
      <h3 class="font-semibold mb-3">Mis reservas</h3>
      <div v-if="!myReservations.length" class="text-sm text-slate-500 text-center py-4">Aún no tienes reservas</div>
      <table v-else class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-slate-500">
          <tr><th class="py-2">Código</th><th>Fecha</th><th>Personas</th><th>Estado</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in myReservations" :key="r.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="py-2 font-medium">{{ r.code }}</td>
            <td>{{ new Date(r.date).toLocaleString('es-CL') }}</td>
            <td>{{ r.partySize }}</td>
            <td><span class="badge" :class="statusBadge(r.status)">{{ statusLabelRes(r.status) }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import { useAuthStore } from '../stores/auth';
import { useNotifStore } from '../stores/notif';

const auth = useAuthStore();
const notif = useNotifStore();

const plan = ref(null);
const tables = ref([]);
const myReservations = ref([]);
const selectedTableId = ref(null);
const sending = ref(false);

const form = ref({
  customerName: auth.user?.name || '',
  customerEmail: auth.user?.email || '',
  customerPhone: '',
  partySize: 2,
  date: '',
  durationMin: 120,
  tableId: null,
  notes: '',
});

const freeTables = computed(() => tables.value.filter((t) => t.status === 'FREE'));

function statusLabel(s) { return ({ FREE: 'Libre', OCCUPIED: 'Ocupada', RESERVED: 'Reservada' })[s] || s; }
function statusBg(s) {
  return ({ FREE: 'bg-green-500', OCCUPIED: 'bg-red-500', RESERVED: 'bg-amber-400' })[s] || 'bg-slate-500';
}
function statusLabelRes(s) {
  return ({ PENDING: 'Pendiente', CONFIRMED: 'Confirmada', REJECTED: 'Rechazada', CANCELLED: 'Cancelada', COMPLETED: 'Completada' })[s] || s;
}
function statusBadge(s) {
  return ({
    PENDING: 'bg-amber-100 text-amber-800',
    CONFIRMED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700',
    CANCELLED: 'bg-slate-200 text-slate-700',
    COMPLETED: 'bg-brand-100 text-brand-700',
  })[s] || '';
}

function selectTable(t) {
  if (t.status !== 'FREE') return notif.toast('Esa mesa no está disponible', 'warning');
  selectedTableId.value = t.id;
  form.value.tableId = t.id;
}

async function load() {
  const [{ data: p }, { data: ts }, { data: rs }] = await Promise.all([
    api.get('/tables/plan'),
    api.get('/tables'),
    api.get('/reservations'),
  ]);
  plan.value = p;
  tables.value = ts;
  myReservations.value = rs;
}

async function submit() {
  sending.value = true;
  try {
    await api.post('/reservations', form.value);
    notif.toast('¡Reserva solicitada! Te enviaremos un email con la confirmación.', 'success', 6000);
    form.value.notes = '';
    selectedTableId.value = null;
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al solicitar reserva', 'error');
  } finally { sending.value = false; }
}

onMounted(load);
</script>
