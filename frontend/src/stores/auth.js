import { defineStore } from 'pinia';
import api from '../api/axios';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('user') || 'null'),
    token: localStorage.getItem('token') || null,
  }),
  getters: {
    isAuthenticated: (s) => !!s.token,
    isAdmin: (s) => s.user?.role === 'ADMIN',
    isSeller: (s) => s.user?.role === 'SELLER',
    isClient: (s) => s.user?.role === 'CLIENT',
    isStaff: (s) => s.user?.role === 'ADMIN' || s.user?.role === 'SELLER',
  },
  actions: {
    async login(email, password) {
      const { data } = await api.post('/auth/login', { email, password });
      this._persist(data);
      return data;
    },
    async register(payload) {
      const { data } = await api.post('/auth/register', payload);
      this._persist(data);
      return data;
    },
    _persist(data) {
      this.token = data.token;
      this.user = data.user;
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    },
    updateUser(patch) {
      this.user = { ...(this.user || {}), ...patch };
      localStorage.setItem('user', JSON.stringify(this.user));
    },
    logout() {
      this.token = null;
      this.user = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    },
  },
});
