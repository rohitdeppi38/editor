import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  server: {
    proxy: {
      '/socket.io': {
        // Keep the normal dev port, but allow isolated backend instances.
        target: `http://127.0.0.1:${process.env.EDITOR_BACKEND_PORT ?? '3000'}`,
        ws: true,
      },
    },
  },
})
