<template>
  <div class="relative">
    <button class="btn-ghost p-2 relative" @click="open = !open" title="Notificaciones">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2 2 0 0118 14.158V11a6 6 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
      </svg>
      <span v-if="notif.alerts.length"
            class="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
        {{ notif.alerts.length }}
      </span>
    </button>
    <div v-if="open"
         class="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto card shadow-xl z-50">
      <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
        <h3 class="font-semibold">Notificaciones de mesas</h3>
        <button class="text-xs text-brand-600 hover:underline" @click="notif.fetch()">Actualizar</button>
      </div>
      <div v-if="!notif.alerts.length" class="p-6 text-center text-slate-500 text-sm">
        Sin alertas activas
      </div>
      <ul v-else>
        <li v-for="a in notif.alerts" :key="a.tableId + a.type"
            class="px-4 py-3 border-b border-slate-100 dark:border-slate-700 last:border-0">
          <div class="flex items-start gap-3">
            <span class="text-xl">{{ icons[a.type] || '🔔' }}</span>
            <div class="flex-1">
              <p class="text-sm font-medium">{{ a.name }} — {{ labels[a.type] }}</p>
              <p class="text-xs text-slate-500">
                {{ a.minutes >= 0 ? `en ${a.minutes} min` : `hace ${-a.minutes} min` }} ·
                {{ formatTime(a.at) }}
              </p>
            </div>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useNotifStore } from '../stores/notif';

const notif = useNotifStore();
const open = ref(false);

const icons = { STARTING_SOON: '⏰', STARTED: '▶️', ENDING_SOON: '⌛', OVERDUE: '⚠️' };
const labels = {
  STARTING_SOON: 'Inicia pronto',
  STARTED: 'Inicio recién',
  ENDING_SOON: 'Termina pronto',
  OVERDUE: 'Tiempo excedido',
};

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
}

onMounted(() => notif.fetch());
</script>
