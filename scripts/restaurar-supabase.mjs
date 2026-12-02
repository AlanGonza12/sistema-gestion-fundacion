import { createHash, randomBytes } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, open, readFile, readdir, rm, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { relative, resolve, sep, isAbsolute } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const FORMATO = 'fge-supabase-backup';
const VERSION = 2;
const BUCKETS = ['evidencias', 'legal', 'programas'];

// Solo imágenes oficiales de Supabase con versión explícita (o digest).
// No admitir opciones Docker, latest, repositorios arbitrarios ni comandos.
export function validarImagenRecuperacion(imagen) {
  if (typeof imagen !== 'string' || /\s/.test(imagen) || !/^(?:public\.ecr\.aws\/)?supabase\/postgres(?::\d+(?:\.\d+){2,})?(?:@sha256:[a-f0-9]{64})?$/.test(imagen) ||
      (!imagen.includes(':') && !imagen.includes('@sha256:'))) {
    throw new Error('Imagen de recuperación inválida: use supabase/postgres o public.ecr.aws/supabase/postgres con versión fija o digest SHA-256.');
  }
  return imagen;
}

export async function seleccionarImagenRecuperacion(
  entorno = process.env,
  leerConfig = () => readFile(resolve('supabase/config.toml'), 'utf8'),
  ejecutarComando = ejecutar,
) {
  if (entorno.SUPABASE_RESTORE_IMAGE !== undefined) {
    return validarImagenRecuperacion(entorno.SUPABASE_RESTORE_IMAGE);
  }

  // Compatibilidad con el ensayo local anterior. La ruta explícita no lee
  // configuración local ni consulta el contenedor de origen.
  let contenedorOrigen = entorno.SUPABASE_SOURCE_DB_CONTAINER;
  if (!contenedorOrigen) {
    let config;
    try {
      config = await leerConfig();
    } catch {
      throw new Error('No hay configuración de origen disponible. Configure SUPABASE_RESTORE_IMAGE.');
    }
    const coincidencia = config.match(/^\s*project_id\s*=\s*"([^"]+)"/m);
    if (!coincidencia) throw new Error('No se encontró project_id; configure SUPABASE_RESTORE_IMAGE.');
    contenedorOrigen = `supabase_db_${coincidencia[1]}`;
  }
  if (/\s/.test(contenedorOrigen) || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(contenedorOrigen)) {
    throw new Error('Nombre de contenedor de origen inválido.');
  }
  try {
    return validarImagenRecuperacion(ejecutarComando('docker', [
      'inspect', '--format={{.Config.Image}}', contenedorOrigen,
    ]));
  } catch {
    throw new Error('No se pudo resolver la imagen del origen. Configure SUPABASE_RESTORE_IMAGE con una imagen Supabase compatible disponible localmente.');
  }
}

export function versionMayorRespaldo(volcados) {
  const versiones = new Set(volcados.flatMap((sql) =>
    [...sql.matchAll(/^-- Dumped from database version (\d+)(?:\.\d+)+[^\r\n]*$/gm)]
      .map((m) => Number(m[1]))
  ));
  if (versiones.size !== 1 || [...versiones][0] < 10) {
    throw new Error('No se pudo determinar una única versión mayor PostgreSQL desde las cabeceras del respaldo. Verifique el origen antes de recuperar.');
  }
  return [...versiones][0];
}

export function validarCompatibilidadPostgres(mayorOrigen, serverVersionNum) {
  const texto = String(serverVersionNum).trim();
  const numero = Number(texto);
  if (!/^\d{6}$/.test(texto) || !Number.isSafeInteger(mayorOrigen) ||
      mayorOrigen < 10 || Math.floor(numero / 10000) !== mayorOrigen) {
    throw new Error('PostgreSQL de destino no coincide con la versión mayor del respaldo; no se importó SQL.');
  }
}

async function leerCabeceraSql(ruta) {
  const archivo = await open(ruta, 'r');
  try {
    // Las cabeceras pg_dump preceden los datos. Evitar retener todos los
    // volcados completos en memoria al comprobar compatibilidad.
    const buffer = Buffer.alloc(64 * 1024);
    const { bytesRead } = await archivo.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead).toString('utf8');
  } finally {
    await archivo.close();
  }
}

