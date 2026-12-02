import {
  createHash,
} from 'node:crypto';

import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';

import {
  dirname,
  join,
  relative,
  resolve,
} from 'node:path';

import {
  spawnSync,
} from 'node:child_process';

import {
  fileURLToPath,
} from 'node:url';

/* -------------------------------------------------------------------------- */
/* Configuración                                                               */
/* -------------------------------------------------------------------------- */

const RAIZ_PROYECTO =
  process.cwd();

const MODO =
  process.env.SUPABASE_BACKUP_MODE ??
  'local';

const MODOS_VALIDOS =
  new Set([
    'local',
    'linked',
  ]);

if (
  !MODOS_VALIDOS.has(
    MODO
  )
) {
  throw new Error(
    'SUPABASE_BACKUP_MODE debe ser "local" o "linked".'
  );
}

const BUCKETS = [
  'evidencias',
  'legal',
  'programas',
];

const RAIZ_RESPALDOS =
  resolve(
    process.env.SUPABASE_BACKUP_DIR ??
      join(
        RAIZ_PROYECTO,
        '..',
        'respaldos-fge'
      )
  );

const FECHA =
  new Date();

const SELLO =
  FECHA
    .toISOString()
    .replace(
      /[:.]/g,
      '-'
    );

const NOMBRE_RESPALDO =
  `supabase-${SELLO}`;

const DIRECTORIO_PARCIAL =
  join(
    RAIZ_RESPALDOS,
    `${NOMBRE_RESPALDO}.partial`
  );

const DIRECTORIO_FINAL =
  join(
    RAIZ_RESPALDOS,
    NOMBRE_RESPALDO
  );

const DIRECTORIO_DB =
  join(
    DIRECTORIO_PARCIAL,
    'database'
  );

const DIRECTORIO_STORAGE =
  join(
    DIRECTORIO_PARCIAL,
    'storage'
  );

const EJECUTABLE_NPX =
  'npx';

const VERSION_CLI_SUPABASE =
  '2.121.0';
/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

export function sanearTexto(texto) {
  if (typeof texto !== 'string') return '';
  let saneado = texto
    // Formato URI postgresql://usuario:password@host...
    .replace(/(postgres(?:ql)?:\/\/[^:\s@]+:)[^@\s]+(@)/gi, '$1***$2')
    // Argumento --password <pass> o -p <pass> o --password=<pass>
    .replace(/(--password(?:\s+|=))[^\s]+/gi, '$1***')
    .replace(/(-p\s+)[^\s]+/gi, '$1***')
    // Parámetro password=...
    .replace(/(password=)[^&\s]+/gi, '$1***')
    // Flag --db-url <url>
    .replace(/(--db-url\s+(?:postgres(?:ql)?:\/\/[^:\s@]+:))[^@\s]+(@)/gi, '$1***$2');

  for (const nombre of [
    'SUPABASE_DB_URL',
    'SUPABASE_DB_PASSWORD',
    'SUPABASE_ACCESS_TOKEN',
  ]) {
    const secreto = process.env[nombre];
    if (!secreto) continue;
    saneado = saneado.replaceAll(secreto, '***');
    try {
      saneado = saneado.replaceAll(encodeURIComponent(secreto), '***');
    } catch {
      // El valor original ya se saneó; una codificación inválida no debe
      // impedir que se informe el fallo operativo.
    }
  }

  return saneado;
}

