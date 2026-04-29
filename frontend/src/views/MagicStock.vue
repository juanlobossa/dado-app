<template>
  <div class="space-y-4">
    <!-- Header -->
    <div class="card p-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 class="font-semibold text-lg">🃏 Inventario de Cartas Magic</h3>
        <p class="text-xs text-slate-500">
          Buscador en vivo (Scryfall) e importador CSV.
          <span v-if="summary"> · <b>{{ summary.distinctCards }}</b> cartas distintas, <b>{{ summary.totalQuantity }}</b> unidades en stock.</span>
        </p>
      </div>
      <div class="flex items-center gap-2">
        <label class="btn-secondary cursor-pointer">
          📤 Importar CSV
          <input type="file" accept=".csv" class="hidden" @change="onCsv" />
        </label>
        <a class="btn-ghost text-xs" href="https://scryfall.com/docs/api" target="_blank">📖 Scryfall API</a>
      </div>
    </div>

    <!-- Buscador Scryfall -->
    <div class="card p-4 space-y-3">
      <div class="flex items-center gap-2 flex-wrap">
        <input v-model="searchQuery" @input="onSearchInput" @keydown.enter="doSearch"
               placeholder="Buscar carta… (ej: Lightning Bolt, set:neo, t:dragon)"
               class="input flex-1 min-w-[220px]" />
        <button class="btn-primary" @click="doSearch">Buscar</button>
        <span v-if="searching" class="text-xs text-slate-500">Buscando…</span>
        <span v-else-if="searchResults.length" class="text-xs text-slate-500">
          {{ searchTotal }} resultado{{ searchTotal === 1 ? '' : 's' }}
        </span>
      </div>

      <!-- Sugerencias autocomplete -->
      <div v-if="suggestions.length" class="flex flex-wrap gap-2">
        <button v-for="s in suggestions" :key="s"
                @click="searchQuery = s; doSearch()"
                class="badge bg-brand-100 text-brand-700 hover:bg-brand-200 cursor-pointer">
          {{ s }}
        </button>
      </div>

      <!-- Resultados -->
      <div v-if="searchResults.length" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div v-for="c in searchResults" :key="c.scryfallId"
             class="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-800 hover:shadow-md transition">
          <img v-if="c.imageUrlSmall" :src="c.imageUrlSmall" :alt="c.name" class="w-full aspect-[488/680] object-cover" />
          <div v-else class="aspect-[488/680] bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-3xl">🃏</div>
          <div class="p-2 text-xs space-y-1">
            <p class="font-semibold truncate" :title="c.name">{{ c.name }}</p>
            <p class="text-slate-500 truncate uppercase">{{ c.setCode }} · #{{ c.collectorNumber }}</p>
            <p v-if="c.priceUsd" class="text-slate-500">USD {{ c.priceUsd.toFixed(2) }}</p>
            <button class="btn-primary w-full text-xs py-1" @click="openAdd(c)">+ Añadir al stock</button>
          </div>
        </div>
      </div>
      <p v-else-if="searchQuery && !searching" class="text-sm text-slate-500">Sin resultados.</p>
    </div>

    <!-- Inventario propio -->
    <div class="card p-4">
      <div class="flex items-center justify-between gap-2 flex-wrap mb-3">
        <h4 class="font-semibold">Mi inventario</h4>
        <input v-model="invFilter" @input="loadInventoryDebounced"
               placeholder="Filtrar por nombre..." class="input max-w-xs" />
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
            <tr>
              <th class="px-3 py-2">Carta</th>
              <th>Set</th>
              <th>#</th>
              <th>Idioma</th>
              <th>Foil</th>
              <th>Cond.</th>
              <th class="text-center">Cant.</th>
              <th>USD</th>
              <th>Precio CLP</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in inventory.items" :key="row.id" class="border-t border-slate-100 dark:border-slate-700">
              <td class="px-3 py-2">
                <div class="flex items-center gap-2">
                  <img v-if="row.imageUrlSmall" :src="row.imageUrlSmall" class="w-8 h-11 object-cover rounded" />
                  <span class="font-medium">{{ row.name }}</span>
                </div>
              </td>
              <td class="uppercase">{{ row.setCode }}</td>
              <td>{{ row.collectorNumber }}</td>
              <td class="uppercase">{{ row.lang }}</td>
              <td>
                <span v-if="row.foil" class="badge bg-amber-100 text-amber-800">★ Foil</span>
                <span v-else class="text-slate-400">—</span>
              </td>
              <td>
                <select :value="row.condition" @change="updateRow(row, { condition: $event.target.value })" class="input py-1 text-xs">
                  <option v-for="c in CONDITIONS" :key="c" :value="c">{{ c }}</option>
                </select>
              </td>
              <td class="text-center">
                <input type="number" min="0" :value="row.quantity"
                       @change="updateRow(row, { quantity: $event.target.value })"
                       class="input w-16 text-center py-1" />
              </td>
              <td class="text-slate-500 text-xs">{{ row.priceUsd ? '$' + row.priceUsd.toFixed(2) : '—' }}</td>
              <td>
                <input type="number" min="0" :value="row.priceClp"
                       @change="updateRow(row, { priceClp: $event.target.value })"
                       placeholder="-" class="input w-24 py-1" />
              </td>
              <td class="text-right">
                <button class="btn-ghost text-red-600 text-sm" @click="removeRow(row)">🗑️</button>
              </td>
            </tr>
            <tr v-if="!inventory.items.length">
              <td colspan="10" class="px-3 py-6 text-center text-slate-400">
                Inventario vacío. Busca cartas arriba o importa un CSV.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="inventory.total > inventory.pageSize" class="flex justify-center items-center gap-3 mt-3 text-sm">
        <button class="btn-ghost" :disabled="invPage === 1" @click="changePage(invPage - 1)">←</button>
        <span>Página {{ invPage }} / {{ Math.ceil(inventory.total / inventory.pageSize) }}</span>
        <button class="btn-ghost" :disabled="invPage * inventory.pageSize >= inventory.total" @click="changePage(invPage + 1)">→</button>
      </div>
    </div>

    <!-- Modal añadir -->
    <Modal v-model="showAdd" title="Añadir al inventario">
      <div v-if="addCard" class="flex gap-4">
        <img v-if="addCard.imageUrlSmall" :src="addCard.imageUrl || addCard.imageUrlSmall" class="w-32 rounded-lg object-cover" />
        <div class="flex-1 space-y-3">
          <div>
            <p class="font-semibold">{{ addCard.name }}</p>
            <p class="text-xs text-slate-500 uppercase">{{ addCard.setCode }} · #{{ addCard.collectorNumber }} · {{ addCard.rarity }}</p>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="label">Cantidad</label>
              <input v-model.number="addForm.quantity" type="number" min="1" class="input" />
            </div>
            <div>
              <label class="label">Idioma</label>
              <select v-model="addForm.lang" class="input">
                <option value="en">Inglés</option>
                <option value="es">Español</option>
                <option value="ja">Japonés</option>
                <option value="de">Alemán</option>
                <option value="fr">Francés</option>
                <option value="it">Italiano</option>
                <option value="pt">Portugués</option>
              </select>
            </div>
            <div>
              <label class="label">Condición</label>
              <select v-model="addForm.condition" class="input">
                <option v-for="c in CONDITIONS" :key="c" :value="c">{{ c }}</option>
              </select>
            </div>
            <div>
              <label class="label">Precio venta CLP</label>
              <input v-model.number="addForm.priceClp" type="number" min="0" class="input" placeholder="opcional" />
            </div>
          </div>
          <label class="flex items-center gap-2 text-sm">
            <input v-model="addForm.foil" type="checkbox"
                   :disabled="addCard.foilAvailable === false" />
            ★ Foil
            <span v-if="addCard.priceUsdFoil" class="text-xs text-slate-500">(USD {{ addCard.priceUsdFoil.toFixed(2) }})</span>
          </label>
        </div>
      </div>
      <template #footer>
        <button class="btn-secondary" @click="showAdd = false">Cancelar</button>
        <button class="btn-primary" @click="confirmAdd">Añadir</button>
      </template>
    </Modal>

    <!-- Modal CSV resultado -->
    <Modal v-model="showCsvResult" title="Resultado de importación">
      <div v-if="csvResult" class="space-y-2 text-sm">
        <p>✅ Añadidas: <b>{{ csvResult.added }}</b> de {{ csvResult.total }}</p>
        <div v-if="csvResult.errors?.length" class="max-h-60 overflow-y-auto bg-red-50 dark:bg-red-900/20 p-2 rounded text-xs">
          <p class="font-semibold text-red-700 dark:text-red-300 mb-1">Errores ({{ csvResult.errors.length }}):</p>
          <ul class="list-disc list-inside space-y-0.5">
            <li v-for="(e, i) in csvResult.errors" :key="i">{{ e }}</li>
          </ul>
        </div>
      </div>
      <template #footer>
        <button class="btn-primary" @click="showCsvResult = false">Cerrar</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api/axios';
