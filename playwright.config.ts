import { defineConfig, devices } from '@playwright/test';

const port = process.env.PLAYWRIGHT_PORT ?? '4321';
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`;
const destinoLocal = !process.env.PLAYWRIGHT_BASE_URL;
const proyectosBase = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'mobile', use: { ...devices['Pixel 7'] } },
];
const proyectosNavegadores = process.env.PLAYWRIGHT_CROSS_BROWSER === '1'
  ? [
      { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit', use: { ...devices['Desktop Safari'] } },
      { name: 'edge', use: { ...devices['Desktop Chrome'], channel: 'msedge' as const } },
    ]
  : [];

// RNF42: pruebas end-to-end sobre login, registro de acta y carga de evidencia.
export default defineConfig({
  testDir: './e2e',
  // Playwright limpia esta carpeta al iniciar. No usar test-results/ como raíz:
  // también contiene respaldos y artefactos de las demostraciones locales.
  outputDir: './test-results/e2e',
  fullyParallel: true,
  // Los flujos con escritura, recarga SSR y limpieza usan servicios reales.
  // Los benchmarks RNF15 conservan sus mediciones y umbrales propios.
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Una aserción sobre navegación SSR también espera consultas y render.
  // Conserva el límite global del test y tolera el arranque de Docker local.
  expect: { timeout: 15_000 },
  reporter: 'html',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [...proyectosBase, ...proyectosNavegadores],
  ...(destinoLocal ? {
    webServer: {
      command: `npm run dev -- --port ${port} --ignore-lock`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      env: {
        ASTRO_DEV_BACKGROUND: '0',
        ASTRO_TELEMETRY_DISABLED: '1',
      },
    },
  } : {}),
});
