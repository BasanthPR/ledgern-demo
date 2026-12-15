import { defineConfig, devices } from '@playwright/test'
const channel = process.env.LEDGERN_BROWSER_CHANNEL
export default defineConfig({
  testDir: "./tests",
  use: { baseURL: 'http://127.0.0.1:5174' },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort', url: 'http://127.0.0.1:5174' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel, viewport: {width:375,height:812} } },
  ],
})
