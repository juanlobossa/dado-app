<template>
  <div class="space-y-4">
    <!-- Toolbar -->
    <div class="card p-4 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
      <div class="flex flex-1 gap-3 flex-wrap">
        <input v-model="search" placeholder="Buscar producto…" class="input md:max-w-xs" />
        <select v-model="filterCat" class="input md:max-w-xs">
          <option value="">Todas las categorías</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <label class="flex items-center gap-2 text-sm">
          <input v-model="onlyLow" type="checkbox" /> Solo stock bajo
        </label>
      </div>
      <div v-if="auth.isAdmin" class="flex gap-2">
        <label class="btn-secondary cursor-pointer">
          📥 Importar CSV
          <input type="file" accept=".csv" class="hidden" @change="importCsv" />
        </label>
        <a class="btn-ghost text-sm" href="data:text/csv;charset=utf-8,name,description,price,stock,lowStock,category%0ACatan,Juego de estrategia,45990,10,5,Estrategia"
           download="plantilla-productos.csv" title="Descargar plantilla de ejemplo">📄 Plantilla</a>
        <button class="btn-primary" @click="openCreate()">+ Nuevo producto</button>
      </div>
    </div>

    <!-- Tabla -->
    <div class="card overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
          <tr>
            <th class="px-4 py-3">Imagen</th>
            <th class="px-4 py-3">Nombre</th>
            <th class="px-4 py-3">Categoría</th>
            <th class="px-4 py-3 text-right">Neto</th>
            <th class="px-4 py-3 text-right">Precio</th>
            <th class="px-4 py-3 text-center">Stock</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in filtered" :key="p.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="px-4 py-2">
              <img v-if="p.image" :src="p.image" class="w-12 h-12 rounded-lg object-cover" />
              <div v-else class="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xl">🎲</div>
            </td>
            <td class="px-4 py-2 font-medium">
              <p>{{ p.name }}</p>
              <p class="text-xs text-slate-500 truncate max-w-xs">{{ p.description }}</p>
            </td>
            <td class="px-4 py-2">{{ p.category?.name || '—' }}</td>
            <td class="px-4 py-2 text-right text-slate-500">{{ p.cost != null ? formatMoney(p.cost) : '—' }}</td>
            <td class="px-4 py-2 text-right font-medium">
              {{ formatMoney(p.price) }}
              <span v-if="p.cost && p.price > p.cost" class="block text-[10px] text-green-600">+{{ Math.round(((p.price - p.cost) / p.cost) * 100) }}%</span>
            </td>
            <td class="px-4 py-2 text-center">
              <span class="badge" :class="p.stock <= p.lowStock ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' : 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'">
                {{ p.stock }}
              </span>
            </td>
            <td class="px-4 py-2 text-right whitespace-nowrap">
              <span v-if="p.shopifyProductId" class="badge bg-emerald-100 text-emerald-700 mr-1" title="Sincronizado con Shopify">🛍️</span>
              <button v-if="auth.isAdmin" class="btn-ghost px-2 py-1 text-sm" @click="pushToShopify(p)" title="Enviar a Shopify">⬆️</button>
              <button v-if="auth.isAdmin" class="btn-ghost px-2 py-1 text-sm" @click="openEdit(p)">✏️</button>
              <button v-if="auth.isAdmin" class="btn-ghost px-2 py-1 text-sm text-red-600" @click="remove(p)">🗑️</button>
            </td>
          </tr>
          <tr v-if="!filtered.length"><td colspan="7" class="text-center text-slate-500 py-8">Sin productos</td></tr>
        </tbody>
      </table>
    </div>

    <!-- Modal -->
    <Modal v-model="showForm" :title="editing ? 'Editar producto' : 'Nuevo producto'">
      <form @submit.prevent="save" class="space-y-3" id="prod-form">
        <div>
          <label class="label">Nombre *</label>
          <input v-model="form.name" class="input" required />
        </div>
        <div>
          <label class="label">Descripción</label>
          <textarea v-model="form.description" rows="2" class="input"></textarea>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Valor neto (costo)</label>
            <input v-model.number="form.cost" type="number" min="0" step="0.01" class="input" placeholder="opcional" />
            <p class="text-xs text-slate-500 mt-1">Lo que pagaste / costo unitario.</p>
          </div>
          <div>
            <label class="label">Precio venta *</label>
            <input v-model.number="form.price" type="number" min="0" step="0.01" class="input" required />
            <p v-if="form.cost && form.price > form.cost" class="text-xs text-green-600 mt-1">
              Margen: +{{ formatMoney(form.price - form.cost) }} ({{ Math.round(((form.price - form.cost) / form.cost) * 100) }}%)
            </p>
          </div>
          <div>
            <label class="label">Stock *</label>
            <input v-model.number="form.stock" type="number" min="0" class="input" required />
          </div>
          <div>
            <label class="label">Stock mínimo</label>
            <input v-model.number="form.lowStock" type="number" min="0" class="input" />
          </div>
          <div>
            <label class="label">Categoría</label>
            <select v-model="form.categoryId" class="input">
              <option :value="null">— sin categoría —</option>
              <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
        </div>
        <div>
          <label class="label">Imagen</label>
          <input ref="fileInput" type="file" accept="image/*" class="input" />
          <p v-if="editing?.image" class="text-xs text-slate-500 mt-1">Imagen actual: <a :href="editing.image" target="_blank" class="text-brand-600">ver</a></p>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" form="prod-form" type="submit" :disabled="saving">{{ saving ? 'Guardando…' : 'Guardar' }}</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import Modal from '../components/Modal.vue';
