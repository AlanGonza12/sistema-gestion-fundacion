/** Diagnóstico de una ejecución; NO aporta percentiles ni sustituye el benchmark.
 * Requiere el handler compilado por servidor-pdf-benchmark.mjs.
 */
import { performance } from 'node:perf_hooks';
import { writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const etiqueta = process.argv[2] ?? 'final';
if (!/^[a-z-]+$/.test(etiqueta)) throw new Error('Etiqueta inválida');
try { process.loadEnvFile('.env'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const url = process.env.PUBLIC_SUPABASE_URL, anon = process.env.PUBLIC_SUPABASE_ANON_KEY;
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) throw new Error('Solo Supabase local');
if (!process.env.FGE_BENCH_EMAIL || !process.env.FGE_BENCH_PASSWORD) throw new Error('Faltan credenciales de prueba');
const loginResponse = await fetch(`${url}/functions/v1/auth-login`, { method: 'POST',
  headers: { apikey: anon, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: process.env.FGE_BENCH_EMAIL, password: process.env.FGE_BENCH_PASSWORD }) });
if (!loginResponse.ok) throw new Error(`Login HTTP ${loginResponse.status}`);
const login = await loginResponse.json();
const token = login.session?.access_token ?? login.access_token;
if (!token) throw new Error('Falta sesión');
const { responder } = await import('../test-results/pdf-runtime/handler.mjs');
const consultas = [], fetchOriginal = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  const inicio = performance.now();
  const response = await fetchOriginal(input, init);
  const bytes = await response.clone().arrayBuffer();
  consultas.push({ inicioMs: inicio, finMs: performance.now(), ruta: u.pathname, estado: response.status,
    bytes: bytes.byteLength, parametros: [...u.searchParams.keys()],
    lotesIds: Object.fromEntries([...u.searchParams].filter(([, v]) => v.startsWith('in.(')).map(([k, v]) => [k, v.split(',').length])) });
  return response;
};
const inicio = performance.now();
const response = await responder(new Request('http://127.0.0.1/pdf', { method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ fechaInicio: '2000-01-01', fechaTermino: '2100-12-31' }) }));
const bytes = await response.arrayBuffer();
globalThis.fetch = fetchOriginal;
if (!response.ok) throw new Error(`Recorrido PDF HTTP ${response.status}`);
const resultado = { tipo: 'Diagnóstico único con instrumentación; no es p95', fechaUTC: new Date().toISOString(),
  totalMs: performance.now() - inicio, serverTiming: response.headers.get('server-timing'), bytes: bytes.byteLength,
  consultas: consultas.map(q => ({ ...q, inicioMs: q.inicioMs - inicio, finMs: q.finMs - inicio, duracionMs: q.finMs - q.inicioMs })) };
await mkdir('docs/evidencias/rendimiento', { recursive: true });
await writeFile(`docs/evidencias/rendimiento/pdf-consultas-${etiqueta}-2026-10-19.json`, JSON.stringify(resultado, null, 2));
console.log(JSON.stringify({ totalMs: resultado.totalMs, serverTiming: resultado.serverTiming, peticiones: consultas.length }));

// Equivalente relacional auxiliar bajo rol authenticated, sin cambiar RLS ni índices.
// No reproduce los joins laterales/JSON exactos generados por PostgREST.
const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
if (!/^[0-9a-f-]{36}$/i.test(payload.sub)) throw new Error('Identidad de prueba inválida');
const sql = `begin read only; set local role authenticated;
select set_config('request.jwt.claims','${JSON.stringify({ sub: payload.sub, role: 'authenticated' })}',true);
explain (analyze,buffers) select a.id,a.nombre,a.estado,a.fecha_inicio,a.fecha_termino,p.nombre
from acciones a join planes p on p.id=a.plan_id
where a.eliminado_en is null and p.eliminado_en is null
and a.fecha_inicio <= '2100-12-31' and a.fecha_termino >= '2000-01-01'
order by a.id limit 1000; rollback;`;
const plan = execFileSync('docker', ['exec', 'supabase_db_Proyecto_Fundacion_01', 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-v', 'ON_ERROR_STOP=1', '-c', sql], { encoding: 'utf8' });
await writeFile(`docs/evidencias/rendimiento/pdf-plan-rls-${etiqueta}-2026-10-19.txt`, plan);
