<template>
  <div class="space-y-6">
    <!-- Accesos rápidos -->
    <div>
      <h3 class="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Accesos rápidos</h3>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        <router-link v-for="m in modules" :key="m.to" :to="m.to"
                     class="card p-4 flex flex-col items-center justify-center text-center gap-2 hover:shadow-lg hover:-translate-y-0.5 transition active:scale-95"
                     :style="{ borderTop: `3px solid ${m.color}` }">
          <span class="text-3xl sm:text-4xl">{{ m.icon }}</span>
          <span class="text-xs sm:text-sm font-medium leading-tight">{{ m.label }}</span>
        </router-link>
      </div>
    </div>

    <!-- KPIs -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <KpiCard title="Ventas hoy" :value="formatMoney(summary?.today.total)" :sub="`${summary?.today.count || 0} ventas`" icon="💰" tone="green" />
      <KpiCard title="Ventas mes" :value="formatMoney(summary?.month.total)" :sub="`${summary?.month.count || 0} ventas`" icon="📈" tone="brand" />
      <KpiCard title="Productos" :value="summary?.products.total" :sub="`${summary?.products.lowStockCount || 0} con stock bajo`" icon="📦" tone="amber" />
      <KpiCard title="Mesas ocupadas" :value="`${summary?.tables.occupied || 0} / ${summary?.tables.total || 0}`" :sub="`${summary?.tables.reserved || 0} reservadas`" icon="🪑" tone="red" />
    </div>

    <!-- Charts -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-5 lg:col-span-2">
        <div class="flex justify-between items-center mb-4">
          <h3 class="font-semibold">Ventas por día (últimos 14)</h3>
        </div>
        <Line v-if="dailyData" :data="dailyData" :options="chartOptions" />
      </div>

      <div class="card p-5">
        <h3 class="font-semibold mb-4">Top productos</h3>
        <Doughnut v-if="topData" :data="topData" :options="doughnutOptions" />
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="card p-5">
        <h3 class="font-semibold mb-4">Ventas por mes</h3>
        <Bar v-if="monthlyData" :data="monthlyData" :options="chartOptions" />
      </div>

      <div class="card p-5">
        <h3 class="font-semibold mb-4">Stock crítico</h3>
        <div v-if="!summary?.lowStock.length" class="text-sm text-slate-500 py-8 text-center">Todo en orden ✅</div>
        <table v-else class="w-full text-sm">
          <thead class="text-left text-xs uppercase text-slate-500">
            <tr><th class="py-2">Producto</th><th>Stock</th><th>Mínimo</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in summary.lowStock" :key="p.id" class="border-t border-slate-100 dark:border-slate-700">
              <td class="py-2">{{ p.name }}</td>
              <td><span class="badge bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">{{ p.stock }}</span></td>
              <td class="text-slate-500">{{ p.lowStock }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import api from '../api/axios';
import { Chart, Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler } from 'chart.js';
import { Line, Bar, Doughnut } from 'vue-chartjs';
import KpiCard from '../components/KpiCard.vue';
import { formatMoney } from '../utils/format';
import { useAuthStore } from '../stores/auth';

Chart.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler);

const auth = useAuthStore();

const allModules = [
  { to: '/sales',          icon: '🛒', label: 'Punto de Venta',  color: '#22c55e', staff: true },
  { to: '/sales/history',  icon: '📜', label: 'Historial Ventas', color: '#0ea5e9', staff: true },
  { to: '/products',       icon: '📦', label: 'Productos',       color: '#f59e0b', staff: true },
  { to: '/tables',         icon: '🗺️', label: 'Mesas',           color: '#ef4444', staff: true },
  { to: '/reservations',   icon: '📅', label: 'Reservas',        color: '#8b5cf6', staff: true },
  { to: '/ludoteca',       icon: '🎲', label: 'Ludoteca',        color: '#6b3f1f', staff: true },
  { to: '/magic',          icon: '🃏', label: 'Cartas Magic',    color: '#06b6d4', staff: true },
  { to: '/users',          icon: '👥', label: 'Usuarios',        color: '#64748b', admin: true },
  { to: '/backups',        icon: '💾', label: 'Backups',         color: '#10b981', admin: true },
  { to: '/shopify',        icon: '🛍️', label: 'Shopify',         color: '#95bf47', admin: true },
];

const modules = computed(() =>
  allModules.filter((m) => (m.admin ? auth.isAdmin : m.staff ? auth.isStaff : true))
);

const summary = ref(null);
const daily = ref([]);
const monthly = ref([]);
const top = ref([]);

const chartOptions = { responsive: true, maintainAspectRatio: true, plugins: { legend: { display: false } } };
const doughnutOptions = { responsive: true, plugins: { legend: { position: 'bottom' } } };

const dailyData = computed(() => daily.value.length ? ({
  labels: daily.value.map((d) => d.date.slice(5)),
  datasets: [{
    label: 'Ventas',
    data: daily.value.map((d) => d.total),
    borderColor: '#6b3f1f',
    backgroundColor: 'rgba(107,63,31,0.15)',
    fill: true, tension: 0.35, pointRadius: 3,
  }],
}) : null);

const monthlyData = computed(() => monthly.value.length ? ({
  labels: monthly.value.map((m) => m.month),
  datasets: [{ label: 'Total', data: monthly.value.map((m) => m.total), backgroundColor: '#8b5a2b' }],
}) : null);

const topData = computed(() => top.value.length ? ({
  labels: top.value.map((t) => t.name),
  datasets: [{
    data: top.value.map((t) => t.qty),
    backgroundColor: ['#6b3f1f', '#b8804a', '#d4a574', '#22c55e', '#ef4444', '#06b6d4'],
  }],
}) : null);

async function load() {
  const [s, d, m, t] = await Promise.all([
    api.get('/dashboard/summary'),
    api.get('/dashboard/sales-by-day?days=14'),
    api.get('/dashboard/sales-by-month'),
    api.get('/dashboard/top-products?limit=6'),
  ]);
  summary.value = s.data;
  daily.value = d.data;
  monthly.value = m.data;
  top.value = t.data;
}
onMounted(load);
</script>
