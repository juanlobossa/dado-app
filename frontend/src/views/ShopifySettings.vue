<template>
  <div class="space-y-4 max-w-3xl">
    <!-- Configuración -->
    <div class="card p-5">
      <h3 class="font-semibold mb-1">Integración Shopify</h3>
      <p class="text-sm text-slate-500 mb-4">
        Configura las credenciales para conectar con tu tienda Shopify.
        <span class="badge ml-2" :class="cfg.enabled ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'">
          {{ cfg.enabled ? '🟢 Conectado' : '⚙️ No configurado' }}
        </span>
      </p>

      <form @submit.prevent="saveConfig" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="sm:col-span-2">
          <label class="label">Dominio de la tienda</label>
          <input v-model="form.shop" class="input" placeholder="mi-tienda.myshopify.com" />
          <p class="text-xs text-slate-500 mt-1">Sin <code>https://</code>. Ej: <code>boardgames-cl.myshopify.com</code></p>
        </div>
        <div>
          <label class="label">Access Token (Admin API)</label>
          <input v-model="form.accessToken" class="input" :placeholder="cfg.accessToken || 'shpat_***'" />
          <p v-if="cfg.accessToken" class="text-xs text-slate-500 mt-1">Deja vacío para conservar el actual.</p>
        </div>
        <div>
          <label class="label">API Version</label>
          <input v-model="form.apiVersion" class="input" placeholder="2024-10" />
        </div>
        <div class="sm:col-span-2 flex justify-between items-center pt-2">
          <button class="btn-secondary" type="button" :disabled="!cfg.enabled || testing" @click="testConnection">
            {{ testing ? 'Probando…' : '🔌 Probar conexión' }}
          </button>
          <button class="btn-primary">Guardar credenciales</button>
        </div>
      </form>
      <div v-if="testInfo" class="mt-3 text-xs bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded p-3">
        ✅ Conectado a <b>{{ testInfo.name }}</b> ({{ testInfo.domain }})
      </div>
    </div>

    <!-- Auto-sincronización -->
    <div class="card p-5">
      <h3 class="font-semibold mb-3">⚡ Sincronización automática</h3>
      <form @submit.prevent="saveAutoSync" class="space-y-3">
        <label class="flex items-center gap-3 cursor-pointer">
          <input v-model="autoSync.stockOnSale" type="checkbox" class="w-5 h-5" />
          <span>
            <b>Descontar stock en Shopify al registrar una venta</b>
            <p class="text-xs text-slate-500">
              Cada venta del POS actualiza automáticamente el inventory_level del producto en Shopify.
              Solo aplica a productos previamente sincronizados (con shopifyProductId).
            </p>
          </span>
        </label>
        <div>
          <label class="label">Pull automático cada X minutos (0 = desactivado)</label>
          <input v-model.number="autoSync.pullEveryMinutes" type="number" min="0" max="1440" class="input md:max-w-xs" />
          <p class="text-xs text-slate-500 mt-1">
            Cada N minutos el backend descarga los productos de Shopify y actualiza precio/stock locales.
          </p>
        </div>
        <button class="btn-primary">Guardar configuración</button>
      </form>
    </div>

    <!-- Operaciones bulk -->
    <div v-if="cfg.enabled" class="card p-5">
      <h3 class="font-semibold mb-3">🔄 Operaciones manuales</h3>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button class="btn-secondary" :disabled="loading.pull" @click="doPull">
          ⬇️ {{ loading.pull ? 'Importando…' : 'Pull Shopify → Local' }}
        </button>
        <button class="btn-secondary" :disabled="loading.push" @click="doPush">
          ⬆️ {{ loading.push ? 'Enviando…' : 'Push Local → Shopify' }}
        </button>
        <button class="btn-ghost" :disabled="loading.preview" @click="loadSample">
          👁️ {{ loading.preview ? 'Cargando…' : 'Ver productos remotos' }}
        </button>
      </div>

      <div v-if="lastResult" class="mt-3 text-xs bg-slate-50 dark:bg-slate-900/40 rounded p-3 font-mono whitespace-pre-wrap">{{ lastResult }}</div>

      <table v-if="sample.length" class="w-full text-sm mt-4">
        <thead class="text-left text-xs uppercase text-slate-500"><tr><th class="py-2">Título</th><th>Precio</th><th>Stock</th></tr></thead>
        <tbody>
          <tr v-for="p in sample" :key="p.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="py-2">{{ p.title }}</td>
            <td>{{ p.variants?.[0]?.price || '—' }}</td>
            <td>{{ p.variants?.[0]?.inventory_quantity ?? '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Ayuda -->
    <div class="card p-5 text-xs text-slate-500 space-y-2">
      <p class="font-semibold text-slate-700 dark:text-slate-300">📚 Cómo obtener un Access Token</p>
      <ol class="list-decimal list-inside space-y-1">
        <li>Admin de Shopify → <b>Settings → Apps and sales channels → Develop apps</b>.</li>
        <li>Crea una app personalizada con permisos: <code>read_products</code>, <code>write_products</code>, <code>read_inventory</code>, <code>write_inventory</code>, <code>read_locations</code>.</li>
        <li>Copia el <b>Admin API access token</b> (empieza con <code>shpat_</code>) y pégalo arriba.</li>
      </ol>
      <p class="font-semibold text-slate-700 dark:text-slate-300 pt-2">🔁 Flujo recomendado</p>
      <ol class="list-decimal list-inside space-y-1">
        <li>Configura credenciales y guarda.</li>
        <li>Pulsa "Pull" para importar tus productos actuales con sus IDs reales.</li>
        <li>Activa "Descontar stock al vender" → cada venta sincroniza automáticamente.</li>
        <li>(Opcional) Configura pull cada N minutos si editas precios/stock directamente en Shopify.</li>
      </ol>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import { useNotifStore } from '../stores/notif';

const cfg = ref({ shop: '', accessToken: '', apiVersion: '2024-10', enabled: false });
const autoSync = ref({ stockOnSale: true, pullEveryMinutes: 0 });
const form = ref({ shop: '', accessToken: '', apiVersion: '2024-10' });
const sample = ref([]);
const testInfo = ref(null);
const lastResult = ref('');
const testing = ref(false);
const loading = ref({ pull: false, push: false, preview: false });
const notif = useNotifStore();

async function load() {
  const { data } = await api.get('/shopify/config');
  cfg.value = data;
  autoSync.value = data.autoSync || { stockOnSale: true, pullEveryMinutes: 0 };
  form.value = { shop: data.shop, accessToken: '', apiVersion: data.apiVersion };
}

async function saveConfig() {
  try {
    const payload = { ...form.value };
    if (!payload.accessToken) delete payload.accessToken;
    const { data } = await api.put('/shopify/config', payload);
    cfg.value = { ...cfg.value, ...data };
    form.value.accessToken = '';
    notif.toast('Credenciales guardadas', 'success');
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

async function saveAutoSync() {
  try {
    await api.put('/shopify/autosync', autoSync.value);
    notif.toast('Auto-sincronización actualizada', 'success');
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

async function testConnection() {
  testing.value = true; testInfo.value = null;
  try {
    const { data } = await api.get('/shopify/test');
    testInfo.value = data;
    notif.toast('Conexión OK', 'success');
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Sin conexión', 'error');
  } finally { testing.value = false; }
}

async function loadSample() {
  loading.value.preview = true;
  try {
    const { data } = await api.get('/shopify/products');
    sample.value = data;
    notif.toast(`${data.length} productos remotos`, 'info');
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error', 'error');
  } finally { loading.value.preview = false; }
}

async function doPull() {
  loading.value.pull = true;
  try {
    const { data } = await api.post('/shopify/pull');
    lastResult.value = `PULL: importados=${data.imported} actualizados=${data.updated} errores=${data.errors.length}`;
    notif.toast(`Pull OK · ${data.imported + data.updated} productos`, 'success');
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error', 'error');
  } finally { loading.value.pull = false; }
}

async function doPush() {
  if (!confirm('Esta acción enviará TODOS los productos locales a Shopify (crea o actualiza). ¿Continuar?')) return;
  loading.value.push = true;
  try {
    const { data } = await api.post('/shopify/push');
    lastResult.value = `PUSH: enviados=${data.pushed} errores=${data.errors.length}`
      + (data.errors.length ? '\n' + data.errors.map(e => `  - ${e.name}: ${e.error}`).join('\n') : '');
    notif.toast(`Push OK · ${data.pushed} productos`, 'success');
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error', 'error');
  } finally { loading.value.push = false; }
}

onMounted(load);
</script>