export function validarConfiguracionCloud(entorno = process.env) {
  const faltantes = [];
  if (!entorno.SUPABASE_PROJECT_REF) faltantes.push('SUPABASE_PROJECT_REF');
  if (!entorno.SUPABASE_ACCESS_TOKEN) faltantes.push('SUPABASE_ACCESS_TOKEN');
  if (!entorno.SUPABASE_DB_URL) faltantes.push('SUPABASE_DB_URL');

  if (faltantes.length) {
    throw new Error(
      `Falta configurar la conexión Cloud requerida: ${faltantes.join(', ')}.`
    );
  }

  let url;
  try {
    url = new URL(entorno.SUPABASE_DB_URL);
  } catch {
    throw new Error('SUPABASE_DB_URL no es una URL válida de PostgreSQL.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('SUPABASE_DB_URL debe usar el protocolo PostgreSQL.');
  }
  if (!url.password && !entorno.SUPABASE_DB_PASSWORD) {
    throw new Error(
      'SUPABASE_DB_URL debe incluir la contraseña o configurar SUPABASE_DB_PASSWORD.'
    );
  }
  if (!/^[a-z0-9-]+$/i.test(entorno.SUPABASE_PROJECT_REF)) {
    throw new Error('SUPABASE_PROJECT_REF tiene un formato inválido.');
  }
}

export function sanearArgumentos(argumentos) {
  return argumentos.map((arg, idx, array) => {
    if (typeof arg !== 'string') return arg;
    if (idx > 0 && (array[idx - 1] === '--password' || array[idx - 1] === '-p')) {
      return '***';
    }
    return sanearTexto(arg);
  });
}

export function ejecutar(
  programa,
  argumentos,
  opciones = {},
  ejecutor = spawnSync
) {
  const resultado =
  ejecutor(
    programa,
    argumentos,
    {
      cwd:
        RAIZ_PROYECTO,

      env:
        process.env,

      encoding:
        'utf8',

      shell:
        process.platform ===
        'win32',

      stdio:
        opciones.capturar
          ? [
              'ignore',
              'pipe',
              'pipe',
            ]
          : 'inherit',
    }
  );

  if (
    resultado.error
  ) {
    if (resultado.error.message) {
      resultado.error.message = sanearTexto(resultado.error.message);
    }
    throw resultado.error;
  }

  if (
    resultado.status !== 0
  ) {
    const detalle =
      opciones.capturar
        ? sanearTexto(
            resultado.stderr ||
            resultado.stdout ||
            ''
          ).trim()
        : '';

    const argsSaneados = sanearArgumentos(argumentos);

    throw new Error(
      [
        `Falló el comando: ${programa} ${argsSaneados.join(' ')}`,
        detalle,
      ]
        .filter(Boolean)
        .join('\n')
    );
  }

  return (
    resultado.stdout ??
    ''
  ).trim();
}

function supabase(
  argumentos,
  opciones = {}
) {
  return ejecutar(
    EJECUTABLE_NPX,
    [
      '--yes',
      `supabase@${VERSION_CLI_SUPABASE}`,
      ...argumentos,
    ],
    {
      ...opciones,
      // En Cloud la salida del proceso se captura para poder sanear mensajes
      // de error antes de enviarlos a GitHub Actions.
      capturar: opciones.capturar ?? (MODO === 'linked'),
    }
  );
}

async function sha256(
  ruta
) {
  const contenido =
    await readFile(
      ruta
    );

  return createHash(
    'sha256'
  )
    .update(
      contenido
    )
    .digest(
      'hex'
    );
}

async function listarArchivos(
  directorio
) {
  const resultado = [];

  const entradas =
    await readdir(
      directorio,
      {
        withFileTypes:
          true,
      }
    );

  for (
    const entrada of
    entradas
  ) {
    const ruta =
      join(
        directorio,
        entrada.name
      );

    if (
      entrada.isDirectory()
    ) {
      resultado.push(
        ...await listarArchivos(
          ruta
        )
      );

      continue;
    }

    if (
      entrada.isFile()
    ) {
      resultado.push(
        ruta
      );
    }
  }

  return resultado;
}

async function describirArchivo(
  ruta,
  base
) {
  const info =
    await stat(
      ruta
    );

  return {
    ruta:
      relative(
        base,
        ruta
      )
        .replaceAll(
          '\\',
          '/'
        ),

    bytes:
      info.size,

    sha256:
      await sha256(
        ruta
      ),
  };
}

async function describirDirectorio(
  directorio,
  base
) {
  const archivos =
    await listarArchivos(
      directorio
    );

  const detalles = [];

  let bytes =
    0;

  for (
    const archivo of
    archivos
  ) {
    const detalle =
      await describirArchivo(
        archivo,
        base
      );

    detalles.push(
      detalle
    );

    bytes +=
      detalle.bytes;
  }

  detalles.sort(
    (
      a,
      b
    ) =>
      a.ruta.localeCompare(
        b.ruta
      )
  );

  return {
    totalArchivos:
      detalles.length,

    totalBytes:
      bytes,

    archivos:
      detalles,
  };
}

function argumentosConexionDb() {
  if (
    MODO ===
    'local'
  ) {
    return [
      '--local',
    ];
  }

  const dbUrl =
    process.env
      .SUPABASE_DB_URL;

  if (
    dbUrl
  ) {
    return [
      '--db-url',
      dbUrl,
    ];
  }

  return [
    '--linked',
  ];
}

function argumentosConexionStorage() {
  return MODO ===
    'local'
    ? [
        '--local',
      ]
    : [
        '--linked',
      ];
}

/* -------------------------------------------------------------------------- */
/* Base de datos                                                               */
/* -------------------------------------------------------------------------- */


async function respaldarBaseDatos() {
  console.log(
    '\n[1/3] Respaldando base de datos...'
  );

  const conexion = argumentosConexionDb();

  const roles = join(DIRECTORIO_DB, 'roles.sql');
  const schema = join(DIRECTORIO_DB, 'schema.sql');
  const authSchema = join(DIRECTORIO_DB, 'auth-schema.sql');
  const storageSchema = join(DIRECTORIO_DB, 'storage-schema.sql');
  const authData = join(DIRECTORIO_DB, 'auth-data.sql');
  const storageData = join(DIRECTORIO_DB, 'storage-data.sql');
  const data = join(DIRECTORIO_DB, 'data.sql');

  // 1. Roles de PostgreSQL.
  supabase([
    'db',
    'dump',
    ...conexion,
    '--file',
    roles,
    '--role-only',
  ]);

  // 2. Esquema general de la aplicación.
  supabase([
    'db',
    'dump',
    ...conexion,
    '--file',
    schema,
  ]);

  // 3. Esquema de Auth, conservado como referencia.
  supabase([
    'db',
    'dump',
    ...conexion,
    '--schema',
    'auth',
    '--file',
    authSchema,
  ]);

  // 4. Esquema de Storage, necesario para la restauración.
  supabase([
    'db',
    'dump',
    ...conexion,
    '--schema',
    'storage',
    '--file',
    storageSchema,
  ]);

  // 5. Datos de la base de datos.
  supabase([
    'db',
    'dump',
    ...conexion,
    '--file',
    data,
    '--data-only',
    '--use-copy',
    // Auth y Storage se exportan por separado. No duplicar sus datos.
    '--schema',
    'public,private',
  ]);

  // Omitir el ajuste de una secuencia de un componente interno
  // cuyo esquema no se incluye en el respaldo.
  const contenidoDatos = await readFile(data, 'utf8');

  const datosLimpios = contenidoDatos.replace(
    /^SELECT pg_catalog\.setval\('"supabase_functions"\."hooks_id_seq"', [^;]+;\r?$/gm,
    '-- Secuencia interna omitida en la restauracion.'
  );

  // Fail closed: no se debe restaurar dos veces una tabla de Auth/Storage.
  if (/^(?:COPY|INSERT INTO)\s+"?(?:auth|storage)"?\./gmi.test(datosLimpios)) {
    throw new Error(
      'data.sql contiene tablas de Auth/Storage duplicadas. ' +
      'Revise la selección de esquemas antes de continuar.'
    );
  }

  await writeFile(data, datosLimpios, 'utf8');

  // Los datos de Auth/Storage se exportan explícitamente por esquema.
  // Guardarlos por esquema conserva usuarios, buckets y referencias a objetos.
  async function respaldarDatosEsquema(esquema, archivoDestino, exclusiones = []) {
    const argumentos = [
      'db', 'dump', ...conexion,
      '--data-only', '--use-copy', '--schema', esquema,
      ...exclusiones.flatMap((tabla) => ['--exclude', tabla]),
      '--file', archivoDestino,
    ];

    if (MODO === 'local') {
      supabase(argumentos);
    } else {
      supabase(argumentos, { capturar: true });
    }
  }

  await respaldarDatosEsquema('auth', authData, ['auth.schema_migrations']);
  await respaldarDatosEsquema('storage', storageData, [
    'storage.migrations',
    'storage.buckets_vectors',
    'storage.vector_indexes',
  ]);


  // Respaldar explícitamente las migraciones de Auth y Storage.
  // En modo local usa el contenedor Docker; en modo linked/cloud usa pg_dump o supabase CLI.
  async function respaldarTablaMigraciones(tabla, archivoDestino) {
    let salidaSql = '';

    if (MODO === 'local') {
      const config = await readFile(
        join(RAIZ_PROYECTO, 'supabase', 'config.toml'),
        'utf8'
      );

      const coincidencia = config.match(
        /^\s*project_id\s*=\s*"([^"]+)"/m
      );

      if (!coincidencia) {
        throw new Error(
          'No se encontró project_id en supabase/config.toml.'
        );
      }

      const contenedorOrigen =
        process.env.SUPABASE_SOURCE_DB_CONTAINER ||
        `supabase_db_${coincidencia[1]}`;

      const res = spawnSync(
        'docker',
        [
          'exec',
          contenedorOrigen,
          'pg_dump',
          '-U',
          'supabase_admin',
          '-d',
          'postgres',
          '--data-only',
          `--table=${tabla}`,
          '--no-owner',
          '--no-privileges',
        ],
        {
          encoding: 'utf8',
          maxBuffer: 50 * 1024 * 1024,
        }
      );

      if (res.error) throw res.error;
      if (res.status !== 0) {
        throw new Error(
          `No se pudo respaldar ${tabla} (local):\n${sanearTexto(res.stderr || res.stdout || '')}`
        );
      }
      salidaSql = res.stdout;
    } else {
      // Modo Cloud / linked: compatible con ejecución directa
      const dbUrl = process.env.SUPABASE_DB_URL;
      let dumpExitoso = false;

      // 1. Intentar con pg_dump directo si existe dbUrl
      if (dbUrl) {
        const resPgDump = spawnSync(
          'pg_dump',
          [
            '--dbname',
            dbUrl,
            '--data-only',
            `--table=${tabla}`,
            '--no-owner',
            '--no-privileges',
          ],
          {
            encoding: 'utf8',
            maxBuffer: 50 * 1024 * 1024,
          }
        );

        if (!resPgDump.error && resPgDump.status === 0 && resPgDump.stdout) {
          salidaSql = resPgDump.stdout;
          dumpExitoso = true;
        }
      }

      // Si el runner no incluye pg_dump, usar la misma herramienta en Docker.
      // No se analiza la salida de un dump de esquema completo mediante regex:
      // el filtro de tabla debe aplicarse directamente por pg_dump.
      if (!dumpExitoso && dbUrl) {
        const resDocker = spawnSync(
          'docker',
          [
            'run',
            '--rm',
            'postgres:17-alpine',
            'pg_dump',
            '--dbname',
            dbUrl,
            '--data-only',
            `--table=${tabla}`,
            '--no-owner',
            '--no-privileges',
          ],
          {
            encoding: 'utf8',
            maxBuffer: 50 * 1024 * 1024,
          }
        );

        if (!resDocker.error && resDocker.status === 0 && resDocker.stdout) {
          salidaSql = resDocker.stdout;
          dumpExitoso = true;
        }
      }

      if (!dumpExitoso || !salidaSql) {
        throw new Error(
          `No se pudo respaldar ${tabla} en modo Cloud (${MODO}). ` +
          `Asegúrese de configurar SUPABASE_DB_URL o tener la sesión linked activa.`
        );
      }
    }

    if (
      !salidaSql.includes(`COPY ${tabla}`) &&
      !salidaSql.includes(`INSERT INTO ${tabla}`) &&
      !salidaSql.includes(tabla)
    ) {
      throw new Error(
        `El dump no contiene los datos esperados de ${tabla}.`
      );
    }

    await writeFile(
      archivoDestino,
      salidaSql,
      'utf8'
    );
  }

  const authMigrations = join(
    DIRECTORIO_DB,
    'auth-migrations.sql'
  );
  await respaldarTablaMigraciones('auth.schema_migrations', authMigrations);

  const storageMigrations = join(
    DIRECTORIO_DB,
    'storage-migrations.sql'
  );
  await respaldarTablaMigraciones('storage.migrations', storageMigrations);


 return {
    roles: await describirArchivo(roles, DIRECTORIO_PARCIAL),
    schema: await describirArchivo(schema, DIRECTORIO_PARCIAL),
    authSchema: await describirArchivo(authSchema, DIRECTORIO_PARCIAL),
    storageSchema: await describirArchivo(storageSchema, DIRECTORIO_PARCIAL),
    authData: await describirArchivo(authData, DIRECTORIO_PARCIAL),
    storageData: await describirArchivo(storageData, DIRECTORIO_PARCIAL),
    authMigrations: await describirArchivo(
      authMigrations,
      DIRECTORIO_PARCIAL
    ),
    storageMigrations: await describirArchivo(
      storageMigrations,
      DIRECTORIO_PARCIAL
    ),
    data: await describirArchivo(data, DIRECTORIO_PARCIAL),

  };
}


