<template>
  <router-link
    :to="to"
    class="flex items-center gap-3 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
    :class="{ 'bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 font-medium': isActive }"
  >
    <span class="text-xl w-6 text-center">{{ icon }}</span>
    <span v-if="ui.sidebarOpen" class="truncate">{{ label }}</span>
  </router-link>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useUiStore } from '../stores/ui';

const props = defineProps({ to: String, icon: String, label: String });
const route = useRoute();
const ui = useUiStore();
const isActive = computed(() => route.path === props.to || route.path.startsWith(props.to + '/'));
</script>
