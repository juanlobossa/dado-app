<template>
  <transition name="fade">
    <div v-if="modelValue" class="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/50" @click.self="close">
      <div class="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
          <h3 class="font-semibold">{{ title }}</h3>
          <button class="btn-ghost p-1" @click="close">✕</button>
        </div>
        <div class="p-4">
          <slot />
        </div>
        <div v-if="$slots.footer" class="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
defineProps({ modelValue: Boolean, title: String });
const emit = defineEmits(['update:modelValue']);
function close() { emit('update:modelValue', false); }
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity .2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
