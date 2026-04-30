<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold">Planificador de Eventos</h2>
        <p class="text-sm text-slate-500">Próximos eventos de hoy y los siguientes 7 días</p>
      </div>
      <div class="flex gap-2">
        <button class="btn-primary" @click="openModal()">
          <span>➕</span> Nuevo evento
        </button>
      </div>
    </div>

    <!-- Eventos por día -->
    <div v-if="loading" class="text-sm text-slate-500">Cargando eventos…</div>
    <div v-else-if="!groups.length" class="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 p-8 text-center text-slate-500">
      No hay eventos programados para los próximos 7 días.
      <br />
      <button class="btn-ghost mt-3" @click="openModal()">Crear un evento</button>
    </div>
    <div v-else class="space-y-6">
      <div v-for="g in groups" :key="g.key" class="space-y-3">
        <div class="flex items-center gap-3">
          <span class="text-sm font-bold uppercase tracking-wider" :class="g.isToday ? 'text-brand-600' : 'text-slate-500'">{{ g.label }}</span>
          <div class="h-px bg-slate-200 dark:bg-slate-700 flex-1" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="ev in g.events"
            :key="ev.id"
            class="rounded-xl border bg-white dark:bg-slate-800 p-4 shadow-sm hover:shadow transition cursor-pointer relative overflow-hidden"
            :class="borderColor(ev)"
            @click="openModal(ev)"
          >
            <div class="absolute top-0 left-0 w-1 h-full" :class="barColor(ev)" />
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold truncate">{{ ev.title }}</p>
                <p class="text-xs text-slate-500 mt-1">{{ timeText(ev) }}</p>
                <p v-if="ev.location" class="text-xs text-slate-400 mt-0.5">📍 {{ ev.location }}</p>
              </div>
              <div class="flex gap-1">
                <button class="btn-ghost p-1.5 text-sm" title="Editar" @click.stop="openModal(ev)">✏️</button>
                <button class="btn-ghost p-1.5 text-sm" title="Eliminar" @click.stop="remove(ev)">🗑️</button>
              </div>
            </div>
            <p v-if="ev.description" class="text-xs text-slate-500 mt-2 line-clamp-2">{{ ev.description }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal -->
    <div v-if="modal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" @click.self="closeModal">
      <div class="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
        <h3 class="text-lg font-semibold">{{ editId ? 'Editar evento' : 'Nuevo evento' }}</h3>
        <div class="space-y-3">
          <div>
            <label class="label">Título</label>
            <input v-model="form.title" class="input w-full" placeholder="Ej: Torneo Commander" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label">Inicio</label>
              <input v-model="form.startAt" type="datetime-local" class="input w-full" />
            </div>
            <div>
              <label class="label">Fin (opcional)</label>
              <input v-model="form.endAt" type="datetime-local" class="input w-full" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label">Ubicación</label>
              <input v-model="form.location" class="input w-full" placeholder="Sala A" />
            </div>
            <div>
              <label class="label">Color</label>
              <select v-model="form.color" class="input w-full">
                <option value="">Sin color</option>
                <option value="#ef4444">Rojo</option>
                <option value="#f59e0b">Naranja</option>
                <option value="#22c55e">Verde</option>
                <option value="#3b82f6">Azul</option>
                <option value="#a855f7">Morado</option>
                <option value="#ec4899">Rosa</option>
              </select>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <input id="allDay" v-model="form.allDay" type="checkbox" class="w-4 h-4" />
            <label for="allDay" class="text-sm">Todo el día</label>
          </div>
          <div>
            <label class="label">Descripción</label>
            <textarea v-model="form.description" rows="3" class="input w-full" placeholder="Detalles del evento…" />
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button class="btn-secondary" @click="closeModal">Cancelar</button>
          <button class="btn-primary" :disabled="!form.title || !form.startAt" @click="save">Guardar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import api from '../api/axios';
import { useNotifStore } from '../stores/notif';

const notif = useNotifStore();
const loading = ref(false);
const items = ref([]);
const modal = ref(false);
const editId = ref(null);
const form = ref({ title: '', startAt: '', endAt: '', location: '', description: '', allDay: false, color: '' });
let pollTimer = null;

function isoLocal(d) {
  if (!d) return '';
  const dt = new Date(d);
  dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
  return dt.toISOString().slice(0, 16);
}

function chileDateStr(d) {
  return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const groups = computed(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setDate(end.getDate() + 7);
  end.setHours(23, 59, 59, 999);

  const filtered = items.value.filter((e) => {
    const s = new Date(e.startAt);
    return s >= today && s <= end;
  });

  const map = {};
  for (const ev of filtered) {
    const d = new Date(ev.startAt);
    const key = d.toDateString();
    if (!map[key]) map[key] = { key, date: d, events: [] };
    map[key].events.push(ev);
  }

  return Object.values(map)
    .sort((a, b) => a.date - b.date)
    .map((g) => {
      const isToday = isSameDay(g.date, new Date());
      return {
        key: g.key,
        isToday,
        label: isToday ? 'Hoy' : chileDateStr(g.date),
        events: g.events.sort((a, b) => new Date(a.startAt) - new Date(b.startAt)),
      };
    });
});

function timeText(ev) {
  if (ev.allDay) return 'Todo el día';
  const s = new Date(ev.startAt);
  const e = ev.endAt ? new Date(ev.endAt) : null;
  const fmt = (d) => d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  return e ? `${fmt(s)} – ${fmt(e)}` : fmt(s);
}

function barColor(ev) {
  if (ev.color) return '';
  return 'bg-brand-500';
}
function borderColor(ev) {
  if (ev.color) return '';
  return 'border-slate-200 dark:border-slate-700';
}

function resetForm() {
  form.value = { title: '', startAt: isoLocal(new Date()), endAt: '', location: '', description: '', allDay: false, color: '' };
  editId.value = null;
}
function openModal(ev) {
  if (ev) {
    editId.value = ev.id;
    form.value = {
      title: ev.title,
      startAt: isoLocal(ev.startAt),
      endAt: isoLocal(ev.endAt),
      location: ev.location || '',
      description: ev.description || '',
      allDay: ev.allDay,
      color: ev.color || '',
    };
  } else {
    resetForm();
  }
  modal.value = true;
}
function closeModal() {
  modal.value = false;
  resetForm();
}

async function fetchEvents() {
  try {
    loading.value = true;
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const to = new Date(); to.setDate(to.getDate() + 7); to.setHours(23, 59, 59, 999);
    const { data } = await api.get('/events', {
      params: { from: from.toISOString(), to: to.toISOString() },
    });
    items.value = data;
  } catch (e) {
    notif.toast('Error al cargar eventos', 'error');
  } finally {
    loading.value = false;
  }
}

async function save() {
  const payload = {
    title: form.value.title,
    startAt: form.value.startAt,
    endAt: form.value.endAt || null,
    location: form.value.location || null,
    description: form.value.description || null,
    allDay: form.value.allDay,
    color: form.value.color || null,
  };
  try {
    if (editId.value) {
      await api.put(`/events/${editId.value}`, payload);
      notif.toast('Evento actualizado', 'success');
    } else {
      await api.post('/events', payload);
      notif.toast('Evento creado', 'success');
    }
    closeModal();
    await fetchEvents();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al guardar', 'error');
  }
}

async function remove(ev) {
  if (!confirm(`¿Eliminar evento "${ev.title}"?`)) return;
  try {
    await api.delete(`/events/${ev.id}`);
    notif.toast('Evento eliminado', 'success');
    await fetchEvents();
  } catch (e) {
    notif.toast('Error al eliminar', 'error');
  }
}

onMounted(() => {
  fetchEvents();
  pollTimer = setInterval(fetchEvents, 60_000);
});

onBeforeUnmount(() => {
  clearInterval(pollTimer);
});
</script>