function ejecutar(programa, argumentos, opciones = {}) {
  const resultado = spawnSync(programa, argumentos, {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    ...opciones,
  });

  if (resultado.error) throw resultado.error;

  if (resultado.status !== 0) {
    throw new Error(
      `${programa} terminó con código ${resultado.status}.\n` +
      `${resultado.stderr || resultado.stdout || ''}`
    );
  }

  return (resultado.stdout || '').trim();
}

async function sha256(ruta) {
  return createHash('sha256')
    .update(await readFile(ruta))
    .digest('hex');
}

function rutaSegura(base, ruta) {
  if (typeof ruta !== 'string' || !ruta.trim()) {
    throw new Error('Ruta vacía o inválida en el manifest.');
  }

  const normalizada = ruta.replaceAll('\\', '/');

  if (
    normalizada.startsWith('/') ||
    /^[a-zA-Z]:/.test(normalizada) ||
    normalizada.split('/').includes('..')
  ) {
    throw new Error(`Ruta insegura en el manifest: ${ruta}`);
  }

  const absoluta = resolve(base, ...normalizada.split('/'));
  const relativa = relative(base, absoluta);

  if (
    relativa === '..' ||
    relativa.startsWith(`..${sep}`) ||
    isAbsolute(relativa)
  ) {
    throw new Error(`La ruta escapa del respaldo: ${ruta}`);
  }

  return absoluta;
}

async function listarArchivos(directorio) {
  const resultado = [];

  for (const entrada of await readdir(directorio, {
    withFileTypes: true,
  })) {
    const ruta = resolve(directorio, entrada.name);

    if (entrada.isSymbolicLink()) {
      throw new Error(`No se admiten enlaces simbólicos: ${ruta}`);
    }

    if (entrada.isDirectory()) {
      resultado.push(...await listarArchivos(ruta));
    } else if (entrada.isFile()) {
      resultado.push(ruta);
    } else {
      throw new Error(`Tipo de archivo no admitido: ${ruta}`);
    }
  }

  return resultado;
}

async function validarArchivo(base, registro, etiqueta) {
  if (!registro || typeof registro !== 'object') {
    throw new Error(`${etiqueta}: falta el registro del manifest.`);
  }

  const ruta = rutaSegura(base, registro.ruta);
  const info = await stat(ruta);

  if (!info.isFile()) {
    throw new Error(`${etiqueta}: no es un archivo.`);
  }

  if (!Number.isSafeInteger(registro.bytes) ||
      registro.bytes !== info.size) {
    throw new Error(`${etiqueta}: el tamaño no coincide.`);
  }

  if (typeof registro.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(registro.sha256)) {
    throw new Error(`${etiqueta}: hash SHA-256 inválido.`);
  }

  if ((await sha256(ruta)) !== registro.sha256.toLowerCase()) {
    throw new Error(`${etiqueta}: el hash SHA-256 no coincide.`);
  }

  console.log(`[OK] ${etiqueta}`);
  return ruta;
}

