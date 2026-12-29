// 사석화 · 수거 물품 흐름 테스트 설정
// 로컬 서버(FastAPI)와 로컬 웹(Vite)을 대상으로 한다.
const { defineConfig, devices } = require('@playwright/test');
require('dotenv').config();

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: false,          
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'reports/html', open: 'never' }]],
  outputDir: 'reports/artifacts',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    locale: 'ko-KR',
    screenshot: 'on',            
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'Desktop Firefox',
      use: { browserName: 'firefox' },
    },
    {
      name: 'Desktop Safari',
      use: { browserName: 'webkit' },
    },
    { name: 'api', testMatch: /api\.spec\.js/, use: {} },
    { name: 'ui',  testMatch: /e2e\.spec\.js/,  use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});
