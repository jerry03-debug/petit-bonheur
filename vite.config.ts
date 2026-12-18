import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { adminServer } from './scripts/admin-server'

export default defineConfig({
  plugins: [react(), adminServer()],
  build: {
    rollupOptions: {
      // Le site, et l'interface de gestion (/admin, protégée par mot de passe en ligne).
      input: { main: 'index.html', admin: 'admin.html' },
    },
  },
})