async function validarRespaldo(directorio) {
  const raiz = resolve(directorio);
  const manifest = JSON.parse(
    await readFile(resolve(raiz, 'manifest.json'), 'utf8')
  );

  if (manifest.formato !== FORMATO || manifest.version !== VERSION) {
    throw new Error('Formato o versión de manifest no compatible.');
  }

  const archivosStorage = [];
  for (const bucket of BUCKETS) {
    if (!manifest.bucketsEsperados?.includes(bucket)) {
      throw new Error(`Falta el bucket ${bucket} en el manifest.`);
    }

    const registros = (manifest.storage || []).filter(
      (item) => item.nombre === bucket
    );

    if (registros.length !== 1) {
      throw new Error(`El manifest debe contener una entrada para ${bucket}.`);
    }

    const registro = registros[0];
    const directorioBucket = resolve(raiz, 'storage', bucket);

    if (!(await stat(directorioBucket)).isDirectory()) {
      throw new Error(`No existe el directorio Storage/${bucket}.`);
    }

    const archivos = await listarArchivos(directorioBucket);

    if (!Array.isArray(registro.archivos)) {
      throw new Error(`Falta el inventario de objetos de Storage/${bucket}.`);
    }

    const rutasManifest = new Set();
    let bytesManifest = 0;
    for (const archivo of registro.archivos) {
      const rutaRelativa = archivo?.ruta?.replaceAll('\\', '/');
      if (!rutaRelativa?.startsWith(`storage/${bucket}/`)) {
        throw new Error(`Ruta fuera del bucket Storage/${bucket}.`);
      }
      if (rutasManifest.has(rutaRelativa)) {
        throw new Error(`Ruta duplicada en el manifest: ${rutaRelativa}`);
      }
      rutasManifest.add(rutaRelativa);
      bytesManifest += archivo.bytes;
      archivosStorage.push({ bucket, ...archivo });
      await validarArchivo(raiz, archivo, `Storage/${bucket}/${rutaRelativa}`);
    }

    const rutasDisco = new Set(archivos.map((ruta) =>
      relative(raiz, ruta).replaceAll('\\', '/')
    ));
    if (rutasDisco.size !== rutasManifest.size ||
        [...rutasDisco].some((ruta) => !rutasManifest.has(ruta))) {
      throw new Error(`El contenido de Storage/${bucket} no coincide con el manifest.`);
    }
    if (registro.totalArchivos !== rutasManifest.size ||
        registro.totalBytes !== bytesManifest) {
      throw new Error(`Los totales declarados para Storage/${bucket} no coinciden.`);
    }

    console.log(`[OK] Storage/${bucket}: ${rutasManifest.size} archivo(s) íntegros.`);
  }


  const roles = await validarArchivo(
    raiz, manifest.baseDatos?.roles, 'database/roles.sql'
  );

  const authSchema = await validarArchivo(
    raiz, manifest.baseDatos?.authSchema, 'database/auth-schema.sql'
  );

  const storageSchema = await validarArchivo(
    raiz, manifest.baseDatos?.storageSchema, 'database/storage-schema.sql'
  );

  const authData = await validarArchivo(
    raiz, manifest.baseDatos?.authData, 'database/auth-data.sql'
  );

  const storageData = await validarArchivo(
    raiz, manifest.baseDatos?.storageData, 'database/storage-data.sql'
  );

  const schema = await validarArchivo(
    raiz, manifest.baseDatos?.schema, 'database/schema.sql'
  );

  const data = await validarArchivo(
    raiz, manifest.baseDatos?.data, 'database/data.sql'
  );

  const authMigrations = await validarArchivo(
  raiz,
  manifest.baseDatos?.authMigrations,
  'database/auth-migrations.sql'
  );
  const storageMigrations = await validarArchivo(
    raiz,
    manifest.baseDatos?.storageMigrations,
    'database/storage-migrations.sql'
  );

  return {
    raiz,
    roles,
    authSchema,
    storageSchema,
    authData,
    storageData,
    authMigrations,
    storageMigrations,
    schema,
    data,
    archivosStorage,
  };

}

function ejecutarSql(contenedor, ruta, tolerarRolesExistentes = false) {
  const contenido = requireBuffer(ruta);

  const resultado = spawnSync(
    'docker',
    [
      'exec', '-i', contenedor,
      'psql', '-X', '-U', 'supabase_admin', '-d', 'postgres',
      '-v', `ON_ERROR_STOP=${tolerarRolesExistentes ? '0' : '1'}`,
    ],
    {
      input: contenido,
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
    }
  );

  if (resultado.error) throw resultado.error;

  const salida = `${resultado.stdout || ''}\n${resultado.stderr || ''}`;

  if (tolerarRolesExistentes) {
    const errores = salida.split(/\r?\n/).filter(
      (linea) => /^ERROR:/i.test(linea.trim())
    );

    const noPermitidos = errores.filter(
      (linea) => !/role ".+" already exists/i.test(linea)
    );

    if (noPermitidos.length > 0) {
      throw new Error(
        `Error al restaurar roles:\n${noPermitidos.join('\n')}`
      );
    }

    if (resultado.status !== 0) {
      throw new Error(`Falló la importación de roles: ${salida}`);
    }

    if (errores.length > 0) {
      console.log(
        '[AVISO] Se omitieron errores de roles que ya existían en la imagen.'
      );
    }

    return;
  }

  if (resultado.status !== 0) {
    throw new Error(`Falló la importación SQL:\n${salida}`);
  }
}

