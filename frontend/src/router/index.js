import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import BookingModesView from '../views/BookingModesView.vue'
import StatusView from '../views/StatusView.vue'
import AdminView from '../views/AdminView.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/booking-modes', name: 'booking-modes', component: BookingModesView },
    { path: '/status', name: 'status', component: StatusView },
    { path: '/admin', name: 'admin', component: AdminView }
  ]
})

export default router
