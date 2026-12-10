import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
//
// The app is published on GitHub Pages under /Aizzen/. VITE_BASE_PATH
// overrides it (the Playwright suite runs the dev server at "/"). The router
// reads the same value through import.meta.env.BASE_URL, so this is the only
// place the sub-path is written down.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH ?? '/Aizzen/',
})
