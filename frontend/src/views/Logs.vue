<template>
  <div class="card overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
        <tr>
          <th class="px-4 py-3">Fecha</th>
          <th class="px-4 py-3">Usuario</th>
          <th class="px-4 py-3">Acción</th>
          <th class="px-4 py-3">Entidad</th>
          <th class="px-4 py-3">ID</th>
          <th class="px-4 py-3">Detalle</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="l in logs" :key="l.id" class="border-t border-slate-100 dark:border-slate-700">
          <td class="px-4 py-2 whitespace-nowrap">{{ new Date(l.createdAt).toLocaleString('es-CL') }}</td>
          <td class="px-4 py-2">{{ l.user?.name || '—' }}</td>
          <td class="px-4 py-2"><span class="badge bg-brand-100 text-brand-700">{{ l.action }}</span></td>
          <td class="px-4 py-2">{{ l.entity || '—' }}</td>
          <td class="px-4 py-2">{{ l.entityId || '—' }}</td>
          <td class="px-4 py-2 text-xs text-slate-500 max-w-md truncate">{{ l.meta }}</td>
        </tr>
        <tr v-if="!logs.length"><td colspan="6" class="text-center text-slate-500 py-8">Sin registros</td></tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
const logs = ref([]);
onMounted(async () => { logs.value = (await api.get('/logs?limit=300')).data; });
</script>
