import { createRouter, createWebHistory } from 'vue-router'
import GardenCanvas from '../components/GardenCanvas.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/', 
      name: 'garden-editor', 
      component: GardenCanvas,
    },
  ],
})

export default router
