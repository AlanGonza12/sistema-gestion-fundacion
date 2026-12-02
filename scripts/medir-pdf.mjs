/** S4-T02 / RNF17. Contrato PROPUESTO para un adaptador de medición.
 * Fixture: node scripts/medir-pdf.mjs --mode fixture --iterations 30
 * Real: --mode real --adapter ./ruta/adaptador.mjs
 * El fixture valida el arnés, nunca acredita RNF17 ni serverless.
 * No importa ni modifica implementaciones de Alan/Pablo pendientes de entrega.
 */
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { cpus, totalmem, platform, release } from 'node:os';
import assert from 'node:assert/strict';

const REFERENCIA = Object.freeze({ paises: 3, organizaciones: 50, planes: 300, acciones: 2100 });
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function estadisticas(valores) {
  if (!valores.length || valores.some(n => !Number.isFinite(n) || n < 0)) throw new Error('Muestras inválidas');
  const ordenados = [...valores].sort((a, b) => a - b);
  return { n: valores.length, minimoMs: ordenados[0], promedioMs: valores.reduce((a, b) => a + b, 0) / valores.length,
    p95Ms: ordenados[Math.ceil(0.95 * valores.length) - 1], maximoMs: ordenados.at(-1) };
}
const cumpleTiempo = ms => ms < 3000;

/** Adaptador acordable: preparar, compilarReporte, generarPdf, exportarPdf,
 * validarContenido. Los nombres solo describen este arnés: se envuelven las
 * funciones definitivas de reportes/ y pdf.ts sin cambiar sus exports.
 * Preparación/login y validación quedan fuera del tiempo RNF17.
 * Cada muestra recompila y regenera; no reutiliza un documento precompilado.
 */
export async function medirMuestra(adaptador, contexto) {
  if (typeof adaptador.ejecutarRecorrido === 'function') {
    const inicio = performance.now();
    const recibido = await adaptador.ejecutarRecorrido(contexto);
    const totalMs = performance.now() - inicio;
    const bytes = Buffer.from(recibido.pdf);
    if (bytes.length < 100 || bytes.subarray(0, 5).toString() !== '%PDF-' || !bytes.subarray(-64).toString().includes('%%EOF')) throw new Error('PDF incompleto o inválido');
    if (await adaptador.validarContenido(recibido, bytes, contexto) !== true) throw new Error('PDF con contenido incorrecto');
    const { compilacionMs, generacionMs } = recibido;
    if (![compilacionMs, generacionMs].every(n => Number.isFinite(n) && n >= 0) || compilacionMs + generacionMs > totalMs) throw new Error('Server-Timing inválido');
    return { totalMs, compilacionMs, generacionMs,
      exportacionMs: totalMs - compilacionMs - generacionMs,
      bytes: bytes.length, sha256: sha256(bytes) };
  }
  const inicio = performance.now();
  const compilado = await adaptador.compilarReporte(contexto);
  const finCompilacion = performance.now();
  const pdf = await adaptador.generarPdf(compilado, contexto);
  const finGeneracion = performance.now();
  if (!(pdf instanceof Uint8Array)) throw new Error('generarPdf debe devolver Uint8Array o Buffer');
  const exportacion = await adaptador.exportarPdf(pdf, contexto);
  const finExportacion = performance.now();

  // Comprobar integridad después del cronómetro, sin ocultar fallos rápidos.
  const bytes = Buffer.from(pdf);
  if (bytes.length < 100 || bytes.subarray(0, 5).toString() !== '%PDF-' || !bytes.subarray(-64).toString().includes('%%EOF')) throw new Error('PDF incompleto o inválido');
  if (!exportacion?.completa || exportacion.bytesRecibidos !== bytes.length || exportacion.sha256 !== sha256(bytes)) throw new Error('Exportación incompleta o con bytes alterados');
  if (await adaptador.validarContenido(compilado, bytes, contexto) !== true) throw new Error('PDF con datos faltantes, duplicados o incorrectos');
  return { totalMs: finExportacion - inicio, compilacionMs: finCompilacion - inicio,
    generacionMs: finGeneracion - finCompilacion, exportacionMs: finExportacion - finGeneracion,
    bytes: bytes.length, sha256: exportacion.sha256 };
}

/** PDF mínimo generado en cada muestra, exclusivamente para probar el arnés.
 * Tiene xref, offsets y stream válidos. Resume el fixture; no es el reporte RF62.
 */
