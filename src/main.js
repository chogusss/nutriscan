import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useAuthStore } from './stores/auth'
import '@/lib/theme'
import '@/assets/styles/main.css'

const app = createApp(App)
app.use(createPinia())

async function bootstrap() {
  const auth = useAuthStore()
  await auth.init()

  app.use(router)
  app.mount('#app')
}

bootstrap()

// Register the service worker for PWA / offline shell + notifications.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const registerServiceWorker = async () => {
    try {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    } catch (error) {
      console.error('[NutriScan] Service worker registration failed:', error)
    }
  }
  if (document.readyState === 'complete') {
    void registerServiceWorker()
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true })
  }
}
