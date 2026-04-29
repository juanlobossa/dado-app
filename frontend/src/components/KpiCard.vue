<template>
  <div class="card p-5 flex items-start gap-4">
    <div class="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
         :class="toneBg">
      {{ icon }}
    </div>
    <div class="flex-1 min-w-0">
      <p class="text-xs uppercase text-slate-500 dark:text-slate-400 font-semibold tracking-wide">{{ title }}</p>
      <p class="text-2xl font-bold mt-1 truncate">{{ value ?? '—' }}</p>
      <p v-if="sub" class="text-xs text-slate-500 dark:text-slate-400 mt-1">{{ sub }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
const props = defineProps({ title: String, value: [String, Number], sub: String, icon: String, tone: { type: String, default: 'brand' } });
const tones = {
  brand: 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300',
  green: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};
const toneBg = computed(() => tones[props.tone] || tones.brand);
</script>
