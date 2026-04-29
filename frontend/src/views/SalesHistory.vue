<template>
  <div class="space-y-4">
    <div class="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      <div>
        <label class="label">Desde</label>
        <input v-model="from" type="date" class="input" />
      </div>
      <div>
        <label class="label">Hasta</label>
        <input v-model="to" type="date" class="input" />
      </div>
      <div>
        <label class="label">Método</label>
        <select v-model="paymentMethod" class="input">
          <option value="">Todos</option>
          <option v-for="m in PAYMENT_METHODS" :key="m.value" :value="m.value">{{ m.label }}</option>
        </select>
      </div>
      <div>
        <label class="label">Buscar</label>
        <input v-model="q" class="input" placeholder="Código o cliente" />
      </div>
      <div class="flex items-end">
        <button class="btn-primary w-full" @click="load">Filtrar</button>
      </div>
    </div>

    <div class="card overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-slate-500 bg-slate-50 dark:bg-slate-900/40">
          <tr>
            <th class="px-4 py-3">Código</th>
            <th class="px-4 py-3">Fecha</th>
            <th class="px-4 py-3">Cliente</th>
            <th class="px-4 py-3">Vendedor</th>
            <th class="px-4 py-3">Método</th>
            <th class="px-4 py-3 text-right">Total</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in sales" :key="s.id" class="border-t border-slate-100 dark:border-slate-700">
            <td class="px-4 py-2 font-medium">{{ s.code }}</td>
            <td class="px-4 py-2">{{ new Date(s.createdAt).toLocaleString('es-CL') }}</td>
            <td class="px-4 py-2">{{ s.customerName || 'Cliente general' }}</td>
            <td class="px-4 py-2">{{ s.user?.name }}</td>
            <td class="px-4 py-2"><span class="badge bg-slate-100 dark:bg-slate-700">{{ methodLabel(s.paymentMethod) }}</span></td>
            <td class="px-4 py-2 text-right font-semibold">{{ formatMoney(s.total) }}</td>
            <td class="px-4 py-2 text-right">
              <button class="btn-ghost px-2 py-1 text-sm" @click="reprint(s)">📄 PDF</button>
            </td>
          </tr>
          <tr v-if="!sales.length"><td colspan="7" class="text-center text-slate-500 py-8">Sin resultados</td></tr>
        </tbody>
        <tfoot v-if="sales.length">
          <tr class="border-t-2 border-slate-300 dark:border-slate-600 font-bold bg-slate-50 dark:bg-slate-900/40">
            <td colspan="5" class="px-4 py-3 text-right">Total filtrado:</td>
            <td class="px-4 py-3 text-right text-brand-600">{{ formatMoney(totalSum) }}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import { generateInvoicePdf } from '../utils/pdf';
import { formatMoney, paymentMethodLabel as methodLabel, PAYMENT_METHODS } from '../utils/format';

const from = ref(''); const to = ref('');
const paymentMethod = ref(''); const q = ref('');
const sales = ref([]);

const totalSum = computed(() => sales.value.reduce((a, s) => a + s.total, 0));

async function load() {
  const params = {};
  if (from.value) params.from = from.value;
  if (to.value)   params.to = to.value + 'T23:59:59';
  if (paymentMethod.value) params.paymentMethod = paymentMethod.value;
  if (q.value) params.q = q.value;
  const { data } = await api.get('/sales', { params });
  sales.value = data;
}

async function reprint(s) {
  const { data } = await api.get(`/sales/${s.id}`);
  generateInvoicePdf(data);
}

onMounted(load);
</script>
