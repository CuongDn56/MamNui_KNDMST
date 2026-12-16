import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: { output: { manualChunks: {
    'react-runtime': ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
    'data-forms': ['@tanstack/react-query','axios','react-hook-form','zod'],
  } } } },
  server: { proxy: { '/api': 'http://localhost:7001', '/uploads': 'http://localhost:7001' } },
  preview: { proxy: { '/api': 'http://localhost:7001', '/uploads': 'http://localhost:7001' } },
})
