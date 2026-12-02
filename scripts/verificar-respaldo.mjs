import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

const FORMATO_ESPERADO = 'fge-supabase-backup';
const VERSION_ESPERADA = 2;

const BUCKETS_ESPERADOS = [
  'evidencias',
  'legal',
  'programas',
];

function registrarError(errores, mensaje) {
  errores.push(mensaje);
  console.error(`[ERROR] ${mensaje}`);
}

async function calcularSha256(ruta) {
  const contenido = await readFile(ruta);

  return createHash('sha256')
    .update(contenido)
    .digest('hex');
}

function resolverRutaSegura(base, ruta) {
  if (typeof ruta !== 'string' || ruta.trim() === '') {
    throw new Error('La ruta del manifest está vacía o no es válida.');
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
    throw new Error(`La ruta sale del respaldo: ${ruta}`);
  }

  return absoluta;
}

async function listarArchivos(directorio) {
  const resultado = [];
  const entradas = await readdir(directorio, { withFileTypes: true });

  for (const entrada of entradas) {
    const ruta = resolve(directorio, entrada.name);

    if (entrada.isDirectory()) {
      resultado.push(...await listarArchivos(ruta));
    } else if (entrada.isFile()) {
      resultado.push(ruta);
    }
  }

  return resultado;
}

async function verificarArchivo(ruta, registro, etiqueta, errores) {
  const erroresIniciales = errores.length;

  if (!registro || typeof registro !== 'object') {
    registrarError(errores, `${etiqueta}: registro inexistente en el manifest.`);
    return null;
  }

  let info;

  try {
    info = await stat(ruta);
  } catch {
    registrarError(errores, `${etiqueta}: archivo faltante (${ruta}).`);
    return null;
  }

  if (!info.isFile()) {
    registrarError(errores, `${etiqueta}: la ruta no corresponde a un archivo.`);
    return null;
  }

  if (
    !Number.isSafeInteger(registro.bytes) ||
    registro.bytes < 0
  ) {
    registrarError(errores, `${etiqueta}: tamaño inválido en el manifest.`);
  } else if (info.size !== registro.bytes) {
    registrarError(
      errores,
      `${etiqueta}: tamaño diferente. Esperado ${registro.bytes}, actual ${info.size}.`,
    );
  }

  if (
    typeof registro.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(registro.sha256)
  ) {
    registrarError(errores, `${etiqueta}: hash SHA-256 inválido en el manifest.`);
  } else {
    try {
      const hashActual = await calcularSha256(ruta);

      if (hashActual.toLowerCase() !== registro.sha256.toLowerCase()) {
        registrarError(errores, `${etiqueta}: el hash SHA-256 no coincide.`);
      }
    } catch (error) {
      registrarError(
        errores,
        `${etiqueta}: no se pudo calcular el hash: ${error.message}`,
      );
    }
  }

  if (errores.length === erroresIniciales) {
    console.log(`[OK] ${etiqueta}`);
  }

  return {
    bytes: info.size,
  };
}

function resolverRutaStorage(raiz, bucket, ruta) {
  if (typeof ruta !== 'string' || ruta.trim() === '') {
    throw new Error('El archivo no tiene una ruta válida en el manifest.');
  }

  const normalizada = ruta.replaceAll('\\', '/');
  let relativa;

  if (
    normalizada === `storage/${bucket}` ||
    normalizada.startsWith(`storage/${bucket}/`)
  ) {
    relativa = normalizada;
  } else if (
    normalizada === bucket ||
    normalizada.startsWith(`${bucket}/`)
  ) {
    relativa = `storage/${normalizada}`;
  } else {
    relativa = `storage/${bucket}/${normalizada}`;
  }

  const rutaAbsoluta = resolverRutaSegura(raiz, relativa);
  const directorioBucket = resolve(raiz, 'storage', bucket);
  const desdeBucket = relative(directorioBucket, rutaAbsoluta);

  if (
    desdeBucket === '..' ||
    desdeBucket.startsWith(`..${sep}`) ||
    isAbsolute(desdeBucket)
  ) {
    throw new Error(`La ruta no pertenece al bucket ${bucket}: ${ruta}`);
  }

  return rutaAbsoluta;
}

