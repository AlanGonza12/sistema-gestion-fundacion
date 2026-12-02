// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

const esServidorDesarrollo =
  process.env.npm_lifecycle_event === 'dev' || process.argv.includes('dev');

// Vite 8 puede reutilizar un jsx-dev-runtime optimizado para produccion si
// build y dev coinciden. Separar las caches evita que las islas React se
// desmonten durante la hidratacion con "jsxDEV is not a function".
if (esServidorDesarrollo) process.env.NODE_ENV = 'development';

// https://astro.build/config
export default defineConfig({
  // Renderizado en servidor por defecto.
  // Las paginas publicas se marcan con `export const prerender = true`.
  output: 'server',
  adapter: vercel(),
  // Evita que la barra de desarrollo intercepte clics en las pruebas E2E.
  devToolbar: {
    enabled: false,
  },
  integrations: [react()],
  vite: {
    cacheDir: esServidorDesarrollo ? 'node_modules/.vite/dev' : 'node_modules/.vite/build',
    plugins: [tailwindcss()],
  },
});