import Modal from '../components/Modal.vue';
import { useNotifStore } from '../stores/notif';

const notif = useNotifStore();
const CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG'];

// ----- Búsqueda Scryfall -----
const searchQuery = ref('');
const searching = ref(false);
const searchResults = ref([]);
const searchTotal = ref(0);
const suggestions = ref([]);
let searchDebounce = null;
let acDebounce = null;

function onSearchInput() {
  clearTimeout(acDebounce);
  acDebounce = setTimeout(autocomplete, 250);
  clearTimeout(searchDebounce);
  if (searchQuery.value.length >= 3) {
    searchDebounce = setTimeout(doSearch, 500);
  }
}

async function autocomplete() {
  if (searchQuery.value.length < 2) { suggestions.value = []; return; }
  try {
    const { data } = await api.get('/magic/autocomplete', { params: { q: searchQuery.value } });
    suggestions.value = (data || []).slice(0, 6);
  } catch { suggestions.value = []; }
}

async function doSearch() {
  if (!searchQuery.value.trim()) return;
  searching.value = true;
  try {
    const { data } = await api.get('/magic/search', { params: { q: searchQuery.value } });
    searchResults.value = data.data || [];
    searchTotal.value = data.totalCards || 0;
    suggestions.value = [];
  } catch (e) {
    notif.toast('Error al buscar en Scryfall', 'error');
  } finally {
    searching.value = false;
  }
}

