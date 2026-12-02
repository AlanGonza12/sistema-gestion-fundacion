/** Recorrido HTTP completo con las funciones reales compiladas para SSR.
 * Sin mocks, sin service_role. Validación fuera del cronómetro.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
try { process.loadEnvFile('.env'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const hashIds = items => createHash('sha256').update(items.map(i => i.id).sort().join('|')).digest('hex');
const base = process.env.FGE_PDF_BENCH_URL ?? 'http://127.0.0.1:4330';
const esLocal = url => ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname);
const filtros = { fechaInicio: '2000-01-01', fechaTermino: '2100-12-31' };
const contenedor = process.env.FGE_BENCH_DB_CONTAINER ?? 'supabase_db_Proyecto_Fundacion_01';
if (!/^supabase_db_[A-Za-z0-9_]+$/.test(contenedor)) throw new Error('Contenedor local inválido');
function sql(query) {
  return JSON.parse(execFileSync('docker', ['exec', contenedor,
    'psql', '-U', 'postgres', '-d', 'postgres', '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' }));
}
export async function preparar() {
  if (!esLocal(base) || !esLocal(process.env.PUBLIC_SUPABASE_URL)) throw new Error('Este adaptador solo usa servicios locales');
  if (!process.env.FGE_BENCH_EMAIL || !process.env.FGE_BENCH_PASSWORD) throw new Error('Faltan credenciales semilla FGE_BENCH_EMAIL/PASSWORD');
  const volumen = sql(`select json_build_object('paises',(select count(*) from paises),
    'organizaciones',(select count(*) from organizaciones where nombre like 'Volumen %'),
    'planes',(select count(*) from planes p join organizaciones o on o.id=p.organizacion_id where o.nombre like 'Volumen %'),
    'acciones',(select count(*) from acciones a join planes p on p.id=a.plan_id join organizaciones o on o.id=p.organizacion_id where o.nombre like 'Volumen %'));`);
  const esperado = sql(`with ps as (select p.id,p.nombre,p.organizacion_id from planes p join organizaciones o on o.id=p.organizacion_id join programas g on g.id=p.programa_id where p.eliminado_en is null and o.eliminado_en is null and g.eliminado_en is null),
    ac as (select a.id,a.nombre from acciones a join ps on ps.id=a.plan_id where a.eliminado_en is null),
    os as (select distinct o.id,o.nombre from organizaciones o join ps on ps.organizacion_id=o.id)
    select json_build_object('organizaciones',(select json_agg(os order by id) from os),'planes',(select json_agg(ps order by id) from ps),'acciones',(select json_agg(ac order by id) from ac));`);
  const response = await fetch(`${process.env.PUBLIC_SUPABASE_URL}/functions/v1/auth-login`, {
    method: 'POST', headers: { apikey: process.env.PUBLIC_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.FGE_BENCH_EMAIL, password: process.env.FGE_BENCH_PASSWORD }),
  });
  if (!response.ok) throw new Error(`Login real falló: HTTP ${response.status}`);
  const login = await response.json();
  const token = login.session?.access_token ?? login.access_token;
  if (!token) throw new Error('Contrato de login sin sesión');
  const contexto = { token, esperado, guardado: false };
  const contrato = await pedir('/contrato', contexto);
  if (!contrato.ok) throw new Error(`Compilación real falló: HTTP ${contrato.status}`);
  if (Number(contrato.headers.get('x-fge-bench-mbps')) !== Number(process.env.FGE_PDF_BENCH_MBPS ?? 0)) {
    throw new Error('El caudal declarado no coincide con la configuracion del arnes');
  }
  const compilado = await contrato.json();
  for (const k of ['organizaciones', 'planes', 'acciones']) {
    if (compilado[k].total !== esperado[k].length || hashIds(compilado[k].items) !== hashIds(esperado[k])) throw new Error(`Reporte truncado o fuera de alcance: ${k}`);
  }
  contexto.compilado = compilado;
  await mkdir('test-results/rendimiento', { recursive: true });
  await writeFile('test-results/rendimiento/pdf-contrato-real.json', JSON.stringify(compilado, null, 2));
  return { contexto, meta: { fixture: false, volumen,
    entorno: 'Windows/Node, funciones reales compiladas SSR producción, Supabase local',
    red: process.env.FGE_PDF_BENCH_MBPS
      ? `HTTP loopback con transporte PDF limitado a ${process.env.FGE_PDF_BENCH_MBPS} Mbps en el arnes; no acredita red Cloud`
      : 'HTTP loopback, sin caudal externo acreditado', perfil: 'Coordinador Chile; JWT normal y RLS',
    filtros, alcance: 'Compilación + generación + recepción HTTP local; no acredita recursos/cold starts de Vercel' } };
}
function pedir(path, contexto) {
  return fetch(`${base}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${contexto.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(filtros), signal: AbortSignal.timeout(120000) });
}
export async function ejecutarRecorrido(contexto) {
  const response = await pedir('/pdf', contexto);
  const pdf = Buffer.from(await response.arrayBuffer());
  if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) throw new Error(`PDF real falló: HTTP ${response.status}`);
  const tiempo = response.headers.get('server-timing') ?? '';
  const duracion = clave => Number(tiempo.match(new RegExp(`${clave};dur=([\\d.]+)`))?.[1] ?? NaN);
  return { pdf, contenido: JSON.parse(response.headers.get('x-fge-contenido') ?? '{}'),
    compilacionMs: duracion('compilacion'), generacionMs: duracion('generacion') };
}
async function textosPdf(pdf) {
  // RF63/RNF17: las fuentes incrustadas requieren decodificar su mapa Unicode.
  const carga = getDocument({ data: new Uint8Array(pdf), useSystemFonts: true });
  const documento = await carga.promise;
  const textos = [];
  try {
    for (let pagina = 1; pagina <= documento.numPages; pagina++) {
      const contenido = await (await documento.getPage(pagina)).getTextContent();
      textos.push(...contenido.items.filter(item => 'str' in item).map(item => item.str));
    }
  } finally {
    await carga.destroy();
  }
  return textos;
}
export async function validarContenido(recibido, pdf, contexto) {
  for (const k of ['organizaciones', 'planes', 'acciones']) {
    if (recibido.contenido[k]?.total !== contexto.esperado[k].length || recibido.contenido[k]?.hashIds !== hashIds(contexto.esperado[k])) throw new Error(`Conteos/IDs inconsistentes: ${k}`);
  }
  const doc = await PDFDocument.load(pdf);
  const textos = await textosPdf(pdf);
  for (const [k, titulo, siguiente] of [['organizaciones', 'Organizaciones', 'Planes'], ['planes', 'Planes', 'Acciones'], ['acciones', 'Acciones', 'Compromisos']]) {
    const inicio = textos.indexOf(`${titulo} (${contexto.esperado[k].length})`);
    const fin = textos.findIndex((t, i) => i > inicio && t.startsWith(`${siguiente} (`));
    if (inicio < 0 || fin < 0) throw new Error(`Falta sección PDF: ${k}`);
    const frecuencias = new Map();
    for (const item of contexto.esperado[k]) frecuencias.set(item.nombre, (frecuencias.get(item.nombre) ?? 0) + 1);
    const seccion = textos.slice(inicio + 1, fin).join(' ').replace(/\s+/g, ' ');
    for (const [nombre, n] of frecuencias) {
      const literal = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      const veces = [...seccion.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'gu'))].length;
      if (veces !== n) throw new Error(`Filas ausentes o repetidas en PDF: ${k} / ${nombre} (${veces}/${n})`);
    }
  }
  if (!contexto.guardado) {
    await writeFile('test-results/rendimiento/pdf-real-muestra.pdf', pdf);
    await writeFile('test-results/rendimiento/pdf-contenido-verificado.json', JSON.stringify({ paginas: doc.getPageCount(), bytes: pdf.length,
      seccionesVerificadas: ['organizaciones', 'planes', 'acciones'], filas: recibido.contenido }, null, 2));
    contexto.guardado = true;
  }
  return true;
}