async function verificarBucket(raiz, bucket, registro, errores) {
  const directorio = resolve(raiz, 'storage', bucket);

  let infoDirectorio;

  try {
    infoDirectorio = await stat(directorio);
  } catch {
    registrarError(errores, `Storage/${bucket}: directorio inexistente.`);
    return;
  }

  if (!infoDirectorio.isDirectory()) {
    registrarError(errores, `Storage/${bucket}: la ruta no es un directorio.`);
    return;
  }

  if (!registro || typeof registro !== 'object') {
    registrarError(errores, `Storage/${bucket}: falta en el manifest.`);
    return;
  }

  const archivosManifest = Array.isArray(registro.archivos)
    ? registro.archivos
    : [];

  if (!Array.isArray(registro.archivos)) {
    registrarError(
      errores,
      `Storage/${bucket}: la lista de archivos del manifest no es válida.`,
    );
  }

  if (registro.totalArchivos !== archivosManifest.length) {
    registrarError(
      errores,
      `Storage/${bucket}: totalArchivos no coincide con la lista del manifest.`,
    );
  }

  const sumaManifest = archivosManifest.reduce((suma, archivo) => {
    return suma +
      (Number.isSafeInteger(archivo?.bytes) && archivo.bytes >= 0
        ? archivo.bytes
        : 0);
  }, 0);

  if (registro.totalBytes !== sumaManifest) {
    registrarError(
      errores,
      `Storage/${bucket}: totalBytes no coincide con los archivos registrados.`,
    );
  }

  let archivosReales;

  try {
    archivosReales = await listarArchivos(directorio);
  } catch (error) {
    registrarError(
      errores,
      `Storage/${bucket}: no se pudo recorrer el directorio: ${error.message}`,
    );
    return;
  }

  let bytesReales = 0;

  for (const archivo of archivosReales) {
    const info = await stat(archivo);
    bytesReales += info.size;
  }

  if (registro.totalArchivos !== archivosReales.length) {
    registrarError(
      errores,
      `Storage/${bucket}: cantidad de archivos diferente. ` +
        `Manifest: ${registro.totalArchivos}; reales: ${archivosReales.length}.`,
    );
  }

  if (registro.totalBytes !== bytesReales) {
    registrarError(
      errores,
      `Storage/${bucket}: bytes diferentes. ` +
        `Manifest: ${registro.totalBytes}; reales: ${bytesReales}.`,
    );
  }

  const rutasEsperadas = new Set();

  for (const archivo of archivosManifest) {
    let rutaAbsoluta;

    try {
      rutaAbsoluta = resolverRutaStorage(raiz, bucket, archivo.ruta);
    } catch (error) {
      registrarError(
        errores,
        `Storage/${bucket}: ${error.message}`,
      );
      continue;
    }

    const rutaRelativa = relative(raiz, rutaAbsoluta).replaceAll('\\', '/');

    if (rutasEsperadas.has(rutaRelativa)) {
      registrarError(
        errores,
        `Storage/${bucket}: ruta duplicada en el manifest: ${rutaRelativa}`,
      );
      continue;
    }

    rutasEsperadas.add(rutaRelativa);

    await verificarArchivo(
      rutaAbsoluta,
      archivo,
      `Storage/${bucket}/${archivo.ruta}`,
      errores,
    );
  }

  const rutasReales = new Set(
    archivosReales.map((archivo) =>
      relative(raiz, archivo).replaceAll('\\', '/'),
    ),
  );

  for (const ruta of rutasEsperadas) {
    if (!rutasReales.has(ruta)) {
      registrarError(
        errores,
        `Storage/${bucket}: archivo registrado que no existe: ${ruta}`,
      );
    }
  }

  for (const ruta of rutasReales) {
    if (!rutasEsperadas.has(ruta)) {
      registrarError(
        errores,
        `Storage/${bucket}: archivo no registrado en el manifest: ${ruta}`,
      );
    }
  }

  if (errores.length === 0) {
    console.log(
      `[OK] Storage/${bucket}: ${archivosReales.length} archivo(s), ${bytesReales} bytes.`,
    );
  }
}

