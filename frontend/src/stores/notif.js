import { defineStore } from 'pinia';
import api from '../api/axios';

export const useNotifStore = defineStore('notif', {
  state: () => ({
    alerts: [],         // alertas mesas (backend)
    toasts: [],         // toasts UI
    pollHandle: null,
  }),
  actions: {
    async fetch() {
      try {
        const { data } = await api.get('/tables/notifications/list?threshold=15');
        this.alerts = data;
      } catch (_) { /* silencioso */ }
    },
    startPolling() {
      this.fetch();
      if (this.pollHandle) clearInterval(this.pollHandle);
      this.pollHandle = setInterval(() => this.fetch(), 30000);
    },
    stopPolling() {
      if (this.pollHandle) clearInterval(this.pollHandle);
      this.pollHandle = null;
    },
    toast(message, type = 'info', timeout = 3500) {
      const id = Date.now() + Math.random();
      this.toasts.push({ id, message, type });
      setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id); }, timeout);
    },
  },
});