/* -------------------------------------------------------------------------- */
/* Storage                                                                     */
/* -------------------------------------------------------------------------- */

async function respaldarBucket(
  bucket
) {
  console.log(
    `  - ${bucket}`
  );

  const destino =
    join(
      DIRECTORIO_STORAGE,
      bucket
    );

  const temporal =
    join(
      DIRECTORIO_STORAGE,
      `.${bucket}.descarga`
    );

  await rm(
    destino,
    {
      recursive:
        true,
      force:
        true,
    }
  );

  await rm(
    temporal,
    {
      recursive:
        true,
      force:
        true,
    }
  );

  await mkdir(
    destino,
    {
      recursive:
        true,
    }
  );

  await mkdir(
    temporal,
    {
      recursive:
        true,
    }
  );

  /*
   * La CLI de Supabase en Windows funciona correctamente
   * con rutas relativas POSIX. Una ruta C:\... puede ser
   * interpretada como otro tipo de ubicación.
   */
  const temporalCli =
    relative(
      RAIZ_PROYECTO,
      temporal
    ).replaceAll(
      '\\',
      '/'
    );

  supabase([
    'storage',
    'cp',
    '-r',
    `ss:///${bucket}`,
    temporalCli,
    '--experimental',
    ...argumentosConexionStorage(),
  ]);

  /*
   * Al copiar la raíz completa de un bucket, distintas
   * versiones/plataformas de la CLI pueden conservar el
   * nombre del bucket dentro del directorio destino.
   *
   * Normalizamos el resultado para que el backup siempre sea:
   *
   * storage/<bucket>/<ruta-original-del-objeto>
   */
  const archivosDescargados =
    await listarArchivos(
      temporal
    );

  for (
    const archivo of
    archivosDescargados
  ) {
    const rutaRelativa =
      relative(
        temporal,
        archivo
      );

    const partes =
      rutaRelativa
        .split(/[\\/]+/)
        .filter(Boolean);

    while (
      partes.length > 0 &&
      partes[0] === bucket
    ) {
      partes.shift();
    }

    if (
      partes.length === 0
    ) {
      continue;
    }

    const destinoArchivo =
      join(
        destino,
        ...partes
      );

    await mkdir(
      dirname(
        destinoArchivo
      ),
      {
        recursive:
          true,
      }
    );

    await rename(
      archivo,
      destinoArchivo
    );
  }

  await rm(
    temporal,
    {
      recursive:
        true,
      force:
        true,
    }
  );

  return {
    nombre:
      bucket,

    ...await describirDirectorio(
      destino,
      DIRECTORIO_PARCIAL
    ),
  };
}

