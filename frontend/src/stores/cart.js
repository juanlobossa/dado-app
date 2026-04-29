import { defineStore } from 'pinia';

export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [], // { product, qty }
  }),
  getters: {
    count: (s) => s.items.reduce((a, i) => a + i.qty, 0),
    total: (s) => s.items.reduce((a, i) => a + i.qty * i.product.price, 0),
  },
  actions: {
    add(product, qty = 1) {
      const found = this.items.find((i) => i.product.id === product.id);
      const max = product.stock;
      if (found) {
        found.qty = Math.min(found.qty + qty, max);
      } else {
        this.items.push({ product, qty: Math.min(qty, max) });
      }
    },
    setQty(id, qty) {
      const it = this.items.find((i) => i.product.id === id);
      if (!it) return;
      it.qty = Math.max(1, Math.min(qty, it.product.stock));
    },
    remove(id) {
      this.items = this.items.filter((i) => i.product.id !== id);
    },
    clear() { this.items = []; },
  },
});
