import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

const raiz = process.cwd();
const doc = readFileSync(resolve(raiz, 'docs/tecnica/esquema-base-datos.md'), 'utf8');
const tipos = readFileSync(resolve(raiz, 'src/types/database.types.ts'), 'utf8');
const dirMigraciones = resolve(raiz, 'supabase/migrations');
const archivos = readdirSync(dirMigraciones).filter((nombre) => nombre.endsWith('.sql')).sort();
const sql = archivos.map((nombre) => readFileSync(resolve(dirMigraciones, nombre), 'utf8')).join('\n');
const ast = ts.createSourceFile('database.types.ts', tipos, ts.ScriptTarget.Latest, true);
const database = ast.statements.find((n): n is ts.TypeAliasDeclaration =>
  ts.isTypeAliasDeclaration(n) && n.name.text === 'Database');
if (!database) throw new Error('Falta Database en el contrato TypeScript');

function miembro(nodo: ts.TypeNode, nombre: string): ts.TypeNode {
  if (!ts.isTypeLiteralNode(nodo)) throw new Error('Se esperaba un tipo de objeto: ' + nombre);
  const prop = nodo.members.find((m) => m.name &&
    (ts.isStringLiteral(m.name) ? m.name.text : m.name.getText(ast)) === nombre);
  if (!prop || !ts.isPropertySignature(prop) || !prop.type) throw new Error('Falta miembro ' + nombre);
  return prop.type;
}

function propiedades(nodo: ts.TypeNode): ts.PropertySignature[] {
  if (!ts.isTypeLiteralNode(nodo)) throw new Error('Se esperaba un tipo de objeto');
  return nodo.members.map((m) => {
    if (!ts.isPropertySignature(m) || !m.type || !m.name) throw new Error('Propiedad inesperada');
    return m;
  });
}

function nombrePropiedad(prop: ts.PropertySignature): string {
  return ts.isStringLiteral(prop.name) ? prop.name.text : prop.name.getText(ast);
}

function tipoDocumental(nodo: ts.TypeNode): string {
  return nodo.getText(ast).replace(/\s+/g, ' ').trim()
    .replace(/Database\["public"\]\['Enums'\]\["([^"]+)"\]/g, '$1');
}