async function respaldarStorage() {
  console.log(
    '\n[2/3] Respaldando Supabase Storage...'
  );

  const resultados = [];

  for (
    const bucket of
    BUCKETS
  ) {
    resultados.push(
      await respaldarBucket(
        bucket
      )
    );
  }

  return resultados;
}

/* -------------------------------------------------------------------------- */
/* Manifest                                                                    */
/* -------------------------------------------------------------------------- */

async function obtenerVersionSupabase() {
  return supabase(
    [
      '--version',
    ],
    {
      capturar:
        true,
    }
  );
}

async function escribirManifest(
  baseDatos,
  storage,
  inicio
) {
  console.log(
    '\n[3/3] Generando manifest...'
  );

  const fin =
    new Date();

  const manifest = {
    formato:
      'fge-supabase-backup',

    version:
      2,

    creadoEn:
      FECHA.toISOString(),

    finalizadoEn:
      fin.toISOString(),

    duracionMs:
      fin.getTime() -
      inicio.getTime(),

    origen: {
      modo:
        MODO,

      /*
       * No se guardan contraseñas, URLs con credenciales,
       * access tokens ni service_role keys.
       */
      proyectoRef:
        process.env
          .SUPABASE_PROJECT_REF ??
        null,
    },

    herramientas: {
      node:
        process.version,

      supabaseCli:
        await obtenerVersionSupabase(),
    },

    bucketsEsperados:
      BUCKETS,

    baseDatos,

    storage,
  };

  const ruta =
    join(
      DIRECTORIO_PARCIAL,
      'manifest.json'
    );

  await writeFile(
    ruta,
    `${JSON.stringify(
      manifest,
      null,
      2
    )}\n`,
    'utf8'
  );

  return manifest;
}

