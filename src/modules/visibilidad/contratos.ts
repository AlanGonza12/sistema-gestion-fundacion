import { z } from 'zod';
import { ESTADOS_ACCION, type Rol } from '@/lib/constants';
import { CATEGORIAS, exigirCategoria } from './matriz';

const nombre = z.string().min(1).max(200);
const texto = z.string().max(3000);
const cantidad = z.number().int().nonnegative();
const pais = z.object({ id: z.uuid(), codigo: z.string().regex(/^[A-Z]{2}$/), nombre });

/**
 * RF12, RF70, RF91 y RF93: listas de campos permitidos al salir del servidor.
 * z.object elimina las propiedades no declaradas, también en relaciones anidadas.
 * Son DTO de salida; cada dueño adapta su consulta, conserva RLS y el contexto territorial.
 */
export const CONTRATOS = {
  [CATEGORIAS.INSTITUCIONAL]: z.object({
    id: z.uuid().optional(), nombre, descripcion: texto,
    lineas: z.array(z.object({ id: z.uuid(), nombre, resultadoEsperado: texto })).optional(),
  }),
  [CATEGORIAS.CIFRAS_AGREGADAS]: z.object({
    pais, organizaciones: cantidad, beneficiarios: cantidad, accionesEjecutadas: cantidad,
  }),
  // RF93: ni nombre de archivo, autor, texto libre, consentimiento, ruta ni origen salen al público.
  // La firma se solicita al endpoint específico, que revalida RF84 en cada petición.
  [CATEGORIAS.MULTIMEDIA_PUBLICABLE]: z.object({
    id: z.uuid(), tipoArchivo: z.enum(['imagen', 'video']),
  }),
  [CATEGORIAS.ORGANIZACION_IDENTIFICACION]: z.object({
    id: z.uuid(), nombre, tipo: z.string().max(100), pais,
    region: z.string().max(150), comuna: z.string().max(150),
  }),
  [CATEGORIAS.ORGANIZACION_DESCRIPCION]: z.object({
    id: z.uuid(), descripcion: texto, publicoObjetivo: z.string().max(300),
    beneficiariosAtendidos: cantidad,
  }),
  [CATEGORIAS.PLANES]: z.object({
    id: z.uuid(), nombre, objetivoGeneral: texto,
    // El consumidor deriva el estado de consulta: no se crea una columna nueva en planes.
    estado: z.string().min(1).max(50), porcentajeAvance: z.number().min(0).max(100),
  }),
  [CATEGORIAS.ACCIONES]: z.object({
    id: z.uuid(), nombre, fechaInicio: z.iso.date(), fechaTermino: z.iso.date(),
    estado: z.enum(ESTADOS_ACCION),
  }).refine((accion) => accion.fechaTermino >= accion.fechaInicio, 'Rango de fechas inválido'),
} as const;

export type CategoriaConContrato = keyof typeof CONTRATOS;
export type DatoVisible<C extends CategoriaConContrato> = z.output<(typeof CONTRATOS)[C]>;

/** No se ofrece un passthrough para categorías internas: cada módulo mantiene su DTO específico. */
function contratoPara(rol: Rol | null, categoria: CategoriaConContrato) {
  exigirCategoria(rol, categoria);
  if (!Object.hasOwn(CONTRATOS, categoria)) throw new Error('Categoría sin contrato de salida');
  return CONTRATOS[categoria];
}

export function serializarRegistro<C extends CategoriaConContrato>(
  rol: Rol | null, categoria: C, datos: unknown,
): DatoVisible<C> {
  return contratoPara(rol, categoria).parse(datos) as DatoVisible<C>;
}

/** RF70: se valida la página completa; no se emite una respuesta parcial ante una fila inválida. */
export function serializarListado<C extends CategoriaConContrato>(
  rol: Rol | null, categoria: C, datos: unknown,
): DatoVisible<C>[] {
  return z.array(contratoPara(rol, categoria)).max(500).parse(datos) as DatoVisible<C>[];
}
