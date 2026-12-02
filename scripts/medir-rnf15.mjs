// Medicion de RNF15: login y validacion de permisos en backend, p95 < 500 ms.
//
// Uso (con Supabase local, seed y `npm run seed:volumen` aplicados):
//   node scripts/medir-rnf15.mjs [muestrasLogin] [muestrasPermisos]
//
// Mide por separado, como pide S4-T09:
//   login     POST /functions/v1/auth-login: el recorrido completo del
//             backend (bloqueo, GoTrue, perfil activo y registro del evento).
//   permisos  tres operaciones reales evaluadas por RLS con la sesion de un
//             Coordinador: la RPC puede_escribir_pais(), un UPDATE sobre una
//             Accion de otro pais (RLS la filtra y afecta 0 filas, sin dejar
//             cambios ni auditoria) y la lectura paginada de Acciones del
//             pais con el volumen de referencia.
//
// GoTrue limita los inicios de sesion a 30 por IP cada 5 minutos
// (supabase/config.toml, auth.rate_limit.sign_in_sign_ups). El script no
// toca ese limite: ante un 429 descarta la muestra, espera y reintenta, de
// modo que la espera nunca entra en la latencia medida.
//
// Imprime un JSON con entorno, muestras y percentiles para docs/evidencias/rnf15.md.

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import os from 'node:os';

try {
  process.loadEnvFile('.env');
} catch {
  // Variables ya presentes en el proceso.
}