function pdfFixture(texto) {
  const escape = s => s.replace(/[\\()]/g, '\\$&');
  const stream = `BT /F1 12 Tf 40 750 Td (${escape(texto)}) Tj ET\n`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n'; const offsets = [0];
  objetos.forEach((o, i) => { offsets.push(Buffer.byteLength(body)); body += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const startxref = Buffer.byteLength(body);
  body += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('');
  body += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;
  return Buffer.from(body);
}

function crearFixture() {
  return {
    async preparar() {
      const organizaciones = Array.from({ length: 50 }, (_, i) => ({ id: `O${i}`, pais: i < 20 ? 'CL' : i < 35 ? 'AR' : 'UY' }));
      const planes = Array.from({ length: 300 }, (_, i) => ({ id: `P${i}`, organizacion: `O${Math.floor(i / 6)}` }));
      const acciones = Array.from({ length: 2100 }, (_, i) => ({ id: `A${i}`, plan: `P${Math.floor(i / 7)}` }));
      return { contexto: { organizaciones, planes, acciones }, meta: { fixture: true, volumen: REFERENCIA,
        entorno: 'Node local, datos en memoria', red: 'Sin red', perfil: 'Sin sesión, datos sintéticos',
        filtros: 'Todo el fixture; resumen de conteos', alcance: 'fixture del arnés, no serverless' } };
    },
    async compilarReporte(ctx) {
      const orgs = new Set(ctx.organizaciones.map(o => o.id)), planes = new Set(ctx.planes.map(p => p.id));
      if (orgs.size !== 50 || planes.size !== 300 || new Set(ctx.acciones.map(a => a.id)).size !== 2100 ||
          ctx.planes.some(p => !orgs.has(p.organizacion)) || ctx.acciones.some(a => !planes.has(a.plan))) throw new Error('Fixture inconsistente');
      return { organizaciones: ctx.organizaciones.length, planes: ctx.planes.length, acciones: ctx.acciones.length };
    },
    async generarPdf(compilado) { return pdfFixture(`FIXTURE ONLY: Org ${compilado.organizaciones}, Plan ${compilado.planes}, Acc ${compilado.acciones}`); },
    async exportarPdf(pdf) {
      // Solo copia en memoria: no simula una descarga o transporte serverless.
      const recibido = Buffer.from(pdf);
      return { completa: true, bytesRecibidos: recibido.length, sha256: sha256(recibido) };
    },
    async validarContenido(compilado, pdf) {
      return compilado.organizaciones === 50 && compilado.planes === 300 && compilado.acciones === 2100 &&
        pdf.includes(Buffer.from('FIXTURE ONLY: Org 50, Plan 300, Acc 2100'));
    },
  };
}

async function probarArnes() {
  assert.equal(estadisticas(Array.from({ length: 30 }, (_, i) => 30 - i)).p95Ms, 29);
  assert.equal(estadisticas(Array.from({ length: 15 }, (_, i) => i + 1)).p95Ms, 15);
  assert.equal(estadisticas([1, 2, 3]).promedioMs, 2);
  assert.throws(() => estadisticas([])); assert.throws(() => estadisticas([NaN]));
  assert.equal(cumpleTiempo(3000), false); assert.equal(cumpleTiempo(2999.99), true);
  const fixture = crearFixture(), { contexto } = await fixture.preparar();
  const ok = await medirMuestra(fixture, contexto); assert.ok(ok.bytes > 100);
  await assert.rejects(medirMuestra({ ...fixture, compilarReporte() { throw new Error('consulta fallida'); } }, contexto), /consulta fallida/);
  await assert.rejects(medirMuestra({ ...fixture, generarPdf: async () => Buffer.from('inválido') }, contexto), /PDF incompleto/);
  await assert.rejects(medirMuestra({ ...fixture, exportarPdf: async () => ({ completa: false }) }, contexto), /Exportación incompleta/);
  await assert.rejects(medirMuestra({ ...fixture, exportarPdf: async () => ({ completa: true, bytesRecibidos: ok.bytes, sha256: 'distinto' }) }, contexto), /bytes alterados/);
  await assert.rejects(medirMuestra({ ...fixture, validarContenido: async () => false }, contexto), /datos faltantes/);
  console.log('OK arnés: p95, umbral estricto, fixture 50/300/2100 y rechazo de fallos de compilación/PDF/exportación/contenido.');
}

async function main() {
  if (process.argv.includes('--self-test')) { await probarArnes(); return; }
  const opts = {}, permitidos = new Set(['mode', 'adapter', 'iterations', 'warmup', 'output']);
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i].slice(2), value = process.argv[i + 1];
    if (!process.argv[i].startsWith('--') || !permitidos.has(key) || !value || value.startsWith('--')) throw new Error('Parámetros inválidos');
    opts[key] = value;
  }
  const mode = opts.mode ?? 'fixture', n = Number(opts.iterations ?? 30), warmup = Number(opts.warmup ?? 1);
  if (!['fixture', 'real'].includes(mode) || !Number.isInteger(n) || n < 15 || n > 1000 || !Number.isInteger(warmup) || warmup < 1 || warmup > 10) throw new Error('Usa mode fixture/real, 15–1000 muestras y 1–10 calentamientos');
  if (mode === 'real' && !opts.adapter) throw new Error('Modo real necesita el adaptador de compilación/generación/exportación integrado');
  if (mode === 'fixture' && opts.adapter) throw new Error('No se acepta adapter en modo fixture');
  const adaptador = mode === 'fixture' ? crearFixture() : await import(pathToFileURL(resolve(opts.adapter)).href);
  const funciones = typeof adaptador.ejecutarRecorrido === 'function'
    ? ['preparar', 'ejecutarRecorrido', 'validarContenido']
    : ['preparar', 'compilarReporte', 'generarPdf', 'exportarPdf', 'validarContenido'];
  for (const fn of funciones) if (typeof adaptador[fn] !== 'function') throw new Error(`Falta el contrato ${fn}`);
  const { contexto, meta } = await adaptador.preparar();
  if (!meta?.volumen || Object.entries(REFERENCIA).some(([k, v]) => !Number.isInteger(meta.volumen[k]) || meta.volumen[k] < v) ||
      !meta.entorno || !meta.red || !meta.perfil || !meta.filtros || !meta.alcance || meta.fixture !== (mode === 'fixture')) throw new Error('Metadatos/volumen del contrato incompletos');
  // Solo exportar los campos públicos del contrato, nunca propiedades extra
  // que un adaptador pudiera añadir junto a contexto o sesión.
  const metaPublica = {
    fixture: meta.fixture,
    volumen: Object.fromEntries(Object.keys(REFERENCIA).map(k => [k, meta.volumen[k]])),
    entorno: meta.entorno, red: meta.red, perfil: meta.perfil, filtros: meta.filtros, alcance: meta.alcance,
  };
  const salida = opts.output ?? `test-results/rendimiento/pdf-${mode}.json`;
  const resultado = { fechaUTC: new Date().toISOString(), mode, version: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    node: process.version, equipo: { sistema: platform(), version: release(), cpu: cpus()[0]?.model, ramBytes: totalmem() },
    contratoVersion: 1, metodoP95: 'nearest-rank', umbralMs: 3000, warmup, iteraciones: n, meta: metaPublica,
    calentamientos: [], muestras: [], errores: [] };
  // meta solo contiene información pública de prueba; nunca contexto/sesiones.
  try {
    for (let i = -warmup; i < n; i++) {
      try {
        const muestra = await medirMuestra(adaptador, contexto);
        (i < 0 ? resultado.calentamientos : resultado.muestras).push(muestra);
      } catch (error) {
        console.error(`Muestra inválida (${i < 0 ? 'warmup' : i + 1}): ${error instanceof Error ? error.message : 'Error'}`);
        resultado.errores.push({ muestra: i < 0 ? 'warmup' : i + 1, mensaje: 'Compilación, generación, exportación o contenido inválidos. Corrida inválida.' });
        break;
      }
    }
    if (!resultado.errores.length && resultado.muestras.length === n) {
      resultado.resumen = estadisticas(resultado.muestras.map(m => m.totalMs));
      resultado.fases = Object.fromEntries(['compilacionMs', 'generacionMs', 'exportacionMs'].map(k => [k, estadisticas(resultado.muestras.map(m => m[k]))]));
      resultado.estado = mode === 'fixture' ? 'Arnés validado con fixture; RNF17 NO evaluado' : cumpleTiempo(resultado.resumen.p95Ms) ? 'Tiempo dentro del umbral en entorno declarado; aceptación RNF17 pendiente de revisión' : 'Requiere optimización';
    } else { resultado.estado = 'Corrida inválida; sin dictamen RNF17'; process.exitCode = 1; }
  } finally {
    await mkdir(dirname(salida), { recursive: true });
    await writeFile(salida, JSON.stringify(resultado, null, 2) + '\n');
  }
  console.log(`${resultado.estado}; n=${resultado.muestras.length}; p95=${resultado.resumen?.p95Ms.toFixed(3) ?? 'N/D'} ms; registro=${salida}`);
}
await main();