function requireBuffer(ruta) {
  // El SQL se lee directamente como bytes para evitar alteraciones.
  return readFileSync(ruta);
}


async function esperarPostgres(contenedor) {
  for (let intento = 0; intento < 120; intento++) {
    const estado = spawnSync(
      'docker',
      ['inspect', '--format={{.State.Running}}', contenedor],
      { encoding: 'utf8' }
    );

    if (estado.status !== 0 || estado.stdout.trim() !== 'true') {
      const logs = spawnSync(
        'docker',
        ['logs', '--tail', '60', contenedor],
        { encoding: 'utf8', maxBuffer: 1024 * 1024 }
      );

      throw new Error(
        'El contenedor PostgreSQL terminó durante la inicialización.\n' +
        (logs.stdout || '') +
        (logs.stderr || '')
      );
    }

    const logs = spawnSync(
      'docker',
      ['logs', contenedor],
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );

    const salida = `${logs.stdout || ''}\n${logs.stderr || ''}`;

    const inicializacionCompleta = salida.includes(
      'PostgreSQL init process complete; ready for start up.'
    );

    if (inicializacionCompleta) {
      const resultado = spawnSync(
        'docker',
        [
          'exec',
          contenedor,
          'pg_isready',
          '-U',
          'supabase_admin',
          '-d',
          'postgres',
        ],
        { encoding: 'utf8' }
      );

      if (resultado.status === 0) {
        return;
      }
    }

    await esperar(1000);
  }

  throw new Error(
    'PostgreSQL no completó su inicialización en 120 segundos.'
  );
}