const URL_BASE = (process.env.PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321').replace(/\/$/, '');
const ANON = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const CLAVE = 'fge2026';
const MUESTRAS_LOGIN = Number(process.argv[2] ?? 100);
const MUESTRAS_PERMISOS = Number(process.argv[3] ?? 200);
const CALENTAMIENTO = 5;
const CUENTAS = ['coord.cl@fge.org', 'coord.ar@fge.org', 'coord.uy@fge.org', 'admin@fge.org'];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function cronometrar(fn) {
  const t0 = performance.now();
  const resultado = await fn();
  return { ms: performance.now() - t0, resultado };
}

function percentil(valores, p) {
  const orden = [...valores].sort((a, b) => a - b);
  // Rango mas cercano: el valor que deja al menos p% de las muestras por debajo o igual.
  return orden[Math.max(0, Math.ceil((p / 100) * orden.length) - 1)];
}

function resumen(nombre, valores) {
  const r = (x) => Math.round(x * 10) / 10;
  return {
    escenario: nombre,
    muestras: valores.length,
    min: r(Math.min(...valores)),
    p50: r(percentil(valores, 50)),
    p95: r(percentil(valores, 95)),
    max: r(Math.max(...valores)),
    cumple: percentil(valores, 95) < 500,
  };
}

async function login(correo) {
  return fetch(`${URL_BASE}/functions/v1/auth-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON },
    body: JSON.stringify({ email: correo, password: CLAVE }),
  });
}

async function medirLogin(n) {
  const tiempos = [];
  let esperas = 0;
  let i = 0;
  while (tiempos.length < n + CALENTAMIENTO) {
    const correo = CUENTAS[i++ % CUENTAS.length];
    const { ms, resultado } = await cronometrar(async () => {
      const r = await login(correo);
      await r.arrayBuffer();
      return r.status;
    });
    if (resultado === 200) {
      tiempos.push(ms);
      continue;
    }
    // auth-login responde 401 generico tambien cuando GoTrue devuelve 429.
    // Se descarta la muestra y se espera a que se renueve la ventana.
    esperas++;
    process.stderr.write(`  login ${tiempos.length}/${n + CALENTAMIENTO}: ${resultado}, se espera la ventana de 5 min\n`);
    if (esperas > 20) throw new Error('Demasiados rechazos de login; revisar credenciales o bloqueo');
    await esperar(60_000);
  }
  return tiempos.slice(CALENTAMIENTO);
}

async function sesion(correo) {
  const r = await login(correo);
  if (!r.ok) throw new Error(`No se pudo iniciar sesion con ${correo}: ${r.status}`);
  const { access_token } = await r.json();
  return { apikey: ANON, Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' };
}

async function medir(n, fn) {
  const tiempos = [];
  for (let i = 0; i < n + CALENTAMIENTO; i++) {
    const { ms, resultado } = await cronometrar(fn);
    if (!resultado) throw new Error('Respuesta inesperada durante la medicion');
    tiempos.push(ms);
  }
  return tiempos.slice(CALENTAMIENTO);
}

async function json(r) {
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

function sql(consulta) {
  return execSync(
    `docker exec -i supabase_db_Proyecto_Fundacion_01 psql -U postgres -d postgres -At -c "${consulta}"`,
    { encoding: 'utf8' }
  ).trim();
}

async function main() {
  const headers = await sesion('coord.cl@fge.org');
  const paises = await json(await fetch(`${URL_BASE}/rest/v1/paises?select=id,codigo`, { headers }));
  const chile = paises.find((p) => p.codigo === 'CL').id;
  const argentina = paises.find((p) => p.codigo === 'AR').id;
  const [ajena] = await json(
    await fetch(`${URL_BASE}/rest/v1/acciones?select=id&pais_id=eq.${argentina}&eliminado_en=is.null&limit=1`, { headers })
  );
  if (!ajena) throw new Error('Sin Acciones en Argentina: falta npm run seed:volumen');

  const volumen = sql(
    "select (select count(*) from paises)||' paises, '||(select count(*) from organizaciones where eliminado_en is null and nombre not like 'Zz%')||' organizaciones, '||(select count(*) from planes where eliminado_en is null)||' planes, '||(select count(*) from acciones where eliminado_en is null)||' acciones'"
  );

  process.stderr.write(`Volumen: ${volumen}\nMidiendo permisos (${MUESTRAS_PERMISOS} muestras por escenario)...\n`);

  const rpc = await medir(MUESTRAS_PERMISOS, async () => {
    const r = await fetch(`${URL_BASE}/rest/v1/rpc/puede_escribir_pais`, {
      method: 'POST', headers, body: JSON.stringify({ p_pais_id: argentina }),
    });
    return (await r.json()) === false;
  });

  const updateDenegado = await medir(MUESTRAS_PERMISOS, async () => {
    const r = await fetch(`${URL_BASE}/rest/v1/acciones?id=eq.${ajena.id}`, {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({ nombre: 'No debe cambiar' }),
    });
    const filas = await r.json();
    return r.ok && Array.isArray(filas) && filas.length === 0;
  });

  const listado = await medir(MUESTRAS_PERMISOS, async () => {
    const r = await fetch(
      `${URL_BASE}/rest/v1/acciones?select=id,nombre,estado,fecha_termino&pais_id=eq.${chile}&eliminado_en=is.null&order=fecha_termino&limit=50`,
      { headers }
    );
    const filas = await r.json();
    return r.ok && filas.length > 0;
  });

  process.stderr.write(`Midiendo login (${MUESTRAS_LOGIN} muestras)...\n`);
  const tiemposLogin = await medirLogin(MUESTRAS_LOGIN);

  const paquete = JSON.parse(readFileSync('package.json', 'utf8'));
  const resultado = {
    fecha: new Date().toISOString(),
    commit: execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim(),
    rama: execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim(),
    entorno: {
      so: `${os.type()} ${os.release()}`,
      cpu: os.cpus()[0]?.model,
      nucleos: os.cpus().length,
      memoriaGB: Math.round(os.totalmem() / 2 ** 30),
      node: process.version,
      supabaseCli: execSync('npx supabase --version', { encoding: 'utf8' }).trim(),
      postgres: sql('show server_version'),
      aplicacion: `${paquete.name}@${paquete.version}`,
      urlSupabase: URL_BASE,
    },
    volumen,
    calentamientoDescartado: CALENTAMIENTO,
    escenarios: [
      resumen('login (auth-login completo)', tiemposLogin),
      resumen('permisos: rpc puede_escribir_pais', rpc),
      resumen('permisos: UPDATE denegado por RLS (otro pais)', updateDenegado),
      resumen('permisos: lectura de 50 Acciones del pais con RLS', listado),
    ],
    muestras: {
      login: tiemposLogin.map((x) => Math.round(x)),
      rpc: rpc.map((x) => Math.round(x)),
      updateDenegado: updateDenegado.map((x) => Math.round(x)),
      listado: listado.map((x) => Math.round(x)),
    },
  };

  // Comprobacion final: el UPDATE denegado no dejo rastro.
  const nombre = sql(`select nombre from acciones where id = '${ajena.id}'`);
  if (nombre === 'No debe cambiar') throw new Error('El UPDATE denegado modifico la Accion: RLS no la protegio');

  console.log(JSON.stringify(resultado, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
