import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev: Vite serves the UI on 5174 and proxies /api to the Express server.
// Prod: `npm run build` emits dist/, which Express serves itself (one origin).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': 'http://127.0.0.1:3002',
    },
  },
})
