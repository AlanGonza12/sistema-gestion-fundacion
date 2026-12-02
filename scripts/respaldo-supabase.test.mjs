import { describe, expect, it } from 'vitest';
import {
  sanearTexto,
  sanearArgumentos,
  ejecutar,
  validarConfiguracionCloud,
} from './respaldo-supabase.mjs';
import {
  seleccionarImagenRecuperacion,
  validarImagenRecuperacion,
  versionMayorRespaldo,
  validarCompatibilidadPostgres,
} from './restaurar-supabase.mjs';

describe('S5-T08 / Recuperación sin contenedor de origen (sin Docker ni red)', () => {
  const imagen = 'public.ecr.aws/supabase/postgres:17.11.0.006';

  it('la imagen explícita evita leer config e inspeccionar el origen', async () => {
    const prohibido = () => { throw new Error('No debe consultar el origen'); };
    await expect(seleccionarImagenRecuperacion(
      { SUPABASE_RESTORE_IMAGE: imagen }, prohibido, prohibido,
    )).resolves.toBe(imagen);
  });

  it('admite versión fija y digest de imágenes oficiales Supabase', () => {
    expect(validarImagenRecuperacion(imagen)).toBe(imagen);
    const digest = `supabase/postgres@sha256:${'a'.repeat(64)}`;
    expect(validarImagenRecuperacion(digest)).toBe(digest);
  });

  it.each(['', 'supabase/postgres', 'supabase/postgres:latest', 'postgres:17',
    '--privileged', `${imagen} --network=host`, `${imagen}\n`, `${imagen}\r\n`,
    `${imagen};echo`, ` ${imagen}`, `${imagen}\t`,
    'ajeno/postgres:17.11.0.006', 'supabase/postgres@sha256:abc',
  ])('rechaza una referencia insegura o no fijada (%j)', (valor) => {
    expect(() => validarImagenRecuperacion(valor)).toThrow('Imagen de recuperación inválida');
  });

  it('conserva resolución local anterior mediante un ejecutor simulado', async () => {
    const llamadas = [];
    const resultado = await seleccionarImagenRecuperacion({},
      async () => 'project_id = "proyecto_prueba"',
      (programa, argumentos) => { llamadas.push([programa, argumentos]); return imagen; });
    expect(resultado).toBe(imagen);
    expect(llamadas).toEqual([['docker', [
      'inspect', '--format={{.Config.Image}}', 'supabase_db_proyecto_prueba',
    ]]]);
  });

  it('si falta el origen indica configurar imagen explícita sin propagar stderr', async () => {
    await expect(seleccionarImagenRecuperacion(
      { SUPABASE_SOURCE_DB_CONTAINER: 'origen_ausente' },
      () => { throw new Error('No debe leer config'); },
      () => { throw new Error('detalle privado'); },
    )).rejects.toThrow('Configure SUPABASE_RESTORE_IMAGE');
  });

  it('un nombre de contenedor inválido nunca llega a Docker', async () => {
    await expect(seleccionarImagenRecuperacion(
      { SUPABASE_SOURCE_DB_CONTAINER: '--all' },
      () => '', () => { throw new Error('No debe ejecutar Docker'); },
    )).rejects.toThrow('Nombre de contenedor de origen inválido');
  });

  it('sin imagen ni configuración explica la recuperación en equipo limpio', async () => {
    await expect(seleccionarImagenRecuperacion({},
      () => { throw new Error('detalle privado del sistema'); },
      () => { throw new Error('No debe ejecutar Docker'); },
    )).rejects.toThrow('Configure SUPABASE_RESTORE_IMAGE');
  });

  it('una imagen explícita inválida falla sin recurrir al origen', async () => {
    const prohibido = () => { throw new Error('No debe consultar el origen'); };
    await expect(seleccionarImagenRecuperacion(
      { SUPABASE_RESTORE_IMAGE: '' }, prohibido, prohibido,
    )).rejects.toThrow('Imagen de recuperación inválida');
  });

  it('obtiene versión del servidor de origen, no de la herramienta pg_dump', () => {
    const mayor = versionMayorRespaldo([
      '-- Dumped from database version 17.6 (Debian)\r\n-- Dumped by pg_dump version 18.1\r\n',
      '-- Dumped from database version 17.11\n',
    ]);
    expect(mayor).toBe(17);
    expect(() => validarCompatibilidadPostgres(mayor, '170011\n')).not.toThrow();
  });

  it.each([
    { caso: 'sin cabeceras', volcados: [] },
    { caso: 'solo versión de pg_dump', volcados: ['-- Dumped by pg_dump version 17.6'] },
    { caso: 'orígenes incompatibles', volcados: [
      '-- Dumped from database version 17.6\n', '-- Dumped from database version 16.4\n',
    ] },
  ])('rechaza respaldo $caso', ({ volcados }) => {
    expect(() => versionMayorRespaldo(volcados)).toThrow('versión mayor PostgreSQL');
  });

  it.each(['160011', '180001', '', '170011;SQL', 'NaN'])('bloquea otra versión mayor o respuesta inválida (%j)', (version) => {
    expect(() => validarCompatibilidadPostgres(17, version)).toThrow('no se importó SQL');
  });
});

