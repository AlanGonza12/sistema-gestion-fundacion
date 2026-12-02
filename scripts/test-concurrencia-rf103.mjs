// SCRUM-43/RF103. Dos conexiones reales, con bloqueo comprobado antes de COMMIT.
// Uso: FGE_RF103_TEST_DB=fge_rf103_qa node scripts/test-concurrencia-rf103.mjs
// Ejecutar solo contra la copia aislada de QA, nunca contra postgres/Cloud.
import { spawn, execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const db = process.env.FGE_RF103_TEST_DB;
if (!db || !/^fge_rf103_[a-z0-9_]+$/.test(db)) {
  throw new Error('FGE_RF103_TEST_DB debe identificar una copia aislada fge_rf103_*');
}
const container = process.env.FGE_TEST_CONTAINER ?? 'supabase_db_Proyecto_Fundacion_01';
const args = ['exec', '-i', container, 'psql', '-U', 'postgres', '-d', db, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'];
const sql = (query) => execFileSync('docker', [...args, '-c', query], { encoding: 'utf8' }).trim();

function session(name) {
  const proc = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
  // ON_ERROR_STOP puede cerrar psql antes de que el padre cierre stdin.
  proc.stdin.on('error', (error) => { if (error.code !== 'EPIPE') throw error; });
  let out = '', err = '';
  const pending = new Set();
  proc.stdout.on('data', (chunk) => {
    out += chunk;
    for (const wait of pending) if (out.includes(wait.marker)) { pending.delete(wait); clearTimeout(wait.timer); wait.resolve(); }
  });
  proc.stderr.on('data', (chunk) => { err += chunk; });
  const finished = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      for (const wait of pending) { clearTimeout(wait.timer); wait.reject(new Error(`${name}: ${err}`)); }
      resolve({ code, out, err });
    });
  });
  return {
    send(query) { proc.stdin.write(`${query}\n`); },
    mark(marker) {
      return new Promise((resolve, reject) => {
        if (out.includes(marker)) return resolve();
        const wait = { marker, resolve, reject, timer: setTimeout(() => { pending.delete(wait); reject(new Error(`Timeout ${name}: ${out} ${err}`)); }, 15000) };
        pending.add(wait);
      });
    },
    end(query) {
      if (!proc.stdin.destroyed && !proc.stdin.writableEnded) proc.stdin.end(`${query}\n`);
      return finished;
    },
    finished,
  };
}

const planId = '83000000-0000-4000-8000-000000000001';
const actionId = '83000000-0000-4000-8000-000000000002';
const lineId = '83000000-0000-4000-8000-000000000003';
const [org, country, owner, program, other] = sql(`
  select o.id, o.pais_id, pf.id,
    (select id from public.programas where nombre = 'Programa de Formalización'),
    (select id from public.programas where nombre = 'Espacios con Valor')
  from public.organizaciones o join public.perfiles pf on pf.pais_id=o.pais_id
  where pf.rol='coordinador' and pf.activo limit 1;
`).split('|');
const setLine = `update public.acciones set linea_accion_id='${lineId}' where id='${actionId}';`;
const setProgram = `update public.planes set programa_id='${other}' where id='${planId}';`;
const archive = `update public.lineas_accion set eliminado_en=now() where id='${lineId}';`;
const reset = `begin;
  update public.acciones set linea_accion_id=null where id='${actionId}';
  update public.planes set programa_id='${program}' where id='${planId}';
  update public.lineas_accion set programa_id='${program}', eliminado_en=null where id='${lineId}'; commit;`;

sql(`begin;
  insert into public.lineas_accion(id,programa_id,nombre,resultado_esperado)
    values('${lineId}','${program}','Linea ficticia concurrencia RF103','Resultado');
  insert into public.planes(id,organizacion_id,programa_id,pais_id,responsable_id,nombre,situacion,objetivo_general,objetivos_especificos,resultado_esperado,fecha_inicio,fecha_termino)
    values('${planId}','${org}','${program}','${country}','${owner}','Plan ficticio concurrencia','Situacion','Objetivo','Objetivos','Resultado',current_date,current_date+20);
  insert into public.acciones(id,plan_id,pais_id,responsable_id,nombre,fecha_inicio,fecha_termino)
    values('${actionId}','${planId}','${country}','${owner}','Accion ficticia concurrencia',current_date,current_date+10); commit;`);

try {
  for (const isolation of ['read committed', 'repeatable read', 'serializable']) {
    for (const [title, firstQuery, secondQuery] of [
      ['asignar linea / cambiar Programa', setLine, setProgram],
      ['cambiar Programa / asignar linea', setProgram, setLine],
      ['archivar linea / asignar linea', archive, setLine],
      ['asignar linea / mover linea de Programa', setLine, `update public.lineas_accion set programa_id='${other}' where id='${lineId}';`],
    ]) {
      sql(reset);
      const first = session('primera');
      const second = session('segunda');
      // La segunda establece su instantanea ANTES de que la primera escriba.
      second.send(`begin isolation level ${isolation}; set local application_name='rf103_segunda'; select count(*) from public.acciones; select 'instantanea_lista';`);
      await second.mark('instantanea_lista');
      first.send(`begin; ${firstQuery} select 'escritura_lista';`);
      await first.mark('escritura_lista');
      second.send(`${secondQuery} commit;`);
      let blocked = false;
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        blocked = sql(`select exists(select 1 from pg_stat_activity where datname='${db}' and application_name='rf103_segunda' and cardinality(pg_blocking_pids(pid))>0);`) === 't';
        if (blocked) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.ok(blocked, `${title}: segunda conexion debe esperar a la primera`);
      const result1 = await first.end('commit;');
      assert.equal(result1.code, 0, result1.err);
      const result2 = await second.end('');
      assert.notEqual(result2.code, 0, `${title}: la segunda escritura debe rechazarse`);
      assert.match(result2.err, /23514|40001/, result2.err);
      assert.equal(sql(`select count(*) from public.acciones a join public.planes p on p.id=a.plan_id join public.lineas_accion l on l.id=a.linea_accion_id where a.id='${actionId}' and l.programa_id<>p.programa_id;`), '0');
      console.log(`OK ${isolation}: ${title}`);
    }
  }
} finally {
  // Solo las filas ficticias creadas por esta prueba; la auditoria se conserva.
  sql(`delete from public.acciones where id='${actionId}'; delete from public.planes where id='${planId}'; delete from public.lineas_accion where id='${lineId}';`);
}
