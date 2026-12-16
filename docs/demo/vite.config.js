import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { demoApi } from './api.js'

export default defineConfig({
  envDir: false,
  define: {
    'import.meta.env.VITE_CAMPUS_API_URL': JSON.stringify('/campus-api'),
    'import.meta.env.VITE_CAMPUS_ACADEMIC_API_URL': JSON.stringify('/api/academic'),
  },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, open: '/inicio' },
  plugins: [react(), {
    name: 'campus-demo',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(demoApi())
    },
  }],
})
