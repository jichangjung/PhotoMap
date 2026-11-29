import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves this repository under /PhotoMap/; local development stays at /.
  base: process.env.GITHUB_ACTIONS ? '/PhotoMap/' : '/',
  server: {
    // Photos are stored per address (http://localhost:5173), so the port must never change.
    port: 5173,
    strictPort: true,
  },
  build: {
    // The 시·군·구 boundary data (~330 kB) is bundled on purpose; it is needed on first paint.
    chunkSizeWarningLimit: 800,
  },
})
