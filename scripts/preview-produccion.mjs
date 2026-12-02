/** Preview LOCAL del build Vercel: assets optimizados + función SSR compilada.
 * @astrojs/vercel no implementa astro preview. No cambia el adaptador ni el build.
 * npm run build && node scripts/preview-produccion.mjs --port 4326
 * No emula CDN, aislamiento serverless, cold starts ni latencia Cloud.
 */
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath, readFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--port')) throw new Error('Uso: node scripts/preview-produccion.mjs [--port 4326]');
const port = Number(args[1] ?? 4326);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Puerto inválido');
process.env.NODE_ENV = 'production';
try { process.loadEnvFile('.env'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const root = await realpath('.vercel/output/static');
const functionRoot = resolve('.vercel/output/functions/_render.func');
const config = JSON.parse(await readFile(resolve(functionRoot, '.vc-config.json'), 'utf8'));
const relativeHandler = relative(functionRoot, resolve(functionRoot, config.handler));
if (relativeHandler.startsWith('..') || isAbsolute(relativeHandler)) throw new Error('Handler fuera del artefacto');
const { default: app } = await import(pathToFileURL(resolve(functionRoot, config.handler)).href);
if (typeof app?.fetch !== 'function') throw new Error('El artefacto no tiene contrato fetch compatible');
const tipos = {
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.json': 'application/json',
};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    if (req.method === 'GET' || req.method === 'HEAD') {
      let file = resolve(root, '.' + decodeURIComponent(url.pathname));
      const rel = relative(root, file);
      if (rel.startsWith('..') || isAbsolute(rel)) { res.writeHead(403).end(); return; }
      let info = await stat(file).catch(() => null);
      if (info?.isDirectory()) { file = resolve(file, 'index.html'); info = await stat(file).catch(() => null); }
      if (info?.isFile()) {
        const actual = relative(root, await realpath(file));
        if (actual.startsWith('..') || isAbsolute(actual)) { res.writeHead(403).end(); return; }
        res.setHeader('Content-Type', tipos[extname(file)] ?? 'application/octet-stream');
        res.setHeader('Content-Length', info.size);
        // Mismo cache-control del manifest Vercel para los assets con hash.
        if (url.pathname.startsWith('/_astro/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.writeHead(200);
        if (req.method === 'HEAD') res.end(); else await pipeline(createReadStream(file), res);
        return;
      }
    }
    const request = new Request(url, {
      method: req.method, headers: req.headers,
      ...(!['GET', 'HEAD'].includes(req.method) ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    });
    const response = await app.fetch(request);
    for (const [key, value] of response.headers) if (key !== 'set-cookie') res.setHeader(key, value);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.writeHead(response.status);
    if (req.method === 'HEAD' || !response.body) res.end(); else await pipeline(Readable.fromWeb(response.body), res);
  } catch {
    console.error('Error al servir el artefacto de producción.');
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Error de preview local');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Build Vercel optimizado en http://127.0.0.1:${port} (preview local, sin Vite)`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
