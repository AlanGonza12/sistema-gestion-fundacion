import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

// RNF33: lote operativo separado; nunca modifica migraciones publicadas.
const carpeta = resolve(process.argv[2] ?? 'test-results/cierre-cloud');
const sha256 = s => createHash('sha256').update(s).digest('hex');
const literal = s => `'${s.replaceAll("'", "''")}'`;
const archivos = (await readdir('supabase/migrations')).filter(n => /^00(5[0-8])_.*\.sql$/.test(n)).sort();
const versiones = Array.from({ length: 9 }, (_, i) => String(50 + i).padStart(4, '0'));
if (archivos.map(n => n.slice(0, 4)).join(',') !== versiones.join(',')) throw new Error('Se esperaban exactamente las versiones 0050–0058.');
const fuentes = [];
const historial = [];
let sql = `begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';
select pg_advisory_xact_lock(hashtext('fge:cierre-fase-5'));
do $pre$
begin
  if (select count(*) from supabase_migrations.schema_migrations) <> 49
    or (select max(version) from supabase_migrations.schema_migrations) <> '0049'
    or to_regclass('public.productos_cotizacion') is not null then
    raise exception 'El destino no coincide con el estado 0049 revisado. No se aplica el lote.';
  end if;
  if exists (select 1 from public.solicitudes_cotizacion where cantidad_estimada::text in ('NaN','Infinity','-Infinity') or cantidad_estimada < 0 or cantidad_estimada > 1000000000) then
    raise exception 'Existen cantidades incompatibles; se requiere revisión antes de migrar.';
  end if;
end $pre$;
`;
for (const archivo of archivos) {
  const original = await readFile(`supabase/migrations/${archivo}`, 'utf8');
  const version = archivo.slice(0, 4);
  const nombre = archivo.slice(5, -4);
  let efectivo = original;
  let excepcion = null;
  if (version === '0052') {
    const marcador = '-- Productos ficticios para la demostración local.';
    const corte = original.indexOf(marcador);
    if (corte < 0 || original.indexOf(marcador, corte + marcador.length) >= 0) throw new Error('Cambió el límite revisado de 0052.');
    efectivo = original.slice(0, corte);
    excepcion = 'Se aplica el esquema/RPC de 0052, excluyendo exclusivamente la carga demo final.';
  }
  if (version === '0053') {
    efectivo = '-- 0053: carga demo retirada del alcance; no se ejecuta DML en Cloud.\n';
    excepcion = 'Versión reconciliada como excepción operativa, sin ejecutar la carga demo.';
  }
  const etiqueta = `$fge_${version}$`;
  if (efectivo.includes(etiqueta)) throw new Error('Delimitador SQL ambiguo.');
  fuentes.push({ archivo, sha256Original: sha256(original), sha256Efectivo: sha256(efectivo), excepcion });
  sql += `\n-- ${archivo}${excepcion ? ` · ${excepcion}` : ''}\n${efectivo}\n`;
  // RNF33: el registro conserva el SQL realmente ejecutado, no el DML excluido.
  historial.push(`insert into supabase_migrations.schema_migrations(version,name,statements) values (${literal(version)},${literal(nombre)},array[${etiqueta}${efectivo}${etiqueta}]);`);
}
sql += `
do $post$
begin
  if exists(select 1 from public.productos_cotizacion) then
    raise exception 'El lote no debe cargar productos de demostración.';
  end if;
end $post$;
${historial.join('\n')}
commit;
`;
await mkdir(carpeta, { recursive: true });
await writeFile(resolve(carpeta, 'lote.sql'), sql);
const proyectoDestino = process.env.SUPABASE_PROJECT_REF?.trim() || 'destino-configurable';
await writeFile(resolve(carpeta, 'manifiesto.json'), JSON.stringify({
  proyectoDestino, estadoInicial: '0049', estadoFinal: '0058',
  sha256Lote: sha256(sql), fuentes,
  advertencia: '0052/0053 tienen una excepción de datos documentada; no se afirma ejecución literal de sus fixtures. Requiere respaldo, aprobación operativa y ensayo previo.',
}, null, 2) + '\n');
console.log(`Lote preparado sin ejecutar: ${carpeta}. SHA-256 ${sha256(sql)}`);
