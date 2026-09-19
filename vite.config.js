import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/campus-api': {
        target: 'https://api.eztram.co',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/campus-api/, '/campus/v1'),
      },
    },
  },
})