const publico = miembro(database.type, 'public');
const tablas = propiedades(miembro(publico, 'Tables'));
const enums = propiedades(miembro(publico, 'Enums'));
const inventarioDoc = new Map([...doc.matchAll(/^### `([a-z_]+)`\r?\n([\s\S]*?)(?=^#{1,3} |(?![\s\S]))/gm)]
  .map((m) => [m[1], m[2]]));
const enumsDoc = new Map([...doc.matchAll(/^\d+\. `([a-z_]+)`: (.+)$/gm)]
  .map((m) => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map((v) => v[1])]));

describe('S5-T06 · Inventario documental contrastado con fuentes', () => {
  it('documenta exactamente las tablas vigentes, sin nombres retirados o inventados', () => {
    expect(tablas.length).toBeGreaterThan(0);
    expect([...inventarioDoc.keys()].sort()).toEqual(tablas.map(nombrePropiedad).sort());
    expect(inventarioDoc.has('organizacion_programa')).toBe(false);
    expect(inventarioDoc.has('organizacion_linea_accion')).toBe(false);
  });

  it.each(tablas.map((tabla) => ({ tabla, nombre: nombrePropiedad(tabla) })))
   ('contrasta nombres y tipos de todas las columnas de $nombre', ({ tabla, nombre }) => {
      const filas = [...(inventarioDoc.get(nombre) ?? '').matchAll(/^\| `([^`]+)` \| `([^`]+)` \|$/gm)]
        .map((m) => [m[1], m[2].replaceAll('\\|', '|')]);
      const columnas = propiedades(miembro(tabla.type!, 'Row'));
      expect(filas).toEqual(columnas.map((columna) => [nombrePropiedad(columna), tipoDocumental(columna.type!)]));
    });

  it('documenta exactamente los valores de cada enum y coincide con las declaraciones SQL', () => {
    const sqlEnums = new Map([...sql.matchAll(/create\s+type\s+public\.([a-z_]+)\s+as\s+enum\s*\(([\s\S]*?)\)\s*;/gi)]
      .map((m) => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map((v) => v[1])]));
    expect(enums.length).toBeGreaterThan(0);
    expect([...enumsDoc.keys()].sort()).toEqual(enums.map(nombrePropiedad).sort());
    expect([...sqlEnums.keys()].sort()).toEqual(enums.map(nombrePropiedad).sort());
    for (const enumerado of enums) {
      const nombre = nombrePropiedad(enumerado);
      const valores = ts.isUnionTypeNode(enumerado.type!) ? enumerado.type!.types : [enumerado.type!];
      const literales = valores.map((n) => {
        if (!ts.isLiteralTypeNode(n) || !ts.isStringLiteral(n.literal)) throw new Error('Enum no literal');
        return n.literal.text;
      });
      expect(enumsDoc.get(nombre), nombre).toEqual(literales);
      expect(sqlEnums.get(nombre), nombre).toEqual(literales);
    }
  });

  it('verifica inventario contiguo desde 0001 y catálogo exacto de archivos, sin conteo fijo', () => {
    expect(archivos.length).toBeGreaterThan(0);
    for (const archivo of archivos) expect(archivo).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/);
    const numeros = archivos.map((nombre) => Number(nombre.slice(0, 4)));
    expect(numeros).toEqual(Array.from({ length: archivos.length }, (_, i) => i + 1));
    const catalogo = [...doc.matchAll(/^\| (\d{4}) \| `([^`]+\.sql)` \|/gm)];
    expect(catalogo.map((m) => m[2])).toEqual(archivos);
    expect(catalogo.map((m) => Number(m[1]))).toEqual(numeros);
  });

  it('vincula catálogo público y validaciones incrementales al SQL presente', () => {
    for (const nombre of ['catalogo_institucional_publico', 'registrar_exportacion_reporte', 'cantidad_cotizacion_finita']) {
      expect(sql).toContain(nombre);
      expect(doc).toContain(nombre);
    }
  });

  it('mantiene RF103 y cita el plan pgTAP real sin afirmar una nueva ejecución', () => {
    const pgtap = readFileSync(resolve(raiz, 'supabase/tests/28_integridad_rf103.sql'), 'utf8');
    const plan = pgtap.match(/select plan\((\d+)\);/);
    expect(plan).not.toBeNull();
    expect(doc).toContain(plan![1] + ' aserciones pgTAP');
    for (const texto of ['Organización ← Plan → Programa', 'acciones.linea_accion_id', 'ON DELETE RESTRICT',
      'acciones_linea_accion_fkey', 'private.rf103_guardas', 'private.bloquear_relacion_rf103',
      '23503', '23514', 'La linea debe pertenecer al Programa del Plan', 'Solo se pueden crear Planes con Programas activos']) {
      expect(doc).toContain(texto);
    }
  });

  it('distingue reconstrucción local, semillas y el alcance documentado de recuperación', () => {
    for (const texto of ['supabase/seed.sql', 'scripts/seed-volumen.sql', 'scripts/seed-auth-users.mjs',
      '22 Organizaciones', '50 Organizaciones', '2.100 Acciones', 'npm run db:reset', 'npm run seed:auth',
      'npm run db:test', 'no acredita despliegue', 'respaldos-recuperacion.md',
      'El esquema de esta candidata está verificado hasta', 'conservan su fecha y alcance']) expect(doc).toContain(texto);
  });

  it('describe límites de consistencia, transacciones y recuperación de servicios', () => {
    for (const texto of ['scripts/restaurar-supabase.mjs', 'scripts/verificar-respaldo.mjs',
      'SUPABASE_RESTORE_IMAGE', 'SHOW server_version_num', 'no constituyen una única transacción global',
      'no se cargan a una API Storage', 'ventana sin escrituras', 'no garantiza los tiempos RNF14']) expect(doc).toContain(texto);
    expect(doc).not.toMatch(/Entregado \/ Validado|copia instantánea atómica|bajo una transacción protegida|garantizan tiempos inferiores/);
  });
});