// Compara los objetos que figuran en la base con los archivos descargados.
// Verificar solamente el manifest no detecta un bucket incompleto si ambos
// (archivos y manifest) se generaron a partir de una descarga vacía.
function inventarioSqlStorage(sql) {
  const resultado = new Map(BUCKETS_ESPERADOS.map((bucket) => [bucket, new Set()]));
  const lineas = sql.split(/\r?\n/);
  let columnas = null;
  let encontrado = false;
  for (const linea of lineas) {
    if (columnas === null) {
      const cabecera = linea.match(
        /^COPY\s+(?:"storage"|storage)\.(?:"objects"|objects)\s*\(([^)]+)\)\s+FROM stdin;$/i,
      );
      if (cabecera) {
        columnas = cabecera[1].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        if (!columnas.includes('bucket_id') || !columnas.includes('name')) {
          throw new Error('La tabla storage.objects no contiene bucket_id y name.');
        }
        encontrado = true;
      }
      continue;
    }

    if (linea === '\\.') {
      columnas = null;
      continue;
    }
    const valores = linea.split('\t');
    if (valores.length !== columnas.length) {
      throw new Error('Fila COPY de storage.objects con columnas inesperadas.');
    }
    // pg_dump representa los caracteres especiales con escapes COPY.
    const decodificar = (valor) => valor.replace(/\\([\\tnr])/g, (_m, c) =>
      ({ '\\': '\\', t: '\t', n: '\n', r: '\r' })[c]
    );
    const bucket = decodificar(valores[columnas.indexOf('bucket_id')]);
    const nombre = decodificar(valores[columnas.indexOf('name')]);
    if (!resultado.has(bucket)) continue;
    if (!nombre || nombre === '\\N') {
      throw new Error('Objeto de Storage con nombre nulo o vacío.');
    }
    resultado.get(bucket).add(`storage/${bucket}/${nombre}`);
  }
  if (columnas !== null) {
    throw new Error('La sección COPY storage.objects está incompleta.');
  }
  if (!encontrado) {
    throw new Error('No se encontró COPY storage.objects en storage-data.sql.');
  }
  return resultado;
}

async function verificarInventarioStorage(raiz, manifest, errores) {
  try {
    const registro = manifest.baseDatos?.storageData;
    const archivo = resolverRutaSegura(raiz, registro?.ruta);
    const sql = await readFile(archivo, 'utf8');
    const inventario = inventarioSqlStorage(sql);
    for (const bucket of BUCKETS_ESPERADOS) {
      const esperados = inventario.get(bucket);
      const reales = new Set(
        (manifest.storage ?? [])
          .filter((item) => item?.nombre === bucket)
          .flatMap((item) => item.archivos ?? [])
          .map((item) => item.ruta.replaceAll('\\', '/')),
      );
      const ausentes = [...esperados].filter((ruta) => !reales.has(ruta));
      const sobrantes = [...reales].filter((ruta) => !esperados.has(ruta));
      if (ausentes.length || sobrantes.length) {
        registrarError(
          errores,
          `Storage/${bucket}: inventario SQL y objetos descargados difieren ` +
          `(${ausentes.length} faltantes, ${sobrantes.length} no registrados en SQL).`,
        );
      } else {
        console.log(`[OK] Storage/${bucket}: ${esperados.size} objeto(s) coinciden con storage.objects.`);
      }
    }
  } catch (error) {
    registrarError(errores, `Inventario de Storage: ${error.message}`);
  }
}

