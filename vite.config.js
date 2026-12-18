import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/* /demo/* is the demo server's in production: the site's Worker forwards it
   (worker/index.ts). In development the same path goes to the demo server
   directly, so the portal's Demos view works from `npm run dev`. Point
   DEMO_DEV_URL at a local one (http://localhost:8787) to work on both. */
const demo = process.env.DEMO_DEV_URL || 'https://demo-origin.nabl.agency'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/demo': { target: demo, changeOrigin: true, ws: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
