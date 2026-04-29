<template>
  <div class="fixed top-4 right-4 z-50 space-y-2 w-80 max-w-[90vw]">
    <transition-group name="toast">
      <div
        v-for="t in notif.toasts"
        :key="t.id"
        class="card px-4 py-3 shadow-lg flex items-start gap-3"
        :class="{
          'border-l-4 border-l-green-500': t.type === 'success',
          'border-l-4 border-l-red-500':   t.type === 'error',
          'border-l-4 border-l-amber-500': t.type === 'warning',
          'border-l-4 border-l-brand-500': t.type === 'info',
        }"
      >
        <span class="text-lg">
          {{ { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' }[t.type] || 'ℹ️' }}
        </span>
        <p class="flex-1 text-sm">{{ t.message }}</p>
      </div>
    </transition-group>
  </div>
</template>

<script setup>
import { useNotifStore } from '../stores/notif';
const notif = useNotifStore();
</script>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: all .25s ease; }
.toast-enter-from { opacity: 0; transform: translateX(20px); }
.toast-leave-to   { opacity: 0; transform: translateX(20px); }
</style>