async function main() {
  const argumento = process.argv[2];

  if (!argumento) {
    throw new Error(
      'Uso: node scripts/restaurar-supabase.mjs <directorio-del-respaldo>'
    );
  }

  console.log('==========================================');
  console.log(' Restauración aislada - Fundación Gestionar');
  console.log('==========================================');

  // Validar el manifiesto y la integridad de los nueve archivos SQL.
  const respaldo = await validarRespaldo(argumento);
  const mayorOrigen = versionMayorRespaldo(await Promise.all([
    respaldo.schema, respaldo.authSchema, respaldo.storageSchema, respaldo.data,
    respaldo.authData, respaldo.storageData, respaldo.authMigrations, respaldo.storageMigrations,
  ].map(leerCabeceraSql)));
  const imagen = await seleccionarImagenRecuperacion();

  const directorioStorageRestaurado = await mkdtemp(
    resolve(tmpdir(), 'fge-restore-storage-')
  );

  console.log(`Imagen PostgreSQL: ${imagen}`);
  console.log('El contenedor temporal no tendrá conexión de red.');

  const contenedor = `fge-restore-test-${Date.now()}`;
  const contraseñaTemporal = randomBytes(32).toString('hex');
  let creado = false;

  try {
    // Crear un contenedor aislado para la restauración.
    ejecutar('docker', [
      'run',
      '--pull=never',
      '-d',
      '--name',
      contenedor,
      '--network',
      'none',
      '--label',
      'fge.restore.temporary=true',
      '-e',
      `POSTGRES_PASSWORD=${contraseñaTemporal}`,
      '-e',
      'POSTGRES_USER=supabase_admin',
      '-e',
      'POSTGRES_DB=postgres',
      imagen,
    ]);

    creado = true;

    console.log('[1/5] Esperando PostgreSQL...');
    await esperarPostgres(contenedor);

    validarCompatibilidadPostgres(mayorOrigen, ejecutar('docker', [
      'exec', contenedor, 'psql', '-X', '-U', 'supabase_admin',
      '-d', 'postgres', '-At', '-c', 'SHOW server_version_num;',
    ]));
    console.log('[OK] Versión mayor PostgreSQL compatible. Extensiones y APIs requieren verificación independiente.');

    // Preparar los roles necesarios para importar los esquemas.
    console.log('[2/5] Restaurando roles...');

    const existeRolRealtime = ejecutar('docker', [
      'exec',
      contenedor,
      'psql',
      '-X',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-At',
      '-c',
      "SELECT 1 FROM pg_roles WHERE rolname = 'supabase_realtime_admin';",
    ]);

    if (existeRolRealtime !== '1') {
      ejecutar('docker', [
        'exec',
        contenedor,
        'psql',
        '-X',
        '-U',
        'supabase_admin',
        '-d',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
        '-c',
        'CREATE ROLE supabase_realtime_admin;',
      ]);

      console.log(
        '[OK] Rol interno supabase_realtime_admin preparado.'
      );
    }

    ejecutarSql(contenedor, respaldo.roles, true);

    // El destino Supabase puede conceder permisos adicionales al crear
    // objetos en public. Esos GRANT no aparecen como REVOKE en un dump
    // cuyo origen nunca los tuvo: neutralizarlos antes de crear objetos
    // permite que se restauren exclusivamente los ACL explícitos del dump.
    // IN SCHEMA conserva los defaults globales de PostgreSQL (p. ej. EXECUTE
    // de PUBLIC cuando el objeto original no tenía ACL personalizado).
    ejecutar('docker', [
      'exec', contenedor, 'psql', '-X', '-U', 'supabase_admin',
      '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', `
DO $$
DECLARE propietario text; tipo text;
BEGIN
  FOREACH propietario IN ARRAY ARRAY['supabase_admin', 'postgres'] LOOP
    FOREACH tipo IN ARRAY ARRAY['TABLES', 'SEQUENCES', 'FUNCTIONS'] LOOP
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON %s FROM PUBLIC, anon, authenticated, service_role',
        propietario, tipo
      );
    END LOOP;
  END LOOP;
END
$$;
`,
    ]);
    console.log('[OK] Defaults adicionales del destino neutralizados antes de restaurar ACL.');

    // Desactivar temporalmente los triggers internos de GraphQL.
    // Esto solo afecta al contenedor aislado.
    const sqlDesactivarTriggersGraphql = `
DO $$
DECLARE
  nombre text;
BEGIN
  FOR nombre IN
    SELECT evtname
    FROM pg_event_trigger
    WHERE evtname IN (
      'issue_graphql_placeholder',
      'issue_pg_graphql_access'
    )
      AND evtenabled <> 'D'
  LOOP
    EXECUTE format(
      'ALTER EVENT TRIGGER %I DISABLE',
      nombre
    );

    RAISE NOTICE 'Trigger GraphQL desactivado: %', nombre;
  END LOOP;
END
$$;
`;

    ejecutar('docker', [
      'exec',
      contenedor,
      'psql',
      '-X',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sqlDesactivarTriggersGraphql,
    ]);

    console.log(
      '[OK] Triggers GraphQL desactivados en el contenedor temporal.'
    );

    // Reconstruir Auth y Storage desde los esquemas respaldados.
    // La eliminación ocurre exclusivamente en el contenedor temporal.
    console.log('[3/5] Reconstruyendo esquemas de Auth y Storage...');

    const sqlEliminarEsquemasPrevios = `
DROP SCHEMA IF EXISTS storage CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;
`;

    ejecutar('docker', [
      'exec',
      contenedor,
      'psql',
      '-X',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sqlEliminarEsquemasPrevios,
    ]);


    ejecutarSql(contenedor, respaldo.authSchema);
    console.log('[OK] Esquema de Auth importado.');

    ejecutarSql(contenedor, respaldo.authMigrations);
    console.log(
      '[OK] Migraciones de Auth importadas.'
    );
    ejecutarSql(contenedor, respaldo.authData);
    console.log('[OK] Usuarios y datos de Auth importados.');

    // Las funciones de la aplicación deben existir antes
    // de importar las políticas que las utilizan en Storage.
    console.log('[4/5] Restaurando esquema general...');

    ejecutarSql(contenedor, respaldo.schema);
    console.log('[OK] Esquema general importado.');

    console.log('[5/5] Restaurando esquema de Storage y datos...');


    ejecutarSql(contenedor, respaldo.storageSchema);
    console.log('[OK] Esquema de Storage importado.');

    // Restaurar el historial de migraciones de Storage.
    ejecutarSql(contenedor, respaldo.storageMigrations);
    console.log('[OK] Migraciones de Storage importadas.');
    ejecutarSql(contenedor, respaldo.storageData);
    console.log('[OK] Buckets y referencias de Storage importados.');

    // Restaurar los datos generales.
    ejecutarSql(contenedor, respaldo.data);

    // Recuperar los objetos en un directorio temporal aislado y comparar
    // nuevamente sus hashes. No se conecta a Storage Cloud ni lo modifica.
    for (const archivo of respaldo.archivosStorage) {
      const origen = rutaSegura(respaldo.raiz, archivo.ruta);
      const destino = rutaSegura(
        directorioStorageRestaurado,
        `${archivo.bucket}/${archivo.ruta.slice(`storage/${archivo.bucket}/`.length)}`
      );
      await mkdir(resolve(destino, '..'), { recursive: true });
      await copyFile(origen, destino);
      if (await sha256(destino) !== archivo.sha256.toLowerCase()) {
        throw new Error(`Falló la verificación del objeto restaurado: ${archivo.ruta}`);
      }
    }
    console.log(
      `[OK] ${respaldo.archivosStorage.length} objeto(s) copiados y verificados en destino aislado.`
    );

    // Comprobar que la restauración contiene las tablas esperadas.
    console.log('[5/5] Verificando la restauración...');

    const consultaTablasPublic = `
SELECT count(*)
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE';
`;

    const cantidadTablasPublic = Number(
      ejecutar('docker', [
        'exec',
        contenedor,
        'psql',
        '-X',
        '-U',
        'supabase_admin',
        '-d',
        'postgres',
        '-At',
        '-c',
        consultaTablasPublic,
      ])
    );

    if (
      !Number.isSafeInteger(cantidadTablasPublic) ||
      cantidadTablasPublic < 1
    ) {
      throw new Error(
        'La restauración terminó, pero no se encontraron tablas en public.'
      );
    }

    // Verificar la columna que causaba el fallo de importación.
    const consultaIpAddress = `
SELECT count(*)
FROM information_schema.columns
WHERE table_schema = 'auth'
  AND table_name = 'audit_log_entries'
  AND column_name = 'ip_address';
`;

    const cantidadColumnaIpAddress = Number(
      ejecutar('docker', [
        'exec',
        contenedor,
        'psql',
        '-X',
        '-U',
        'supabase_admin',
        '-d',
        'postgres',
        '-At',
        '-c',
        consultaIpAddress,
      ])
    );

    if (cantidadColumnaIpAddress !== 1) {
      throw new Error(
        'La restauración terminó, pero falta ' +
        'auth.audit_log_entries.ip_address.'
      );
    }

    // Confirmar que los esquemas restaurados existen.
    const consultaEsquemas = `
SELECT count(*)
FROM information_schema.schemata
WHERE schema_name IN ('auth', 'storage');
`;

    const cantidadEsquemas = Number(
      ejecutar('docker', [
        'exec',
        contenedor,
        'psql',
        '-X',
        '-U',
        'supabase_admin',
        '-d',
        'postgres',
        '-At',
        '-c',
        consultaEsquemas,
      ])
    );

    if (cantidadEsquemas !== 2) {
      throw new Error(
        'No se encontraron los dos esquemas esperados: auth y storage.'
      );
    }

    console.log(
      `[OK] Se encontraron ${cantidadTablasPublic} tablas en public.`
    );
    console.log(
      '[OK] Existe auth.audit_log_entries.ip_address.'
    );
    console.log('[OK] Existen los esquemas auth y storage.');

    console.log(
      'ENSAYO AISLADO POSTGRESQL Y BYTES COMPLETADO; NO CERTIFICA APIS SUPABASE NI RTO.'
    );
  } finally {
    await rm(directorioStorageRestaurado, { recursive: true, force: true });
    if (creado) {
      if (process.env.SUPABASE_RESTORE_KEEP_CONTAINER === '1') {
        console.log(`Contenedor temporal conservado: ${contenedor}`);
        console.log(
          `Para eliminarlo: docker rm -f -v ${contenedor}`
        );
      } else {
        console.log('Eliminando el contenedor temporal...');

        const resultado = spawnSync(
          'docker',
          ['rm', '-f', '-v', contenedor],
          { encoding: 'utf8' }
        );

        if (resultado.status !== 0) {
          console.error(
            `AVISO: elimina manualmente el contenedor ${contenedor}.`
          );
        }
      }
    }
  }
}


if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[ERROR] ${error.message}`);
    process.exitCode = 1;
  });
}
