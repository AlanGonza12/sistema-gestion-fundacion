/** Actualiza las tablas del registro desde las muestras, conservando históricos. */
import { readFile, writeFile } from 'node:fs/promises';
const fecha = process.argv[2] ?? '2026-10-19';
if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('Fecha inválida');
const base = 'docs/evidencias/rendimiento/';
const leer = async nombre => JSON.parse((await readFile(`${base}${nombre}-${fecha}.json`, 'utf8')).replace(/^\uFEFF/, ''));
const [nav, pdf, navAntes, pdfAntes] = await Promise.all([
  leer('integracion'), leer('pdf-real'), leer('integracion-antes-analyze'), leer('pdf-real-antes-analyze'),
]);
const numero = n => Number.isFinite(n) ? n.toFixed(2) : '—';
const fila = (nombre, rnf, resumen, estado, n) => `| ${nombre} | ${rnf} | ${n ?? resumen?.n ?? '—'} | ${numero(resumen?.minimoMs)} | ${numero(resumen?.promedioMs)} | ${numero(resumen?.p95Ms)} | ${estado} |`;
const cabecera = '| Escenario | RNF / límite (ms) | N | Mínimo (ms) | Promedio (ms) | p95 (ms) | Estado local |\n|---|---|---:|---:|---:|---:|---|';
let md = await readFile('docs/proyecto/mediciones-rendimiento.md', 'utf8');
function reemplazar(marca, texto) {
  const inicio = `<!-- ${marca} -->`, fin = `<!-- /${marca} -->`;
  const a = md.indexOf(inicio), b = md.indexOf(fin, a);
  if (a < 0 || b < 0) throw new Error(`Falta marcador ${marca}`);
  md = md.slice(0, a + inicio.length) + '\n' + texto + '\n' + md.slice(b);
}
const tablaNav = [cabecera, ...nav.escenarios.map(e => fila(e.id, `${e.rnf} ${e.rnf === 'RNF14' ? '≤1.500' : '<3.000'}`, e.resumen, e.estado, e.muestras.length))].join('\n');
const comparacion = [
  '| Escenario | p95 antes ANALYZE (ms) | p95 después (ms) | Estado posterior |',
  '|---|---:|---:|---|',
  ...nav.escenarios.map(e => `| ${e.id} | ${numero(navAntes.escenarios.find(a => a.id === e.id)?.resumen?.p95Ms)} | ${numero(e.resumen?.p95Ms)} | ${e.estado} |`),
].join('\n');
const contenido = nav.escenarios.filter(e => e.dashboard && e.contenidoVerificado).map(e => {
  const c = e.contenidoVerificado;
  return `- ${e.id}: ${c.pais}; ${c.organizaciones} organizaciones activas, ${c.planes} planes activos, avance ${c.avance}%; ${c.visibles}/${c.totalSeguimiento} acciones de seguimiento visibles, sin IDs repetidos ni de otro país.`;
}).join('\n');
const p95 = valores => [...valores].sort((a, b) => a - b)[Math.ceil(.95 * valores.length) - 1];
const ttfb = nav.escenarios.filter(e => e.resumen).map(e => `| ${e.id} | ${numero(p95(e.muestras.map(m => m.ttfbMs)))} | ${numero(e.resumen.p95Ms)} |`).join('\n');
reemplazar('RESULTADOS-FASE4', `Corrida de producción local del ${fecha}, después de actualizar estadísticas SQL. ${nav.iteraciones} muestras por escenario y ${nav.warmupPorEscenario} calentamiento excluido. Los límites se evalúan sin redondear.\n\n${tablaNav}\n\n${contenido}\n\n**Antes/después con los mismos datos:**\n\n${comparacion}\n\nEl Dashboard previo quedó inválido por fallo SQL (57014) y error de vista; sus series parciales no tienen p95 de aceptación.\n\n| Escenario | TTFB p95 (ms) | Recorrido p95 (ms) |\n|---|---:|---:|\n${ttfb}\n\nFuentes: [corrida final](../evidencias/rendimiento/integracion-${fecha}.json) y [antes del mantenimiento](../evidencias/rendimiento/integracion-antes-analyze-${fecha}.json).\n\n\`\`\`powershell\nnpm run build\nnode scripts/preview-produccion.mjs --port 4326\n# En otra terminal, con las credenciales semilla en FGE_BENCH_EMAIL/PASSWORD:\nnode scripts/medir-rendimiento.mjs --base-url http://127.0.0.1:4326 --iterations 30 --warmup 1 --channel msedge --server-mode vercel-production-local --profile-label 'Coordinador Chile' --scenarios scripts/escenarios-fase4.json --output test-results/rendimiento/integracion.json\n\`\`\``);
reemplazar('RESULTADOS-PDF-REAL', [
  cabecera,
  fila('PDF completo antes ANALYZE', 'RNF17 <3.000', pdfAntes.resumen, pdfAntes.estado),
  fila('PDF completo después ANALYZE', 'RNF17 <3.000', pdf.resumen, pdf.estado),
  '', '| Fase después de ANALYZE | Mínimo (ms) | Promedio (ms) | p95 (ms) |', '|---|---:|---:|---:|',
  ...Object.entries(pdf.fases ?? {}).map(([k, s]) => `| ${k} | ${numero(s.minimoMs)} | ${numero(s.promedioMs)} | ${numero(s.p95Ms)} |`),
  '', `30 documentos nuevos, más un calentamiento excluido, con 52 Organizaciones con planes, 302 Planes y 2.106 Acciones; 104 páginas, aproximadamente 498 KB por documento. Los 22 registros semilla sin Plan no aparecen en el reporte: el contrato compila Organizaciones desde sus Planes.`,
  '', `Muestras: [antes](../evidencias/rendimiento/pdf-real-antes-analyze-${fecha}.json) y [después](../evidencias/rendimiento/pdf-real-${fecha}.json). La suma de p95 de fases no es el p95 total. La verificación de contenido se ejecuta fuera del cronómetro y un fallo invalida la serie. El tiempo observado sigue siendo local; la aprobación en Cloud requiere su propia corrida.`,
].join('\n'));
await writeFile('docs/proyecto/mediciones-rendimiento.md', md);
console.log('Tablas consolidadas a partir de JSON; no se infiere cumplimiento Cloud.');
