<template>
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
    <!-- Catálogo -->
    <div class="lg:col-span-2 space-y-4">
      <div class="card p-4 flex gap-3 flex-wrap">
        <input v-model="search" placeholder="Buscar producto…" class="input md:max-w-xs flex-1" />
        <select v-model="filterCat" class="input md:max-w-xs">
          <option value="">Todas las categorías</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
        <button v-for="p in filtered" :key="p.id"
                @click="addToCart(p)"
                :disabled="p.stock === 0"
                class="card p-3 text-left hover:ring-2 hover:ring-brand-500 transition disabled:opacity-50 disabled:cursor-not-allowed">
          <div class="aspect-square w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-700 flex items-center justify-center mb-2">
            <img v-if="p.image" :src="p.image" class="w-full h-full object-cover" />
            <span v-else class="text-4xl">🎲</span>
          </div>
          <p class="font-medium text-sm truncate">{{ p.name }}</p>
          <div class="flex justify-between items-center mt-1">
            <span class="text-brand-600 font-semibold text-sm">{{ formatMoney(p.price) }}</span>
            <span class="badge text-xs"
                  :class="p.stock <= p.lowStock ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'">
              {{ p.stock }}
            </span>
          </div>
        </button>
      </div>
    </div>

    <!-- Carrito -->
    <div class="card p-4 flex flex-col h-fit lg:sticky lg:top-4">
      <h3 class="font-semibold mb-3 flex items-center gap-2">🛒 Carrito ({{ cart.count }})</h3>

      <div class="flex-1 overflow-y-auto max-h-[40vh] divide-y divide-slate-200 dark:divide-slate-700">
        <div v-if="!cart.items.length" class="text-center text-slate-500 py-8 text-sm">
          Selecciona productos del catálogo
        </div>
        <div v-for="i in cart.items" :key="i.product.id" class="py-3 flex gap-3 items-center">
          <div class="flex-1 min-w-0">
            <p class="font-medium text-sm truncate">{{ i.product.name }}</p>
            <p class="text-xs text-slate-500">{{ formatMoney(i.product.price) }} c/u</p>
          </div>
          <div class="flex items-center gap-1">
            <button class="btn-ghost px-2 py-1" @click="cart.setQty(i.product.id, i.qty - 1)">−</button>
            <input type="number" :value="i.qty" :min="1" :max="i.product.stock"
                   class="input w-14 text-center px-1 py-1"
                   @input="cart.setQty(i.product.id, Number($event.target.value))" />
            <button class="btn-ghost px-2 py-1" @click="cart.setQty(i.product.id, i.qty + 1)">+</button>
          </div>
          <button class="text-red-500 px-2" @click="cart.remove(i.product.id)">🗑️</button>
        </div>
      </div>

      <div class="border-t border-slate-200 dark:border-slate-700 pt-3 mt-3 space-y-3">
        <div>
          <label class="label">Cliente (opcional)</label>
          <input v-model="customerName" class="input" placeholder="Nombre" />
        </div>
        <div>
          <label class="label">Teléfono (WhatsApp opcional)</label>
          <input v-model="customerPhone" class="input" placeholder="+56 9 1234 5678" />
        </div>
        <div>
          <label class="label">Método de pago</label>
          <div class="grid grid-cols-3 gap-2">
            <button v-for="m in PAY_BUTTONS" :key="m.value" type="button"
                    @click="paymentMethod = m.value"
                    class="rounded-lg border-2 py-3 px-2 flex flex-col items-center gap-1 transition active:scale-95"
                    :class="paymentMethod === m.value
                      ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30 ring-2 ring-brand-500/40 shadow'
                      : 'border-slate-200 dark:border-slate-600 hover:border-brand-400'">
              <span class="text-2xl">{{ m.icon }}</span>
              <span class="text-xs font-medium">{{ m.label }}</span>
            </button>
          </div>
        </div>

        <!-- Calculador de vuelto (solo efectivo) -->
        <div v-if="paymentMethod === 'CASH' && cart.total > 0"
             class="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 p-3 space-y-2">
          <label class="label !mb-0 text-amber-800 dark:text-amber-200">💵 Calculador de vuelto</label>
          <input v-model.number="cashReceived" type="number" min="0" step="100"
                 class="input" placeholder="Efectivo recibido (CLP)" />
          <div class="flex flex-wrap gap-1">
            <button type="button" v-for="d in cashDenominations" :key="d"
                    class="btn-secondary !px-2 !py-1 text-xs"
                    @click="cashReceived = (cashReceived || 0) + d">
              +{{ formatMoney(d) }}
            </button>
            <button type="button" class="btn-ghost !px-2 !py-1 text-xs" @click="cashReceived = cart.total">
              Exacto
            </button>
            <button type="button" class="btn-ghost !px-2 !py-1 text-xs" @click="cashReceived = 0">
              Limpiar
            </button>
          </div>
          <div class="flex justify-between items-center text-sm">
            <span class="text-slate-600 dark:text-slate-300">Vuelto a entregar:</span>
            <span class="font-bold text-lg" :class="changeAmount < 0 ? 'text-red-600' : 'text-green-600'">
              {{ changeAmount < 0 ? `Falta ${formatMoney(-changeAmount)}` : formatMoney(changeAmount) }}
            </span>
          </div>
        </div>

        <div class="flex justify-between items-center text-lg font-bold pt-2 border-t border-slate-200 dark:border-slate-700">
          <span>Total</span>
          <span class="text-brand-600">{{ formatMoney(cart.total) }}</span>
        </div>
        <button class="btn-primary w-full"
                :disabled="!cart.items.length || processing || (paymentMethod === 'CASH' && cashReceived > 0 && changeAmount < 0)"
                @click="checkout">
          {{ processing ? 'Procesando…' : 'Cobrar y emitir boleta' }}
        </button>
        <button v-if="cart.items.length" class="btn-ghost w-full text-sm" @click="cart.clear()">Vaciar carrito</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../api/axios';
