import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev proxy: the app calls POST /analyze, Vite forwards it to your backend.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/analyze': process.env.BACKEND_URL || 'http://localhost:8000' } }
})