// ----- Modal añadir -----
const showAdd = ref(false);
const addCard = ref(null);
const addForm = ref({});
function openAdd(card) {
  addCard.value = card;
  addForm.value = {
    quantity: 1,
    lang: 'en',
    condition: 'NM',
    foil: false,
    priceClp: null,
  };
  showAdd.value = true;
}
async function confirmAdd() {
  try {
    await api.post('/magic', {
      scryfallId: addCard.value.scryfallId,
      ...addForm.value,
    });
    notif.toast(`+${addForm.value.quantity} ${addCard.value.name}`, 'success');
    showAdd.value = false;
    loadInventory();
    loadSummary();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al añadir', 'error');
  }
}

// ----- Inventario -----
const inventory = ref({ items: [], total: 0, page: 1, pageSize: 50 });
const summary = ref(null);
const invPage = ref(1);
const invFilter = ref('');
let invDebounce = null;

function loadInventoryDebounced() {
  clearTimeout(invDebounce);
  invDebounce = setTimeout(() => { invPage.value = 1; loadInventory(); }, 350);
}

async function loadInventory() {
  try {
    const { data } = await api.get('/magic', { params: { q: invFilter.value, page: invPage.value, pageSize: 50 } });
    inventory.value = data;
  } catch (e) {
    notif.toast('Error al cargar inventario', 'error');
  }
}

async function loadSummary() {
  try { summary.value = (await api.get('/magic/summary')).data; } catch {}
}

function changePage(p) { invPage.value = p; loadInventory(); }

async function updateRow(row, patch) {
  try {
    await api.put(`/magic/${row.id}`, patch);
    Object.assign(row, patch);
    loadSummary();
  } catch {
    notif.toast('Error al actualizar', 'error');
    loadInventory();
  }
}

async function removeRow(row) {
  if (!confirm(`¿Eliminar ${row.name} (${row.setCode.toUpperCase()}) del inventario?`)) return;
  try {
    await api.delete(`/magic/${row.id}`);
    notif.toast('Eliminado', 'success');
    loadInventory();
    loadSummary();
  } catch {
    notif.toast('Error al eliminar', 'error');
  }
}

// ----- CSV import -----
const showCsvResult = ref(false);
const csvResult = ref(null);
async function onCsv(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const fd = new FormData();
  fd.append('file', file);
  notif.toast('Importando CSV (puede tardar varios segundos)…', 'info');
  try {
    const { data } = await api.post('/magic/import-csv', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    csvResult.value = data;
    showCsvResult.value = true;
    loadInventory();
    loadSummary();
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al importar', 'error');
  }
}

onMounted(() => { loadInventory(); loadSummary(); });
</script>
