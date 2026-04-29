import { defineStore } from 'pinia';

export const useUiStore = defineStore('ui', {
  state: () => ({
    dark: localStorage.getItem('theme') === 'dark',
    sidebarOpen: true,
  }),
  actions: {
    init() { this.applyTheme(); },
    toggleDark() {
      this.dark = !this.dark;
      localStorage.setItem('theme', this.dark ? 'dark' : 'light');
      this.applyTheme();
    },
    applyTheme() {
      document.documentElement.classList.toggle('dark', this.dark);
    },
    toggleSidebar() { this.sidebarOpen = !this.sidebarOpen; },
  },
});
