import { spawn } from 'node:child_process';
import { randomBytes, randomUUID, createHash } from 'node:crypto';

// Ensayo sobre un contenedor expresamente descartable; no acepta proyectos de negocio.
const contenedor = process.env.INVITADOS_TEST_DB_CONTAINER;
if (contenedor !== 'supabase_db_FGE_S5_T02') throw new Error('Usa únicamente el stack aislado FGE_S5_T02.');
function sql(texto) {
  return new Promise((resolve) => {
    const proceso = spawn('docker', ['exec', '-i', contenedor, 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1']);
    let salida = ''; let error = '';
    proceso.stdout.on('data', (dato) => { salida += dato; });
    proceso.stderr.on('data', (dato) => { error += dato; });
    proceso.on('close', (code) => resolve({ code, salida, error }));
    proceso.stdin.end(texto);
  });
}
const hash = (valor) => createHash('sha256').update(valor).digest('hex');
const secreto = () => randomBytes(32).toString('hex');
const solicitud = randomUUID(); const acceso = randomUUID(); const token = secreto();
const sesionA = secreto(); const sesionB = secreto();
const preparar = await sql(`
  insert into public.solicitudes_invitado(id,solicitante_nombre,solicitante_email,estado)
    values('${solicitud}','Concurrencia ficticia','concurrencia-${solicitud}@example.test','aprobada');
  insert into public.accesos_invitado(id,solicitud_id,token_hash,estado_envio,enviado_en)
    values('${acceso}','${solicitud}','${hash(token)}','enviado',now());
`);
if (preparar.code !== 0) throw new Error('No se pudo preparar el fixture aislado.');
try {
  const resultados = await Promise.all([sesionA, sesionB].map((sesion) => sql(`
    begin; set local role anon;
    select public.consumir_enlace_invitado('${token}','${sesion}');
    select pg_sleep(0.2); commit;
  `)));
  if (resultados.filter((r) => r.code === 0).length !== 1 ||
      resultados.filter((r) => r.code !== 0 && r.error.includes('No autorizado')).length !== 1) {
    throw new Error('El consumo concurrente no tuvo exactamente un ganador.');
  }
  const comprobacion = await sql(`select count(*) from public.auditoria where tabla='accesos_invitado'
    and registro_id='${acceso}' and operacion='acceso';`);
  if (comprobacion.salida.trim() !== '1') throw new Error('El primer ingreso no se auditó exactamente una vez.');
  const ganador = resultados[0].code === 0 ? sesionA : sesionB;
  const revocar = await sql(`
    begin; select set_config('request.jwt.claims', json_build_object('sub',
      (select id from public.perfiles where correo='admin@fge.org'),'role','authenticated')::text,true);
    set local role authenticated; select public.revocar_acceso_invitado('${solicitud}'); commit;
  `);
  if (revocar.code !== 0) throw new Error('No se pudo revocar el fixture.');
  const despues = await sql(`set role anon; select public.consultar_sesion_invitado('${ganador}');`);
  if (despues.code === 0 || !despues.error.includes('No autorizado')) throw new Error('La sesión revocada siguió válida.');
  process.stdout.write('Concurrencia real: dos conexiones, un ganador, un acceso auditado y sesión revocada denegada.\n');
} finally {
  await sql(`delete from public.solicitudes_invitado where id='${solicitud}';`);
}