import { useCartStore } from '../stores/cart';
import { useNotifStore } from '../stores/notif';
import { generateInvoicePdf } from '../utils/pdf';
import { formatMoney, PAYMENT_METHODS } from '../utils/format';

// 3 métodos principales mostrados como botones grandes (compatibles con backend)
const PAY_BUTTONS = [
  { value: 'CASH',     icon: '💵', label: 'Efectivo' },
  { value: 'DEBIT',    icon: '💳', label: 'Tarjeta' },
  { value: 'TRANSFER', icon: '🔁', label: 'Transferencia' },
];

const products = ref([]);
const categories = ref([]);
const search = ref('');
const filterCat = ref('');
const customerName = ref('');
const customerPhone = ref('');
const paymentMethod = ref('CASH');
const processing = ref(false);

const cart = useCartStore();
const notif = useNotifStore();

// Calculador de vuelto - denominaciones comunes en CLP
const cashReceived = ref(0);
const cashDenominations = [1000, 2000, 5000, 10000, 20000];
const changeAmount = computed(() => Math.round(((cashReceived.value || 0) - cart.total) * 100) / 100);

const filtered = computed(() => products.value.filter((p) => {
  if (search.value && !p.name.toLowerCase().includes(search.value.toLowerCase())) return false;
  if (filterCat.value && p.categoryId !== Number(filterCat.value)) return false;
  return true;
}));

async function load() {
  const [{ data: ps }, { data: cs }] = await Promise.all([api.get('/products'), api.get('/products/categories')]);
  products.value = ps;
  categories.value = cs;
}

function addToCart(p) {
  if (p.stock === 0) return notif.toast('Sin stock', 'warning');
  cart.add(p, 1);
}

async function checkout() {
  processing.value = true;
  try {
    const payload = {
      paymentMethod: paymentMethod.value,
      customerName: customerName.value || null,
      customerPhone: customerPhone.value || null,
      items: cart.items.map((i) => ({ productId: i.product.id, qty: i.qty })),
    };
    const { data: sale } = await api.post('/sales', payload);
    notif.toast(`Venta ${sale.code} registrada`, 'success');
    generateInvoicePdf(sale, paymentMethod.value === 'CASH' ? { cashReceived: cashReceived.value } : {});
    if (customerPhone.value) {
      try {
        await api.post('/whatsapp/send', {
          to: customerPhone.value,
          message: `¡Gracias por tu compra! Boleta ${sale.code} - Total ${formatMoney(sale.total)}`,
          context: 'SALE',
        });
        notif.toast('Mensaje WhatsApp simulado enviado (ver consola backend)', 'info');
      } catch (_) { /* noop */ }
    }
    cart.clear();
    customerName.value = '';
    customerPhone.value = '';
    cashReceived.value = 0;
    await load();
  } catch (e) {
    notif.toast(e.response?.data?.error || 'Error al procesar venta', 'error');
  } finally { processing.value = false; }
}

onMounted(load);
</script>