describe('S5-T08 / Seguridad: Saneamiento de credenciales en respaldo Supabase', () => {
  const CONTRASENA_FICTICIA = 'MARCADOR_PASSWORD_SUPER_SECRETO_XYZ_123';
  const URL_CONEXION_FICTICIA = `postgresql://postgres:${CONTRASENA_FICTICIA}@db.ncairbgkkyjtsuiknors.supabase.co:5432/postgres`;

  it('sanearTexto oculta la contraseña en URLs de PostgreSQL', () => {
    const textoConCredenciales = `Conectando a ${URL_CONEXION_FICTICIA} con éxito`;
    const saneado = sanearTexto(textoConCredenciales);

    expect(saneado).not.toContain(CONTRASENA_FICTICIA);
    expect(saneado).toContain('postgresql://postgres:***@db.ncairbgkkyjtsuiknors.supabase.co:5432/postgres');
  });

  it('sanearTexto oculta parámetros --password y -p', () => {
    const textoConPass = `pg_dump --password ${CONTRASENA_FICTICIA} --table=auth.schema_migrations`;
    const saneado = sanearTexto(textoConPass);

    expect(saneado).not.toContain(CONTRASENA_FICTICIA);
    expect(saneado).toContain('--password ***');
  });

  it('sanearTexto oculta secretos configurados aunque aparezcan en texto plano', () => {
    const anteriores = {
      SUPABASE_DB_URL: process.env.SUPABASE_DB_URL,
      SUPABASE_ACCESS_TOKEN: process.env.SUPABASE_ACCESS_TOKEN,
      SUPABASE_DB_PASSWORD: process.env.SUPABASE_DB_PASSWORD,
    };
    process.env.SUPABASE_DB_URL = URL_CONEXION_FICTICIA;
    process.env.SUPABASE_ACCESS_TOKEN = 'MARCADOR_TOKEN_FICTICIO_ABC';
    process.env.SUPABASE_DB_PASSWORD = CONTRASENA_FICTICIA;

    const saneado = sanearTexto(
      `URL=${URL_CONEXION_FICTICIA} token=MARCADOR_TOKEN_FICTICIO_ABC pass=${CONTRASENA_FICTICIA}`
    );

    expect(saneado).not.toContain(CONTRASENA_FICTICIA);
    expect(saneado).not.toContain('MARCADOR_TOKEN_FICTICIO_ABC');

    for (const [nombre, valor] of Object.entries(anteriores)) {
      if (valor === undefined) delete process.env[nombre];
      else process.env[nombre] = valor;
    }
  });

  it('validarConfiguracionCloud exige proyecto, token y URL PostgreSQL válida', () => {
    expect(() => validarConfiguracionCloud({})).toThrow(
      'SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN, SUPABASE_DB_URL'
    );
    expect(() => validarConfiguracionCloud({
      SUPABASE_PROJECT_REF: 'project-ref',
      SUPABASE_ACCESS_TOKEN: 'token-ficticio',
      SUPABASE_DB_URL: 'https://example.test',
    })).toThrow('debe usar el protocolo PostgreSQL');
    expect(() => validarConfiguracionCloud({
      SUPABASE_PROJECT_REF: 'project-ref',
      SUPABASE_ACCESS_TOKEN: 'token-ficticio',
      SUPABASE_DB_URL: 'postgresql://postgres:password@example.test:5432/postgres',
    })).not.toThrow();
  });

  it('sanearArgumentos oculta contraseñas en URLs y argumentos consecutivos de contraseña', () => {
    const args = [
      'db',
      'dump',
      '--db-url',
      URL_CONEXION_FICTICIA,
      '--password',
      CONTRASENA_FICTICIA,
    ];

    const argsSaneados = sanearArgumentos(args);

    expect(argsSaneados.join(' ')).not.toContain(CONTRASENA_FICTICIA);
    expect(argsSaneados).toContain('postgresql://postgres:***@db.ncairbgkkyjtsuiknors.supabase.co:5432/postgres');
    expect(argsSaneados).toContain('***');
  });

  it('ejecutar() no filtra credenciales en el mensaje de error cuando falla spawnSync', () => {
    const ejecutorMock = () => ({
      status: 1,
      stdout: '',
      stderr: `fatal: could not connect to server at ${URL_CONEXION_FICTICIA}: Connection refused`,
      error: undefined,
      pid: 1234,
      output: [],
      signal: null,
    });

    expect(() => {
      ejecutar(
        'npx',
        [
          'supabase',
          'db',
          'dump',
          '--db-url',
          URL_CONEXION_FICTICIA,
        ],
        { capturar: true },
        ejecutorMock
      );
    }).toThrow();

    try {
      ejecutar(
        'npx',
        [
          'supabase',
          'db',
          'dump',
          '--db-url',
          URL_CONEXION_FICTICIA,
        ],
        { capturar: true },
        ejecutorMock
      );
    } catch (err) {
      const error = err;
      expect(error.message).not.toContain(CONTRASENA_FICTICIA);
      expect(error.message).toContain('***');
      expect(error.message).toContain('Falló el comando: npx supabase db dump --db-url postgresql://postgres:***@');
      expect(error.message).toContain('could not connect to server at postgresql://postgres:***@');
    }
  });

  it('ejecutar() no filtra credenciales cuando spawnSync retorna resultado.error con mensaje sensible', () => {
    const ejecutorMock = () => ({
      status: 1,
      stdout: '',
      stderr: '',
      error: new Error(`Error de spawn con URL ${URL_CONEXION_FICTICIA}`),
      pid: 1234,
      output: [],
      signal: null,
    });

    try {
      ejecutar('npx', ['supabase'], { capturar: true }, ejecutorMock);
    } catch (err) {
      const error = err;
      expect(error.message).not.toContain(CONTRASENA_FICTICIA);
      expect(error.message).toContain('***');
    }
  });
});
