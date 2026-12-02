// SCRUM-43: reconstruccion y actualizacion incremental en una COPIA aislada.
// La copia debe conservar los esquemas bootstrap auth/storage/extensions de Supabase.
// FGE_RF103_TEST_DB=fge_rf103_clean node scripts/test-migracion-rf103.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = process.env.FGE_RF103_TEST_DB;
if (!db || !/^fge_rf103_[a-z0-9_]+$/.test(db)) throw new Error('Se requiere una copia aislada fge_rf103_*');
const container = process.env.FGE_TEST_CONTAINER ?? 'supabase_db_Proyecto_Fundacion_01';
function run(input, role = 'postgres') {
  return execFileSync('docker', ['exec', '-i', container, 'psql', '-U', role, '-d', db, '-XqAt', '-v', 'ON_ERROR_STOP=1'],
    { input: `set client_min_messages=warning;\n${input}`, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
}
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
// Comprobar el destino y el bootstrap antes de cualquier reconstrucción destructiva.
assert.equal(run('select current_database();').trim(), db);
assert.equal(run("select to_regclass('auth.users') is not null and to_regclass('storage.objects') is not null;").trim(), 't',
  'La copia necesita el bootstrap completo auth/storage de Supabase.');
run(`drop schema public cascade; drop schema if exists private cascade;
  create schema public authorization postgres;
  grant usage on schema public to anon, authenticated, service_role;
  grant all on schema public to postgres, supabase_admin;
  alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
  truncate auth.users cascade;`, 'supabase_admin');
const migrations = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
for (const file of migrations.filter((f) => f < '0035')) run(read(`supabase/migrations/${file}`));
run(read('scripts/fixtures/seed-rf103-pre0035.sql'));
console.log('OK reconstruccion 0001–0034 y seed');
// Registro anterior a 0035: sin linea y con todos los datos/version guardados.
run(`create table public.rf103_previa as select o.id org, o.pais_id pais, pf.id responsable,
  (select id from public.programas where nombre='Programa de Formalización') programa
  from public.organizaciones o join public.perfiles pf on pf.pais_id=o.pais_id where pf.rol='coordinador' and pf.activo limit 1;
  insert into public.planes(id,organizacion_id,programa_id,pais_id,responsable_id,nombre,situacion,objetivo_general,objetivos_especificos,resultado_esperado,fecha_inicio,fecha_termino)
    select '84000000-0000-4000-8000-000000000001',org,programa,pais,responsable,'Plan anterior ficticio','Situacion','Objetivo','Objetivos','Resultado',current_date,current_date+20 from public.rf103_previa;
  insert into public.acciones(id,plan_id,pais_id,responsable_id,nombre,fecha_inicio,fecha_termino)
    select '84000000-0000-4000-8000-000000000002','84000000-0000-4000-8000-000000000001',pais,responsable,'Accion anterior ficticia',current_date,current_date+10 from public.rf103_previa;`);
const before = run(`select to_jsonb(a) from public.acciones a where id='84000000-0000-4000-8000-000000000002';`).trim();
run(read('supabase/migrations/0035_adaptacion_planes_acciones_rf103.sql'));
assert.equal(run(`select to_jsonb(a)-'linea_accion_id' from public.acciones a where id='84000000-0000-4000-8000-000000000002';`).trim(), before);
assert.equal(run(`select linea_accion_id is null from public.acciones where id='84000000-0000-4000-8000-000000000002';`).trim(), 't');

console.log('OK 0035 incremental: datos y version intactos, linea NULL');
for (const file of migrations.filter((f) => f > '0035_adaptacion_planes_acciones_rf103.sql')) run(read(`supabase/migrations/${file}`));
assert.equal(run(`select to_jsonb(a)-'linea_accion_id' from public.acciones a where id='84000000-0000-4000-8000-000000000002';`).trim(), before, 'El antecedente completo conserva datos y versión hasta la candidata final');
run(`delete from public.acciones where id='84000000-0000-4000-8000-000000000002';
  delete from public.planes where id='84000000-0000-4000-8000-000000000001'; drop table public.rf103_previa;`);
console.log('OK antecedente y versión conservados tras todas las migraciones de la candidata');
const tests = readdirSync(new URL('../supabase/tests/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
let assertions = 0;
for (const file of tests) {
  const out = run(read(`supabase/tests/${file}`));
  assert.ok(!/^not ok|^# Looks like|^# No tests|^Bail out!/m.test(out), `${file}\n${out}`);
  assertions += [...out.matchAll(/^ok \d+/gm)].length;
  console.log(`OK pgTAP ${file}`);
}
console.log(`OK ${tests.length} archivos pgTAP, ${assertions} comprobaciones`);
assert.equal(run("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prosrc ~ '\\m(organizacion_programa|organizacion_linea_accion)\\M';").trim(), '0',
  'No deben quedar funciones que dependan de las tablas puente retiradas.');
run(read('scripts/seed-volumen.sql'));
run(read('scripts/seed-volumen.sql')); // idempotencia
assert.equal(run(`select count(distinct o.id)||'|'||count(distinct p.id)||'|'||count(distinct a.id)
  from public.organizaciones o join public.planes p on p.organizacion_id=o.id
  join public.acciones a on a.plan_id=p.id where o.nombre like 'Volumen %';`).trim(), '50|300|2100');
assert.equal(run(`select count(*) from public.programas;`).trim(), '6');
assert.equal(run(`select count(*) from public.paises;`).trim(), '3');
assert.equal(run(`select count(*)>0 and count(*)<2100 from public.acciones a join public.planes p on p.id=a.plan_id
  join public.organizaciones o on o.id=p.organizacion_id where o.nombre like 'Volumen %' and a.linea_accion_id is not null;`).trim(), 't');
console.log('OK volumen idempotente: 3 paises, 6 Programas, 50 Organizaciones, 300 Planes, 2100 Acciones con/sin linea');
