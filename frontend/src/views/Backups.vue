<template>
  <div class="space-y-4">
    <div class="card p-4 flex justify-between items-center">
      <div>
        <h3 class="font-semibold">Respaldo de la base de datos</h3>
        <p class="text-xs text-slate-500">Genera y restaura snapshots completos del archivo SQLite.</p>
      </div>
      <div class="flex gap-2">
        <label class="btn-secondary cursor-pointer">
          📤 Restaurar (.db)
          <input type="file" accept=".db" class="hidden" @change="restore" />
        </label>
        <button class="btn-primary" :disabled="creating" @click="createBackup">
          {{ creating ? 'Generando…' : '💾 Crear backup ahora' }}
        </button>
      </div>
    </div>

    <div class="card overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
          <tr>
            <th class="px-4 py-3">Archivo</th>
            <th class="px-4 py-3">Fecha</th>
            <th class="px-4 py-3 text-right">Tamaño</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in backups" :key="b.filename" class="border-t border-slate-100 dark:border-slate-700">
            <td class="px-4 py-2 font-mono text-xs">{{ b.filename }}</td>
            <td class="px-4 py-2">{{ new Date(b.createdAt).toLocaleString('es-CL') }}</td>
            <td class="px-4 py-2 text-right">{{ formatBytes(b.size) }}</td>
            <td class="px-4 py-2 text-right">
              <button class="btn-ghost text-sm px-2 py-1" @click="download(b.filename)">⬇️ Descargar</button>
            </td>
          </tr>
          <tr v-if="!backups.length"><td colspan="4" class="text-center text-slate-500 py-8">Sin backups todavía</td></tr>
        </tbody>
      </table>
    </div>

    <div class="card p-4 text-xs text-slate-500">
      <p class="font-semibold text-slate-700 dark:text-slate-300 mb-1">⚠️ Importante</p>
      <ul class="list-disc list-inside space-y-1">
        <li>Los backups se almacenan en <code>backend/backups/</code>.</li>
        <li>Antes de restaurar, se crea un snapshot de seguridad automáticamente.</li>
        <li>Tras restaurar es <b>recomendable reiniciar el backend</b> para garantizar consistencia.</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import { useNotifStore } from '../stores/notif';

const backups = ref([]);
const creating = ref(false);
const notif = useNotifStore();

function formatBytes(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 ** 2).toFixed(2)} MB`;
}

async function download(filename) {
  try {
    const res = await api.get(`/backup/download/${encodeURIComponent(filename)}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  } catch (e) {
    notif.toast('Error al descargar', 'error');
  }
}

async function load() { backups.value = (await api.get('/backup')).data; }

async function createBackup() {
  creating.value = true;
  try {
    await api.post('/backup/create');
    notif.toast('Backup creado', 'success');
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error', 'error');
  } finally { creating.value = false; }
}

async function restore(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!confirm('Esta acción REEMPLAZARÁ la base de datos actual. ¿Continuar?')) {
    e.target.value = ''; return;
  }
  const fd = new FormData();
  fd.append('file', file);
  try {
    await api.post('/backup/restore', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    notif.toast('Base de datos restaurada. Reinicia el backend para aplicar cambios.', 'warning', 8000);
    await load();
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al restaurar', 'error');
  } finally {
    e.target.value = '';
  }
}

onMounted(load);
</script>
