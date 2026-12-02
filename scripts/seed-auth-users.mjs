import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const PAISES = [
  {
    codigo: 'CL',
    nombre: 'Chile',
    codigo_telefonico: '+56',
    zona_horaria: 'America/Santiago',
  },
  {
    codigo: 'AR',
    nombre: 'Argentina',
    codigo_telefonico: '+54',
    zona_horaria: 'America/Argentina/Buenos_Aires',
  },
  {
    codigo: 'UY',
    nombre: 'Uruguay',
    codigo_telefonico: '+598',
    zona_horaria: 'America/Montevideo',
  },
];

const PASSWORD = 'fge2026';
const PASSWORDS_ANTERIORES = ['FGE-desarrollo-2026'];

// Los nombres coinciden con supabase/seed.sql: este script corre despues de
// `db:reset` y, si difieren, renombra las cuentas y las pruebas e2e que eligen
// al responsable por nombre dejan de encontrarlo.
const USUARIOS = [
  {
    email: 'admin@fge.org',
    nombre: 'Administrador Global',
    rol: 'administrador',
    pais: null,
  },
  {
    email: 'coord.cl@fge.org',
    nombre: 'Coordinador Chile',
    rol: 'coordinador',
    pais: 'CL',
  },
  {
    email: 'coord.ar@fge.org',
    nombre: 'Coordinador Argentina',
    rol: 'coordinador',
    pais: 'AR',
  },
  {
    email: 'coord.uy@fge.org',
    nombre: 'Coordinador Uruguay',
    rol: 'coordinador',
    pais: 'UY',
  },
  // Cuenta tecnica de desarrollo para probar matriz de visibilidad y
  // middleware. El flujo real de Invitado se implementa en Fase 5: solicitud,
  // aprobacion, enlace de un solo uso, 24 horas de vigencia y revocacion.
  {
    email: 'invitado@fge.org',
    nombre: 'Invitada Desarrollo',
    rol: 'invitado',
    pais: null,
  },
];

function cargarEnv() {
  const envPath = resolve(process.cwd(), '.env');
  const contenido = readFileSync(envPath, 'utf8');

  for (const linea of contenido.split(/\r?\n/)) {
    if (!linea || linea.trim().startsWith('#')) continue;
    const separador = linea.indexOf('=');
    if (separador === -1) continue;

    const nombre = linea.slice(0, separador).trim();
    const valor = linea.slice(separador + 1).trim().replace(/^"|"$/g, '');
    process.env[nombre] ??= valor;
  }
}

function exigirEnv(nombre) {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta ${nombre}. Copia .env.example a .env y rellena el valor.`);
  }
  return valor;
}

async function asegurarPaises(supabase) {
  const { data, error } = await supabase
    .from('paises')
    .upsert(PAISES, { onConflict: 'codigo' })
    .select('id, codigo');

  if (error) throw error;

  return new Map(data.map((pais) => [pais.codigo, pais.id]));
}

async function buscarUsuarioPorEmail(supabase, email) {
  for (const password of [PASSWORD, ...PASSWORDS_ANTERIORES]) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error && data.user) {
      return { user: data.user, passwordActual: password };
    }
  }

  return null;
}

async function asegurarUsuario({ authClient, dbClient, usuario, paisesPorCodigo }) {
  const paisId = usuario.pais ? paisesPorCodigo.get(usuario.pais) : null;

  const sesionExistente = await buscarUsuarioPorEmail(authClient, usuario.email);
  let authUser = sesionExistente?.user ?? null;

  if (!authUser) {
    const { data, error } = await authClient.auth.signUp({
      email: usuario.email,
      password: PASSWORD,
      options: {
        data: { nombre: usuario.nombre },
      },
    });
    if (error) throw error;
    authUser = data.user;
  }

  if (!authUser) {
    throw new Error(`No se pudo crear o iniciar sesion con ${usuario.email}.`);
  }

  if (sesionExistente && sesionExistente.passwordActual !== PASSWORD) {
    const { error } = await authClient.auth.updateUser({ password: PASSWORD });
    if (error) throw error;
  }

  const { error: perfilError } = await dbClient.from('perfiles').upsert(
    {
      id: authUser.id,
      rol: usuario.rol,
      pais_id: paisId,
      nombre: usuario.nombre,
      correo: usuario.email,
      activo: true,
      actualizado_en: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (perfilError) throw perfilError;

  return authUser.id;
}

async function main() {
  cargarEnv();

  const supabaseUrl = exigirEnv('PUBLIC_SUPABASE_URL');
  const publishableKey = exigirEnv('PUBLIC_SUPABASE_ANON_KEY');
  const secretKey = exigirEnv('SUPABASE_SERVICE_ROLE_KEY');

  const dbClient = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const authClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const paisesPorCodigo = await asegurarPaises(dbClient);
  const credenciales = [];

  for (const usuario of USUARIOS) {
    await asegurarUsuario({ authClient, dbClient, usuario, paisesPorCodigo });
    credenciales.push(`${usuario.email} / ${PASSWORD}`);
  }

  console.log('Usuarios de desarrollo listos:');
  for (const credencial of credenciales) {
    console.log(`- ${credencial}`);
  }
}

main().catch((error) => {
  console.error('No se pudieron crear los usuarios de desarrollo.');
  console.error(error);
  process.exitCode = 1;
});
