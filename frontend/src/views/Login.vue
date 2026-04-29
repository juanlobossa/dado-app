<template>
  <div class="min-h-screen flex items-center justify-center bg-wood bg-cover bg-center p-4 relative">
    <div class="absolute inset-0 bg-brand-900/40"></div>
    <div class="w-full max-w-md relative">
      <div class="text-center mb-8 text-parchment-100">
        <img src="/logo-mascot.png" alt="La Posada del Dado" class="w-28 h-28 mx-auto mb-3 drop-shadow-2xl object-contain" @error="$event.target.src='/logo-mascot.svg'" />
        <h1 class="text-4xl font-display tracking-tight">La Posada del Dado</h1>
        <p class="text-parchment-200 mt-1 italic">Tienda y mesas de juego</p>
      </div>

      <div class="card overflow-hidden">
        <div class="grid grid-cols-2 border-b border-slate-200 dark:border-slate-700">
          <button class="py-3 font-medium transition"
                  :class="mode === 'login' ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-700'"
                  @click="mode = 'login'">Iniciar sesión</button>
          <button class="py-3 font-medium transition"
                  :class="mode === 'register' ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-700'"
                  @click="mode = 'register'">Crear cuenta</button>
        </div>

        <form v-if="mode === 'login'" @submit.prevent="onSubmit" class="p-6 space-y-4">
          <div>
            <label class="label">Email</label>
            <input v-model="email" type="email" required autocomplete="email" class="input" />
          </div>
          <div>
            <label class="label">Contraseña</label>
            <input v-model="password" type="password" required autocomplete="current-password" class="input" />
          </div>
          <p v-if="error" class="text-sm text-red-600 bg-red-50 dark:bg-red-900/30 px-3 py-2 rounded-lg">{{ error }}</p>
          <button class="btn-primary w-full" :disabled="loading">{{ loading ? 'Ingresando…' : 'Ingresar' }}</button>
          <div class="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-700 pt-3">
            <p class="font-medium mb-1">Credenciales de prueba:</p>
            <p>Admin: <code>admin@laposadadeldado.cl / admin123</code></p>
            <p>Vendedor: <code>vendedor@laposadadeldado.cl / vendedor123</code></p>
            <p>Cliente: <code>cliente@laposadadeldado.cl / cliente123</code></p>
          </div>
        </form>

        <form v-else @submit.prevent="onRegister" class="p-6 space-y-4">
          <p class="text-sm text-slate-500">Regístrate como cliente para reservar mesas y recibir confirmaciones por email.</p>
          <div>
            <label class="label">Nombre completo</label>
            <input v-model="reg.name" required class="input" />
          </div>
          <div>
            <label class="label">Email</label>
            <input v-model="reg.email" type="email" required class="input" />
          </div>
          <div>
            <label class="label">Teléfono (opcional)</label>
            <input v-model="reg.phone" class="input" placeholder="+56 9 ..." />
          </div>
          <div>
            <label class="label">Contraseña (mínimo 6)</label>
            <input v-model="reg.password" type="password" minlength="6" required class="input" />
          </div>
          <p v-if="error" class="text-sm text-red-600 bg-red-50 dark:bg-red-900/30 px-3 py-2 rounded-lg">{{ error }}</p>
          <button class="btn-primary w-full" :disabled="loading">{{ loading ? 'Creando cuenta…' : 'Registrarme' }}</button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const mode = ref('login');
const email = ref('admin@laposadadeldado.cl');
const password = ref('admin123');
const reg = ref({ name: '', email: '', phone: '', password: '' });
const error = ref('');
const loading = ref(false);
const router = useRouter();
const auth = useAuthStore();

async function onSubmit() {
  error.value = ''; loading.value = true;
  try {
    await auth.login(email.value, password.value);
    router.push(auth.isClient ? '/reservar' : '/dashboard');
  } catch (e) {
    error.value = e.response?.data?.error || 'Error al iniciar sesión';
  } finally { loading.value = false; }
}

async function onRegister() {
  error.value = ''; loading.value = true;
  try {
    await auth.register(reg.value);
    router.push('/reservar');
  } catch (e) {
    error.value = e.response?.data?.error || 'Error al registrarse';
  } finally { loading.value = false; }
}
</script>
