/** Compila las funciones reales como SSR de producción; servidor SOLO loopback.
 * No emula el aislamiento, cold starts, CDN o recursos de Vercel.
 * node scripts/servidor-pdf-benchmark.mjs [puerto=4330]
 */
import { build } from 'vite';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as esperar } from 'node:timers/promises';
import { once } from 'node:events';
try { process.loadEnvFile('.env'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const supabase = new URL(process.env.PUBLIC_SUPABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(supabase.hostname)) throw new Error('Solo Supabase local');
const port = Number(process.argv[2] ?? 4330);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Puerto inválido');
// RNF17: la limitacion opcional incluye el transporte del PDF completo a 5 Mbps.
const mbps = Number(process.env.FGE_PDF_BENCH_MBPS ?? 0);
if (!Number.isFinite(mbps) || mbps < 0) throw new Error('Caudal de prueba inválido');
await build({ configFile: false, logLevel: 'warn', resolve: { alias: { '@': resolve('src') } },
  build: { ssr: 'scripts/pdf-benchmark-entry.ts', outDir: 'test-results/pdf-runtime', emptyOutDir: false,
    rollupOptions: { output: { entryFileNames: 'handler.mjs' } } } });
const { responder } = await import(pathToFileURL(resolve('test-results/pdf-runtime/handler.mjs')).href);
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'POST' || !['/pdf', '/contrato'].includes(req.url)) { res.writeHead(404).end(); return; }
    const chunks = []; let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 16384) { res.writeHead(413).end(); return; }
      chunks.push(chunk);
    }
    const response = await responder(new Request(`http://127.0.0.1:${port}${req.url}`, {
      method: 'POST', headers: req.headers, body: Buffer.concat(chunks),
    }));
    res.writeHead(response.status, { ...Object.fromEntries(response.headers), 'X-FGE-Bench-Mbps': String(mbps) });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (mbps && response.ok && req.url === '/pdf') {
      const inicio = performance.now();
      for (let i = 0; i < bytes.length; i += 16384) {
        const fragmento = bytes.subarray(i, i + 16384);
        const hasta = (i + fragmento.length) * 8 / (mbps * 1000);
        await esperar(Math.max(0, hasta - (performance.now() - inicio)));
        if (!res.write(fragmento)) await once(res, 'drain');
      }
      res.end();
    } else res.end(bytes);
  } catch { res.writeHead(500).end('Error del arnés'); }
});
server.listen(port, '127.0.0.1', () => console.log(`PDF real SSR de producción local: http://127.0.0.1:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
