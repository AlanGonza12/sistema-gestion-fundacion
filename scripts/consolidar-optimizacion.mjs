/** Compara muestras conservadas; jamás sustituye errores por tiempos válidos. */
import { readFile, writeFile } from 'node:fs/promises';
const dir = 'docs/evidencias/rendimiento/';
const leer = async nombre => JSON.parse(await readFile(`${dir}${nombre}-2026-10-19.json`, 'utf8'));
const [base, nav, pdfBase, pdf] = await Promise.all([
  leer('integracion'), leer('navegacion-optimizada'), leer('pdf-real'), leer('pdf-optimizado'),
]);
if (base.volumen.huellaAccionesVolumen !== nav.volumen.huellaAccionesVolumen) throw Error('Cambió la huella del volumen');
if (nav.iteraciones !== 30 || nav.warmupPorEscenario !== 1 || pdf.iteraciones !== 30 || pdf.warmup !== 1) throw Error('Condiciones de muestras distintas');
if (nav.escenarios.length !== base.escenarios.length || new Set(nav.escenarios.map(e => e.id)).size !== base.escenarios.length ||
    base.escenarios.some(b => !nav.escenarios.some(e => e.id === b.id))) throw Error('Faltan escenarios');
const p95 = a => [...a].sort((a, b) => a - b)[Math.ceil(.95 * a.length) - 1];
for (const e of nav.escenarios) {
  if (e.resumen && (e.errores.length || e.muestras.length !== 30 || p95(e.muestras.map(m => m.ms)) !== e.resumen.p95Ms)) throw Error('Resumen inválido');
}
if (pdf.resumen && (pdf.errores.length || pdf.muestras.length !== 30 || p95(pdf.muestras.map(m => m.totalMs)) !== pdf.resumen.p95Ms)) throw Error('PDF inválido');
const n = v => Number.isFinite(v) ? v.toFixed(2) : 'Sin p95 válido';
const filas = nav.escenarios.map(e => ({ escenario: e.id, rnf: e.rnf,
  baselineMs: base.escenarios.find(b => b.id === e.id)?.resumen?.p95Ms ?? null,
  optimizadoMs: e.resumen?.p95Ms ?? null, muestras: e.muestras.length,
  cumple: Boolean(e.resumen && (e.rnf === 'RNF14' ? e.resumen.p95Ms <= 1500 : e.resumen.p95Ms < 3000)),
}));
filas.push({ escenario: 'PDF completo (104 páginas)', rnf: 'RNF17', baselineMs: pdfBase.resumen.p95Ms,
  optimizadoMs: pdf.resumen?.p95Ms ?? null, muestras: pdf.muestras.length, cumple: Boolean(pdf.resumen && pdf.resumen.p95Ms < 3000) });
const tabla = ['| Escenario | RNF | Baseline p95 (ms) | Optimizado p95 (ms) | Límite (ms) | Estado local |',
  '|---|---|---:|---:|---:|---|', ...filas.map(f => `| ${f.escenario} | ${f.rnf} | ${n(f.baselineMs)} | ${n(f.optimizadoMs)} | ${f.rnf === 'RNF14' ? '≤1.500' : '<3.000'} | ${f.cumple ? 'Cumple' : 'Pendiente'} |`)].join('\n');
const path = 'docs/proyecto/mediciones-rendimiento.md';
let md = await readFile(path, 'utf8');
const inicio = '<!-- OPTIMIZACION-FASE4 -->', fin = '<!-- /OPTIMIZACION-FASE4 -->';
const a = md.indexOf(inicio), b = md.indexOf(fin);
if (a < 0 || b < a) throw Error('Faltan marcadores de optimización');
md = md.slice(0, a + inicio.length) + '\n' + tabla + '\n' + md.slice(b);
await writeFile(path, md);
await writeFile(`${dir}comparacion-optimizada-2026-10-19.json`, JSON.stringify({ filas, huella: nav.volumen.huellaAccionesVolumen }, null, 2));
console.log(tabla);
