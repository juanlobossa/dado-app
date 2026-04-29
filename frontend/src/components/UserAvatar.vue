<template>
  <div
    :class="['relative inline-flex items-center justify-center rounded-full overflow-hidden font-semibold select-none', sizeClass]"
    :style="!user?.avatar ? { backgroundColor: bgColor, color: '#fff' } : {}"
  >
    <img v-if="user?.avatar" :src="user.avatar" :alt="user.name" class="w-full h-full object-cover" />
    <span v-else>{{ initials }}</span>
  </div>
</template>

<script setup>
import { computed } from 'vue';
const props = defineProps({
  user: { type: Object, default: () => ({}) },
  size: { type: String, default: 'md' }, // sm | md | lg | xl
});

const sizeMap = {
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-24 h-24 text-2xl',
};
const sizeClass = computed(() => sizeMap[props.size] || sizeMap.md);

const initials = computed(() => {
  const name = props.user?.name || props.user?.email || '?';
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
});

// Color determinístico basado en el nombre (paleta madera)
const palette = ['#6b3f1f', '#8b5a2b', '#b8804a', '#4d2d15', '#3a210f'];
const bgColor = computed(() => {
  const s = (props.user?.name || props.user?.email || '');
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
});
</script>
