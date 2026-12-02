import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Pruebas unitarias de reglas de negocio (ver docs/fases.md).
// Los archivos .test.ts viven junto al codigo que prueban, dentro de src/modules/.
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.{ts,mjs,js}'],
    environment: 'node',
    testTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/types/**',
        // El mock solo existe para ejecutar las pruebas unitarias.
        'src/test-utils/**',
        'src/components/organizaciones/FormularioExpedienteLegal.tsx', // Se valida en el flujo E2E del expediente legal.
      ],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'astro:actions': fileURLToPath(new URL('./src/test-utils/astro-actions-mock.ts', import.meta.url)),
    },
  },
});
