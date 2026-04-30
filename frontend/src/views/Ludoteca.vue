<template>
  <div class="space-y-4">
    <!-- Header con resumen y tabs -->
    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-semibold text-lg">🎲 Ludoteca</h3>
          <p class="text-xs text-slate-500" v-if="summary">
            <b>{{ summary.games }}</b> juegos · <b>{{ summary.copies }}</b> copias ·
            <span class="text-green-600">{{ summary.available }} disponibles</span> ·
            <span class="text-red-600">{{ summary.activeLoans }} prestadas</span>
          </p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button class="btn-primary touch-lg" @click="openNewLoan()">+ Nuevo préstamo</button>
          <button class="btn-secondary touch-lg" @click="openGameForm()">+ Nuevo juego</button>
          <label class="btn-secondary touch-lg cursor-pointer">
            📤 Importar CSV
            <input type="file" accept=".csv" class="hidden" @change="onCsv" />
          </label>
          <button class="btn-ghost text-xs" @click="showCsvHelp = true">ℹ️ Formato CSV</button>
        </div>
      </div>
      <!-- Tabs -->
      <div class="flex gap-1 border-b border-slate-200 dark:border-slate-700 -mb-4 overflow-x-auto">
        <button v-for="t in tabs" :key="t.id" @click="tab = t.id"
                class="px-4 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition"
                :class="tab === t.id ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'">
          {{ t.label }}
        </button>
      </div>
    </div>

    <!-- TAB: Préstamos activos (cards) -->
    <div v-if="tab === 'active'" class="space-y-3">
      <input v-model="loanFilter" @input="loadLoansDebounced"
             placeholder="Buscar por nombre, RUT o teléfono…" class="input max-w-md" />
      <div v-if="!loans.items.length" class="card p-6 text-center text-slate-400">
        🎉 No hay juegos prestados ahora mismo.
      </div>
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div v-for="l in loans.items" :key="l.id"
             class="card p-4 border-l-4 space-y-2"
             :class="isOverdue(l) ? 'border-red-500' : 'border-amber-400'">
          <div class="flex items-start gap-3">
            <img v-if="l.copy?.game?.image" :src="l.copy.game.image" class="w-16 h-16 object-cover rounded-lg" />
            <div class="w-16 h-16 bg-brand-100 rounded-lg flex items-center justify-center text-2xl flex-shrink-0" v-else>🎲</div>
            <div class="flex-1 min-w-0">
              <p class="font-semibold truncate">{{ l.copy?.game?.name }}</p>
              <p class="text-xs uppercase font-mono text-slate-500">{{ l.copy?.code }}</p>
              <span v-if="isOverdue(l)" class="badge bg-red-100 text-red-700 mt-1">⚠ Atrasado</span>
              <span v-else class="badge bg-amber-100 text-amber-800 mt-1">En préstamo</span>
            </div>
          </div>
          <div class="text-sm space-y-0.5 pt-2 border-t border-slate-100 dark:border-slate-700">
            <p>👤 <b>{{ l.customerName }}</b></p>
            <p v-if="l.customerDoc" class="text-xs text-slate-500">RUT: {{ l.customerDoc }}</p>
            <p v-if="l.customerPhone" class="text-xs text-slate-500">📞 {{ l.customerPhone }}</p>
            <p class="text-xs text-slate-500">Desde: {{ fmtDate(l.loanedAt) }}</p>
            <p v-if="l.dueAt" class="text-xs" :class="isOverdue(l) ? 'text-red-600 font-medium' : 'text-slate-500'">
              Devolución: {{ fmtDate(l.dueAt) }}
            </p>
            <p v-if="l.observations" class="text-xs italic text-slate-600 dark:text-slate-400 mt-1">
              "{{ l.observations }}"
            </p>
          </div>
          <button class="btn-primary w-full touch-lg mt-2" @click="returnLoan(l)">
            ✅ Marcar devuelto
          </button>
        </div>
      </div>
    </div>

    <!-- TAB: Catálogo de juegos -->
    <div v-if="tab === 'catalog'" class="space-y-3">
      <input v-model="gameFilter" placeholder="Filtrar juegos…" class="input max-w-md" />
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <div v-for="g in filteredGames" :key="g.id" class="card p-4 space-y-3">
          <div class="flex gap-3">
            <img v-if="g.image" :src="g.image" class="w-20 h-20 object-cover rounded-lg" />
            <div class="w-20 h-20 bg-brand-100 rounded-lg flex items-center justify-center text-3xl flex-shrink-0" v-else>🎲</div>
            <div class="flex-1 min-w-0">
              <p class="font-semibold truncate">{{ g.name }}</p>
              <p v-if="g.minPlayers || g.maxPlayers" class="text-xs text-slate-500">
                👥 {{ g.minPlayers }}{{ g.maxPlayers ? '–' + g.maxPlayers : '+' }} jugadores
              </p>
              <p v-if="g.durationMin" class="text-xs text-slate-500">⏱️ {{ g.durationMin }} min</p>
              <div class="flex gap-1 mt-1 flex-wrap">
                <span class="badge bg-green-100 text-green-700">{{ g.availableCopies }} libre{{ g.availableCopies === 1 ? '' : 's' }}</span>
                <span v-if="g.loanedCopies > 0" class="badge bg-red-100 text-red-700">{{ g.loanedCopies }} prestada{{ g.loanedCopies === 1 ? '' : 's' }}</span>
              </div>
            </div>
          </div>

          <!-- Lista de copias -->
          <div class="space-y-1 text-xs">
            <div v-for="c in g.copies" :key="c.id"
                 class="flex items-center justify-between gap-2 p-2 rounded bg-slate-50 dark:bg-slate-800/50">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-mono font-semibold">{{ c.code }}</span>
                <span class="badge text-[10px]" :class="copyBadge(c.status)">{{ STATUS_LABEL[c.status] }}</span>
                <span v-if="c.condition !== 'GOOD'" class="badge text-[10px] bg-amber-100 text-amber-700">{{ COND_LABEL[c.condition] }}</span>
              </div>
              <div class="flex gap-1 flex-shrink-0">
                <button v-if="c.status === 'AVAILABLE'" class="btn-primary py-1 px-2 text-xs" @click="openNewLoan(c, g)">Prestar</button>
                <button class="btn-ghost py-1 px-2 text-xs" @click="editCopy(c, g)" title="Editar copia">✏️</button>
              </div>
            </div>
            <button class="btn-ghost w-full py-1 text-xs" @click="addCopy(g)">+ Añadir copia</button>
          </div>

          <div class="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
            <button class="btn-ghost text-xs flex-1" @click="openGameForm(g)">✏️ Editar juego</button>
            <button v-if="auth.isAdmin" class="btn-ghost text-xs text-red-600" @click="deleteGame(g)">🗑️</button>
          </div>
        </div>
      </div>
      <p v-if="!filteredGames.length" class="text-center text-slate-400 py-6">No hay juegos. Crea uno con "+ Nuevo juego".</p>
    </div>

    <!-- TAB: Historial -->
    <div v-if="tab === 'history'" class="space-y-3">
      <input v-model="loanFilter" @input="loadLoansDebounced"
             placeholder="Buscar histórico…" class="input max-w-md" />
      <div class="card overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
            <tr><th class="px-3 py-2">Juego</th><th>Copia</th><th>Cliente</th><th>RUT</th><th>Tel.</th><th>Préstamo</th><th>Devolución</th><th>Estado</th></tr>
          </thead>
          <tbody>
            <tr v-for="l in loans.items" :key="l.id" class="border-t border-slate-100 dark:border-slate-700">
              <td class="px-3 py-2">{{ l.copy?.game?.name }}</td>
              <td class="font-mono text-xs">{{ l.copy?.code }}</td>
              <td>{{ l.customerName }}</td>
              <td class="text-xs">{{ l.customerDoc || '—' }}</td>
              <td class="text-xs">{{ l.customerPhone || '—' }}</td>
              <td class="text-xs">{{ fmtDate(l.loanedAt) }}</td>
              <td class="text-xs">{{ l.returnedAt ? fmtDate(l.returnedAt) : '—' }}</td>
              <td>
                <span class="badge" :class="l.status === 'ACTIVE' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-700'">
                  {{ l.status === 'ACTIVE' ? 'Activo' : 'Devuelto' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!loans.items.length" class="text-center text-slate-400 py-6">Sin registros.</p>
      </div>
    </div>

    <!-- Modal: nuevo/editar juego -->
    <Modal v-model="showGameForm" :title="gameForm.id ? 'Editar juego' : 'Nuevo juego'">
      <form id="game-form" @submit.prevent="saveGame" class="space-y-3">
        <div>
          <label class="label">Nombre *</label>
          <input v-model="gameForm.name" class="input" required />
        </div>
        <div>
          <label class="label">Descripción</label>
          <textarea v-model="gameForm.description" rows="2" class="input"></textarea>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div>
            <label class="label">Min jug.</label>
            <input v-model.number="gameForm.minPlayers" type="number" min="1" class="input" />
          </div>
          <div>
            <label class="label">Max jug.</label>
            <input v-model.number="gameForm.maxPlayers" type="number" min="1" class="input" />
          </div>
          <div>
            <label class="label">Duración (min)</label>
            <input v-model.number="gameForm.durationMin" type="number" min="1" class="input" />
          </div>
        </div>
        <div>
          <label class="label">Categoría</label>
          <input v-model="gameForm.category" class="input" placeholder="ej: estrategia, familia, party" />
        </div>
        <div>
          <label class="label">Imagen</label>
          <input ref="gameImage" type="file" accept="image/*" class="input" />
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showGameForm = false">Cancelar</button>
        <button class="btn-primary" form="game-form" type="submit">Guardar</button>
      </template>
    </Modal>

    <!-- Modal: añadir copia -->
    <Modal v-model="showCopyForm" :title="copyForm.id ? `Editar copia ${copyForm.code}` : 'Nueva copia'">
      <form id="copy-form" @submit.prevent="saveCopy" class="space-y-3">
        <div>
          <label class="label">Código</label>
          <input v-model="copyForm.code" class="input font-mono" :placeholder="copyForm.id ? '' : 'Se genera automático si lo dejas vacío'" />
          <p class="text-xs text-slate-500 mt-1">Identificador único físico (ej: CATAN-01).</p>
        </div>
        <div>
          <label class="label">Condición</label>
          <select v-model="copyForm.condition" class="input">
            <option value="GOOD">Buena</option>
            <option value="FAIR">Aceptable</option>
            <option value="DAMAGED">Dañada</option>
            <option value="LOST">Perdida</option>
          </select>
        </div>
        <div v-if="copyForm.id">
          <label class="label">Estado</label>
          <select v-model="copyForm.status" class="input" :disabled="copyForm.status === 'LOANED'">
            <option value="AVAILABLE">Disponible</option>
            <option value="MAINTENANCE">En mantenimiento</option>
            <option value="LOST">Perdida</option>
            <option v-if="copyForm.status === 'LOANED'" value="LOANED">Prestada (no editable)</option>
          </select>
        </div>
        <div>
          <label class="label">Notas</label>
          <textarea v-model="copyForm.notes" rows="2" class="input"></textarea>
        </div>
      </form>
      <template #footer>
        <button v-if="copyForm.id && copyForm.status !== 'LOANED'" class="btn-danger mr-auto" @click="deleteCopy">Eliminar</button>
        <button class="btn-secondary" @click="showCopyForm = false">Cancelar</button>
        <button class="btn-primary" form="copy-form" type="submit">Guardar</button>
      </template>
    </Modal>

    <!-- Modal: nuevo préstamo -->
    <Modal v-model="showLoanForm" title="Registrar préstamo">
      <form id="loan-form" @submit.prevent="saveLoan" class="space-y-3">
        <div>
          <label class="label">Juego / copia *</label>
          <div class="relative">
            <input v-model="copySearch" @focus="copyDropdownOpen = true" @input="copyDropdownOpen = true"
                   :placeholder="selectedCopyLabel || 'Buscar juego o código (ej: catan, CAT-01)…'"
                   class="input" autocomplete="off" />
            <button v-if="loanForm.copyId" type="button"
                    class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500 px-2"
                    @click="clearCopySelection" title="Limpiar">✕</button>
            <div v-if="copyDropdownOpen && filteredCopyOptions.length"
                 class="absolute z-20 mt-1 w-full max-h-72 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg shadow-xl">
              <div v-for="g in filteredCopyOptions" :key="g.id">
                <p class="px-3 py-1 text-xs font-semibold text-slate-500 bg-slate-50 dark:bg-slate-900/50">{{ g.name }}</p>
                <button v-for="c in g.copies" :key="c.id" type="button"
                        class="w-full text-left px-3 py-2 hover:bg-brand-50 dark:hover:bg-brand-900/20 flex justify-between items-center"
                        @click="selectCopy(g, c)">
                  <span class="font-mono text-sm">{{ c.code }}</span>
                  <span v-if="c.condition !== 'GOOD'" class="badge text-[10px] bg-amber-100 text-amber-700">{{ COND_LABEL[c.condition] }}</span>
                </button>
              </div>
            </div>
            <div v-else-if="copyDropdownOpen && copySearch && !filteredCopyOptions.length"
                 class="absolute z-20 mt-1 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg shadow-xl p-3 text-sm text-slate-500 text-center">
              No hay copias disponibles que coincidan con "{{ copySearch }}"
            </div>
          </div>
          <p v-if="selectedCopyLabel" class="text-xs text-green-600 mt-1">✅ Seleccionado: <b>{{ selectedCopyLabel }}</b></p>
        </div>
        <div>
          <label class="label">Nombre del cliente *</label>
          <input v-model="loanForm.customerName" class="input" required />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label class="label">RUT</label>
            <input v-model="loanForm.customerDoc" class="input" placeholder="12.345.678-9" />
          </div>
          <div>
            <label class="label">Teléfono</label>
            <input v-model="loanForm.customerPhone" class="input" placeholder="+56 9 1234 5678" />
          </div>
        </div>
        <p class="text-xs text-slate-500 -mt-1">Debes ingresar al menos uno de los dos.</p>
        <div>
          <label class="label">Fecha de devolución (opcional)</label>
          <input v-model="loanForm.dueAt" type="datetime-local" class="input" />
        </div>
        <div>
          <label class="label">Observaciones</label>
          <textarea v-model="loanForm.observations" rows="2" class="input"
                    placeholder="ej: faltan 2 fichas, devolver caja sellada…"></textarea>
        </div>
      </form>
      <template #footer>
        <button class="btn-secondary" @click="showLoanForm = false">Cancelar</button>
        <button class="btn-primary" form="loan-form" type="submit">Registrar préstamo</button>
      </template>
    </Modal>

    <!-- Modal: ayuda CSV -->
    <Modal v-model="showCsvHelp" title="Formato CSV - Ludoteca">
      <div class="space-y-3 text-sm">
        <p>El archivo CSV debe tener una cabecera con al menos la columna <b>Name</b> (o <b>Nombre</b>).</p>
        <p>Columnas reconocidas (cualquier orden, mayúsculas/minúsculas indiferentes):</p>
        <ul class="list-disc list-inside text-xs space-y-0.5 bg-slate-50 dark:bg-slate-800 p-3 rounded">
          <li><b>Name</b> / Nombre / Juego — <i>obligatoria</i></li>
          <li><b>Description</b> / Descripcion</li>
          <li><b>MinPlayers</b> / Min</li>
          <li><b>MaxPlayers</b> / Max</li>
          <li><b>Duration</b> / Duracion / Minutos</li>
          <li><b>Category</b> / Categoria</li>
          <li><b>Copies</b> / Copias / Cantidad — número de copias a crear (default: 1)</li>
          <li><b>Code</b> / Prefijo — prefijo personalizado para los códigos (ej: "CAT" → CAT-01, CAT-02)</li>
        </ul>
        <p class="text-xs">Ejemplo:</p>
        <pre class="text-xs bg-slate-900 text-green-400 p-3 rounded overflow-x-auto">Name,MinPlayers,MaxPlayers,Duration,Category,Copies
Catan,3,4,90,Estrategia,2
Carcassonne,2,5,45,Familia,1
Dixit,3,6,30,Party,3
Pandemic,2,4,60,Cooperativo,1</pre>
        <p class="text-xs text-slate-500">
          Si el juego ya existe (por nombre), no se duplica — solo se le añaden las nuevas copias.
          Si no especificas <b>Copies</b>, se crea 1 copia por juego.
        </p>
      </div>
      <template #footer>
        <button class="btn-primary" @click="showCsvHelp = false">Cerrar</button>
      </template>
    </Modal>

    <!-- Modal: resultado CSV -->
    <Modal v-model="showCsvResult" title="Resultado de importación">
      <div v-if="csvResult" class="space-y-2 text-sm">
        <p>✅ Juegos creados: <b>{{ csvResult.gamesCreated }}</b></p>
        <p>📋 Copias creadas: <b>{{ csvResult.copiesCreated }}</b></p>
        <p class="text-xs text-slate-500">De {{ csvResult.total }} fila{{ csvResult.total === 1 ? '' : 's' }} procesada{{ csvResult.total === 1 ? '' : 's' }}.</p>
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

    <!-- Modal: devolución -->
    <Modal v-model="showReturnForm" title="Devolución de juego">
      <div v-if="returnTarget" class="space-y-3">
        <p>
          Devolución de <b>{{ returnTarget.copy?.game?.name }}</b>
          <span class="font-mono text-xs">({{ returnTarget.copy?.code }})</span>
          por <b>{{ returnTarget.customerName }}</b>.
        </p>
        <div>
          <label class="label">Observaciones de devolución</label>
          <textarea v-model="returnObs" rows="3" class="input"
                    placeholder="ej: caja en buen estado, faltan 2 cartas…"></textarea>
        </div>
      </div>
      <template #footer>
        <button class="btn-secondary" @click="showReturnForm = false">Cancelar</button>
        <button class="btn-primary" @click="confirmReturn">✅ Confirmar devolución</button>
      </template>
    </Modal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import api from '../api/axios';
import Modal from '../components/Modal.vue';
import { useAuthStore } from '../stores/auth';
import { useNotifStore } from '../stores/notif';

const auth = useAuthStore();
const notif = useNotifStore();

const tabs = [
  { id: 'active', label: '🎲 Préstamos activos' },
  { id: 'catalog', label: '📚 Catálogo' },
  { id: 'history', label: '📜 Historial' },
];
const tab = ref('active');

const STATUS_LABEL = { AVAILABLE: 'Disponible', LOANED: 'Prestada', MAINTENANCE: 'Mantenimiento', LOST: 'Perdida' };
const COND_LABEL = { GOOD: 'Buena', FAIR: 'Aceptable', DAMAGED: 'Dañada', LOST: 'Perdida' };

function copyBadge(s) {
  return ({
    AVAILABLE: 'bg-green-100 text-green-700',
    LOANED: 'bg-red-100 text-red-700',
    MAINTENANCE: 'bg-amber-100 text-amber-800',
    LOST: 'bg-slate-200 text-slate-600',
  })[s] || 'bg-slate-100';
}

const summary = ref(null);
const games = ref([]);
const loans = ref({ items: [], total: 0 });
const gameFilter = ref('');
const loanFilter = ref('');

const filteredGames = computed(() => {
  if (!gameFilter.value) return games.value;
  const q = gameFilter.value.toLowerCase();
  return games.value.filter((g) => g.name.toLowerCase().includes(q));
});

const availableGroups = computed(() =>
  games.value
    .map((g) => ({ ...g, copies: g.copies.filter((c) => c.status === 'AVAILABLE') }))
    .filter((g) => g.copies.length)
);

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

function isOverdue(loan) {
  return loan.dueAt && new Date(loan.dueAt) < new Date() && loan.status === 'ACTIVE';
}

// ---- Loaders ----
async function loadSummary() {
  try { summary.value = (await api.get('/ludoteca/summary')).data; } catch {}
}
async function loadGames() {
  try { games.value = (await api.get('/ludoteca/games')).data; } catch (e) { notif.toast('Error al cargar juegos', 'error'); }
}
async function loadLoans() {
  const status = tab.value === 'active' ? 'ACTIVE' : undefined;
  try {
    const { data } = await api.get('/ludoteca/loans', { params: { status, q: loanFilter.value } });
    loans.value = data;
  } catch { notif.toast('Error al cargar préstamos', 'error'); }
}
let loanDebounce;
function loadLoansDebounced() {
  clearTimeout(loanDebounce);
  loanDebounce = setTimeout(loadLoans, 300);
}

async function reloadAll() {
  await Promise.all([loadSummary(), loadGames(), loadLoans()]);
}

// ---- Game form ----
const showGameForm = ref(false);
const gameForm = ref({});
const gameImage = ref(null);

function openGameForm(g = null) {
  gameForm.value = g
    ? { id: g.id, name: g.name, description: g.description, minPlayers: g.minPlayers, maxPlayers: g.maxPlayers, durationMin: g.durationMin, category: g.category }
    : { name: '', description: '', minPlayers: null, maxPlayers: null, durationMin: null, category: '' };
  showGameForm.value = true;
}

async function saveGame() {
  const fd = new FormData();
  for (const [k, v] of Object.entries(gameForm.value)) {
    if (v != null && v !== '' && k !== 'id') fd.append(k, v);
  }
  const file = gameImage.value?.files?.[0];
  if (file) fd.append('image', file);
  try {
    if (gameForm.value.id) {
      await api.put(`/ludoteca/games/${gameForm.value.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    } else {
      await api.post('/ludoteca/games', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    }
    notif.toast('Juego guardado', 'success');
    showGameForm.value = false;
    if (gameImage.value) gameImage.value.value = '';
    await loadGames(); await loadSummary();
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

async function deleteGame(g) {
  if (!confirm(`¿Eliminar "${g.name}" y todas sus copias?`)) return;
  try {
    await api.delete(`/ludoteca/games/${g.id}`);
    notif.toast('Juego eliminado', 'success');
    await reloadAll();
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

// ---- Copy form ----
const showCopyForm = ref(false);
const copyForm = ref({});
let copyTargetGame = null;

function addCopy(g) {
  copyTargetGame = g;
  copyForm.value = { code: '', condition: 'GOOD', notes: '' };
  showCopyForm.value = true;
}
function editCopy(c, g) {
  copyTargetGame = g;
  copyForm.value = { id: c.id, code: c.code, condition: c.condition, status: c.status, notes: c.notes || '' };
  showCopyForm.value = true;
}
async function saveCopy() {
  try {
    if (copyForm.value.id) {
      await api.put(`/ludoteca/copies/${copyForm.value.id}`, copyForm.value);
    } else {
      await api.post(`/ludoteca/games/${copyTargetGame.id}/copies`, copyForm.value);
    }
    notif.toast('Copia guardada', 'success');
    showCopyForm.value = false;
    await loadGames(); await loadSummary();
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}
async function deleteCopy() {
  if (!confirm(`¿Eliminar copia ${copyForm.value.code}?`)) return;
  try {
    await api.delete(`/ludoteca/copies/${copyForm.value.id}`);
    notif.toast('Copia eliminada', 'success');
    showCopyForm.value = false;
    await loadGames(); await loadSummary();
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

// ---- Loan form ----
const showLoanForm = ref(false);
const loanForm = ref({});
const copySearch = ref('');
const copyDropdownOpen = ref(false);
const selectedCopyLabel = ref('');

const filteredCopyOptions = computed(() => {
  const q = copySearch.value.trim().toLowerCase();
  if (!q) return availableGroups.value;
  return availableGroups.value
    .map((g) => {
      const gameMatches = g.name.toLowerCase().includes(q);
      const copies = gameMatches ? g.copies : g.copies.filter((c) => c.code.toLowerCase().includes(q));
      return copies.length ? { ...g, copies } : null;
    })
    .filter(Boolean);
});

function selectCopy(game, copy) {
  loanForm.value.copyId = copy.id;
  selectedCopyLabel.value = `${game.name} · ${copy.code}`;
  copySearch.value = '';
  copyDropdownOpen.value = false;
}

function clearCopySelection() {
  loanForm.value.copyId = '';
  selectedCopyLabel.value = '';
  copySearch.value = '';
}

// Cierra el dropdown al hacer click fuera
function onDocClick(e) {
  if (!e.target.closest('.relative')) copyDropdownOpen.value = false;
}
onMounted(() => document.addEventListener('click', onDocClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocClick));

function openNewLoan(copy = null, game = null) {
  loanForm.value = {
    copyId: copy?.id || '',
    customerName: '',
    customerDoc: '',
    customerPhone: '',
    dueAt: '',
    observations: '',
  };
  selectedCopyLabel.value = copy && game ? `${game.name} · ${copy.code}` : '';
  copySearch.value = '';
  copyDropdownOpen.value = false;
  showLoanForm.value = true;
}

async function saveLoan() {
  if (!loanForm.value.customerDoc?.trim() && !loanForm.value.customerPhone?.trim()) {
    notif.toast('Debes ingresar RUT o teléfono', 'error');
    return;
  }
  try {
    await api.post('/ludoteca/loans', loanForm.value);
    notif.toast('Préstamo registrado', 'success');
    showLoanForm.value = false;
    await reloadAll();
    tab.value = 'active';
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

// ---- CSV Import ----
const showCsvHelp = ref(false);
const showCsvResult = ref(false);
const csvResult = ref(null);

async function onCsv(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const fd = new FormData();
  fd.append('file', file);
  notif.toast('Importando CSV…', 'info');
  try {
    const { data } = await api.post('/ludoteca/import-csv', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    csvResult.value = data;
    showCsvResult.value = true;
    await reloadAll();
  } catch (err) {
    notif.toast(err.response?.data?.error || 'Error al importar CSV', 'error');
  }
}

// ---- Return ----
const showReturnForm = ref(false);
const returnTarget = ref(null);
const returnObs = ref('');

function returnLoan(l) {
  returnTarget.value = l;
  returnObs.value = l.observations || '';
  showReturnForm.value = true;
}

async function confirmReturn() {
  try {
    await api.post(`/ludoteca/loans/${returnTarget.value.id}/return`, { observations: returnObs.value });
    notif.toast('Devolución registrada', 'success');
    showReturnForm.value = false;
    await reloadAll();
  } catch (e) { notif.toast(e.response?.data?.error || 'Error', 'error'); }
}

onMounted(reloadAll);
</script>

<style scoped>
.touch-lg { min-height: 44px; }
</style>