async function main(directorio) {
  const infoRaiz = await stat(directorio);

  if (!infoRaiz.isDirectory()) {
    throw new Error('La ruta indicada no es un directorio.');
  }

  const rutaManifest = resolve(directorio, 'manifest.json');
  let manifest;

  try {
    manifest = JSON.parse(await readFile(rutaManifest, 'utf8'));
  } catch (error) {
    throw new Error(`No se pudo leer manifest.json: ${error.message}`);
  }

  const errores = [];

  console.log('==========================================');
  console.log(' Verificador de respaldo Supabase - FGE');
  console.log('==========================================');
  console.log(`Directorio: ${directorio}`);
  console.log('');

  if (manifest.formato !== FORMATO_ESPERADO) {
    registrarError(errores, 'Formato de manifest desconocido.');
  }

  if (manifest.version !== VERSION_ESPERADA) {
    registrarError(errores, 'Versión de manifest no compatible.');
  }

  if (!Array.isArray(manifest.bucketsEsperados)) {
    registrarError(errores, 'bucketsEsperados no es una lista válida.');
  } else {
    for (const bucket of BUCKETS_ESPERADOS) {
      if (!manifest.bucketsEsperados.includes(bucket)) {
        registrarError(
          errores,
          `El manifest no declara el bucket esperado: ${bucket}.`,
        );
      }
    }
  }

  console.log('[1/2] Verificando archivos SQL...');

  const archivosDb = [
    'roles',
    'schema',
    'authSchema',
    'storageSchema',
    'authData',
    'storageData',
    'authMigrations',
    'storageMigrations',
    'data',
  ];


  for (const nombre of archivosDb) {
    const registro = manifest.baseDatos?.[nombre];

    if (!registro || typeof registro.ruta !== 'string') {
      registrarError(
        errores,
        `Base de datos: falta la ruta del archivo ${nombre}.`,
      );
      continue;
    }

    let rutaAbsoluta;

    try {
      rutaAbsoluta = resolverRutaSegura(directorio, registro.ruta);
    } catch (error) {
      registrarError(errores, `Base de datos/${nombre}: ${error.message}`);
      continue;
    }

    await verificarArchivo(
      rutaAbsoluta,
      registro,
      `Base de datos/${nombre}`,
      errores,
    );
  }

  console.log('');
  console.log('[2/2] Verificando Supabase Storage...');

  const registrosStorage = Array.isArray(manifest.storage)
    ? manifest.storage
    : [];

  if (!Array.isArray(manifest.storage)) {
    registrarError(errores, 'storage no es una lista válida.');
  }

  for (const bucket of BUCKETS_ESPERADOS) {
    const coincidencias = registrosStorage.filter(
      (registro) => registro?.nombre === bucket,
    );

    if (coincidencias.length > 1) {
      registrarError(
        errores,
        `El manifest contiene entradas duplicadas para ${bucket}.`,
      );
    }

    await verificarBucket(
      directorio,
      bucket,
      coincidencias[0],
      errores,
    );
  }

  for (const registro of registrosStorage) {
    if (!BUCKETS_ESPERADOS.includes(registro?.nombre)) {
      registrarError(
        errores,
        `El manifest contiene un bucket inesperado: ${registro?.nombre}.`,
      );
    }
  }

  await verificarInventarioStorage(directorio, manifest, errores);

  console.log('');
  console.log('==========================================');

  if (errores.length > 0) {
    console.error(`VERIFICACIÓN FALLIDA: ${errores.length} problema(s).`);
    process.exitCode = 1;
  } else {
    console.log('VERIFICACIÓN CORRECTA: todos los controles pasaron.');
    console.log('Los archivos coinciden con el manifest.');
  }

  console.log('==========================================');
}

const argumento = process.argv[2];

if (!argumento) {
  console.error(
    'Uso: node scripts/verificar-respaldo.mjs <directorio-del-respaldo>',
  );
  process.exitCode = 2;
} else {
  try {
    await main(resolve(argumento));
  } catch (error) {
    console.error(`[ERROR FATAL] ${error.message}`);
    process.exitCode = 1;
  }
}
