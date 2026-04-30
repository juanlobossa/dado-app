import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const Login = () => import('../views/Login.vue');
const Dashboard = () => import('../views/Dashboard.vue');
const Products = () => import('../views/Products.vue');
const Sales = () => import('../views/Sales.vue');
const SalesHistory = () => import('../views/SalesHistory.vue');
const Tables = () => import('../views/Tables.vue');
const Users = () => import('../views/Users.vue');
const Logs = () => import('../views/Logs.vue');
const Reservations = () => import('../views/Reservations.vue');
const ClientReserve = () => import('../views/ClientReserve.vue');
const Backups = () => import('../views/Backups.vue');
const ShopifySettings = () => import('../views/ShopifySettings.vue');
const MagicStock = () => import('../views/MagicStock.vue');
const Ludoteca = () => import('../views/Ludoteca.vue');
const Events = () => import('../views/Events.vue');
const DashboardLayout = () => import('../layouts/DashboardLayout.vue');

const routes = [
  { path: '/login', component: Login, meta: { public: true } },
  {
    path: '/',
    component: DashboardLayout,
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', component: Dashboard, name: 'dashboard', meta: { staffOnly: true } },
      { path: 'products', component: Products, name: 'products', meta: { staffOnly: true } },
      { path: 'sales', component: Sales, name: 'sales', meta: { staffOnly: true } },
      { path: 'sales/history', component: SalesHistory, name: 'sales-history', meta: { staffOnly: true } },
      { path: 'tables', component: Tables, name: 'tables', meta: { staffOnly: true } },
      { path: 'reservations', component: Reservations, name: 'reservations', meta: { staffOnly: true } },
      { path: 'magic', component: MagicStock, name: 'magic', meta: { staffOnly: true } },
      { path: 'events', component: Events, name: 'events', meta: { staffOnly: true } },
      { path: 'ludoteca', component: Ludoteca, name: 'ludoteca', meta: { staffOnly: true } },
      { path: 'reservar', component: ClientReserve, name: 'client-reserve', meta: { clientOnly: true } },
      { path: 'users', component: Users, name: 'users', meta: { adminOnly: true } },
      { path: 'logs', component: Logs, name: 'logs', meta: { adminOnly: true } },
      { path: 'backups', component: Backups, name: 'backups', meta: { adminOnly: true } },
      { path: 'shopify', component: ShopifySettings, name: 'shopify', meta: { adminOnly: true } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

function home(auth) {
  return auth.isClient ? '/reservar' : '/dashboard';
}

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (!to.meta.public && !auth.isAuthenticated) return '/login';
  if (to.path === '/login' && auth.isAuthenticated) return home(auth);
  if (to.meta.adminOnly && !auth.isAdmin) return home(auth);
  if (to.meta.staffOnly && !auth.isStaff) return home(auth);
  if (to.meta.clientOnly && !auth.isClient) return home(auth);
  if (to.path === '/dashboard' && auth.isClient) return '/reservar';
  return true;
});

export default router;
