import { defineConfig, devices } from '@playwright/test'

// The suite runs the dev server at the root (VITE_BASE_PATH=/) so specs can
// use plain paths like '/login'. Port 5180, not Vite's 5173, so a dev server
// left running (this app's or another project's) is never mistaken for it.
const PORT = process.env.E2E_PORT ?? '5180'
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    env: { VITE_BASE_PATH: '/' },
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
  },
})