import { useAuthStore } from '../stores/auth';
import { useNotifStore } from '../stores/notif';
import { formatMoney } from '../utils/format';

const auth = useAuthStore();
const notif = useNotifStore();

const products = ref([]);
const categories = ref([]);
const search = ref('');
const filterCat = ref('');
const onlyLow = ref(false);
const showForm = ref(false);
const editing = ref(null);
const saving = ref(false);
const fileInput = ref(null);
const form = ref(emptyForm());

function emptyForm() { return { name: '', description: '', price: 0, cost: null, stock: 0, lowStock: 5, categoryId: null }; }

const filtered = computed(() => {
  return products.value.filter((p) => {
    if (search.value && !p.name.toLowerCase().includes(search.value.toLowerCase())) return false;
    if (filterCat.value && p.categoryId !== Number(filterCat.value)) return false;
    if (onlyLow.value && p.stock > p.lowStock) return false;
    return true;
  });
});

async function load() {
  const [{ data: prods }, { data: cats }] = await Promise.all([
    api.get('/products'),
    api.get('/products/categories'),
  ]);
  products.value = prods;
  categories.value = cats;
}

function openCreate() { editing.value = null; form.value = emptyForm(); showForm.value = true; }
function openEdit(p) {
  editing.value = p;
  form.value = { name: p.name, description: p.description || '', price: p.price, cost: p.cost ?? null, stock: p.stock, lowStock: p.lowStock, categoryId: p.categoryId };
  showForm.value = true;
}

async function save() {
  saving.value = true;
  try {
    const fd = new FormData();
    Object.entries(form.value).forEach(([k, v]) => fd.append(k, v ?? ''));
    if (fileInput.value?.files?.[0]) fd.append('image', fileInput.value.files[0]);
    if (editing.value) {
      await api.put(`/products/${editing.value.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      notif.toast('Producto actualizado', 'success');
    } else {
      await api.post('/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      notif.toast('Producto creado', 'success');
    }
    showForm.value = false;
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al guardar', 'error');
  } finally { saving.value = false; }
}

async function importCsv(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const fd = new FormData();
  fd.append('file', file);
  try {
    const { data } = await api.post('/products/import-csv', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    let msg = `Creados: ${data.created} · Actualizados: ${data.updated}`;
    if (data.errors?.length) msg += ` · Errores: ${data.errors.length}`;
    notif.toast(msg, data.errors?.length ? 'warning' : 'success', 6000);
    await load();
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al importar CSV', 'error');
  } finally {
    e.target.value = '';
  }
}

async function pushToShopify(p) {
  try {
    await api.post(`/shopify/push/${p.id}`);
    notif.toast(`"${p.name}" enviado a Shopify`, 'success');
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error: ¿Configuraste Shopify?', 'error');
  }
}

async function remove(p) {
  if (!confirm(`¿Eliminar "${p.name}"?`)) return;
  await api.delete(`/products/${p.id}`);
  notif.toast('Producto eliminado', 'success');
  load();
}

onMounted(load);
</script>