/* -------------------------------------------------------------------------- */
/* Ejecución                                                                   */
/* -------------------------------------------------------------------------- */

async function main() {
  const inicio =
    new Date();

  console.log(
    '=========================================='
  );

  console.log(
    ' Respaldo Supabase - Fundación Gestionar'
  );

  console.log(
    '=========================================='
  );

  console.log(
    `Modo: ${MODO}`
  );

  if (MODO === 'linked') {
    validarConfiguracionCloud();
    if (!process.env.SUPABASE_DB_PASSWORD) {
      process.env.SUPABASE_DB_PASSWORD = decodeURIComponent(
        new URL(process.env.SUPABASE_DB_URL).password
      );
    }
    supabase(
      ['link', '--project-ref', process.env.SUPABASE_PROJECT_REF],
      { capturar: true }
    );
  }

  console.log(
    `Destino: ${DIRECTORIO_FINAL}`
  );

  await mkdir(
    RAIZ_RESPALDOS,
    {
      recursive:
        true,
    }
  );

  await rm(
    DIRECTORIO_PARCIAL,
    {
      recursive:
        true,
      force:
        true,
    }
  );

  await mkdir(
    DIRECTORIO_DB,
    {
      recursive:
        true,
    }
  );

  await mkdir(
    DIRECTORIO_STORAGE,
    {
      recursive:
        true,
    }
  );

  try {
    const baseDatos =
      await respaldarBaseDatos();

    const storage =
      await respaldarStorage();

    const manifest =
      await escribirManifest(
        baseDatos,
        storage,
        inicio
      );

    await rename(
      DIRECTORIO_PARCIAL,
      DIRECTORIO_FINAL
    );

    console.log(
      '\nRespaldo completado correctamente.'
    );

    console.log(
      `Directorio: ${DIRECTORIO_FINAL}`
    );

    console.log(
      `Duración: ${(
        manifest.duracionMs /
        1000
      ).toFixed(2)} s`
    );

    for (
      const bucket of
      manifest.storage
    ) {
      console.log(
        `${bucket.nombre}: ${bucket.totalArchivos} archivo(s), ${bucket.totalBytes} bytes`
      );
    }
  } catch (
    error
  ) {
    await rm(
      DIRECTORIO_PARCIAL,
      {
        recursive:
          true,
        force:
          true,
      }
    );

    console.error(
      '\nEl respaldo no pudo completarse.'
    );

    if (
      error instanceof
      Error
    ) {
      console.error(
        sanearTexto(error.message)
      );
    } else {
      console.error(
        sanearTexto(String(error))
      );
    }

    process.exitCode =
      1;
  }
}

const esEjecucionDirecta =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (esEjecucionDirecta && process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  await main();
}
