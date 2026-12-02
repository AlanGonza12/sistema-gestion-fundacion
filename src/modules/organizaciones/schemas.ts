import { z } from 'zod';
import {
  ESTADOS_ORGANIZACION,
  LIMITES_TEXTO,
  TIPOS_ORGANIZACION,
  TIPOS_TELEFONO,
  TITULARES_CONTACTO,
} from '@/lib/constants';

/**
 * MODULO DE EJEMPLO - patron a replicar en los demas modulos.
 *
 * Este archivo es la UNICA fuente de validacion para organizaciones: lo usa
 * el formulario en el cliente, la Action en el servidor y los tipos de
 * TypeScript. Nunca validar "a mano" en un componente.
 *
 * Campos segun HU09 y RF22. RF24 fija las categorias iniciales y exige
 * especificar el tipo cuando se elige "Otra".
 */

export const tipoOrganizacion = z.enum([
  TIPOS_ORGANIZACION.COMEDOR_MERENDERO,
  TIPOS_ORGANIZACION.CENTRO_COMUNITARIO,
  TIPOS_ORGANIZACION.EMPRENDIMIENTO_UV,
  TIPOS_ORGANIZACION.OTRA,
], { error: 'Seleccione el tipo de Organización.' });

/**
 * Telefono con tipo y titular (RF22).
 *
 * Los profesores objetaron el campo suelto "telefono de contacto": no se
 * sabia si era fijo o movil, ni de quien. Ambos datos son obligatorios.
 */
const telefono = z.object({
  numero: z.string().trim().min(1, 'El teléfono es obligatorio').max(30),
  tipo: z.enum([TIPOS_TELEFONO.FIJO, TIPOS_TELEFONO.MOVIL], { error: 'Seleccione si es fijo o móvil.' }),
  titular: z.enum([
    TITULARES_CONTACTO.PERSONA_RESPONSABLE,
    TITULARES_CONTACTO.REPRESENTANTE_LEGAL,
    TITULARES_CONTACTO.ORGANIZACION,
  ], { error: 'Seleccione de quién es.' }),
});

/**
 * Correo con titular, o la marca "No posee" (RF22, RF23).
 *
 * La marca se guarda para poder reemplazarla despues por el valor real sobre
 * la misma ficha, sin crear una nueva.
 */
const correo = z.discriminatedUnion('posee', [
  z.object({
    posee: z.literal(true),
    direccion: z.email('Correo inválido'),
    titular: z.enum([
      TITULARES_CONTACTO.PERSONA_RESPONSABLE,
      TITULARES_CONTACTO.REPRESENTANTE_LEGAL,
      TITULARES_CONTACTO.ORGANIZACION,
    ], { error: 'Seleccione de quién es.' }),
  }),
  z.object({ posee: z.literal(false) }),
]);

/** Redes sociales, o la marca "No posee" (RF23). */
const redesSociales = z.discriminatedUnion('posee', [
  z.object({ posee: z.literal(true), enlaces: z.array(z.url('Ingrese un enlace válido (https://…).')).min(1, 'Ingrese al menos un enlace.').max(10) }),
  z.object({ posee: z.literal(false) }),
]);

/**
 * Objeto base sin la regla condicional.
 *
 * Se declara aparte porque el esquema de edicion parte de el: una edicion
 * parcial puede no traer el campo `tipo`, y la regla de "Otra" solo tiene
 * sentido sobre el registro completo.
 */
const organizacionBase = z.object({
    nombre: z.string().trim().min(1, 'El nombre es obligatorio').max(200),

    // Representante legal, dirigente o lider (RF22).
    representante: z.string().trim().min(1, 'El representante es obligatorio').max(150),

    telefono,
    correo,
    redesSociales,

    // Estructura territorial en tres niveles (glosario del documento).
    paisId: z.uuid(),
    region: z.string().min(1, 'La región o departamento es obligatorio').max(150),
    comuna: z.string().min(1, 'La comuna, municipio o ciudad es obligatorio').max(150),
    direccion: z.string().min(1, 'La dirección es obligatoria').max(300),

    tipo: tipoOrganizacion,
    tipoOtro: z.string().trim().max(LIMITES_TEXTO.TIPO_ORGANIZACION_OTRA, `Máximo ${LIMITES_TEXTO.TIPO_ORGANIZACION_OTRA} caracteres.`).optional(),

    publicoObjetivo: z.string().min(1, 'El público objetivo es obligatorio').max(300),
    beneficiariosAtendidos: z
      .number({ error: 'Ingrese un número.' })
      .int('Debe ser un número entero.')
      .nonnegative('No puede ser negativo.'),
    descripcion: z.string().min(1, 'La descripción general es obligatoria').max(2000),

    // Objetivos acordados con la Organizacion (RF75, HU09).
    objetivosAcordados: z.string().max(2000).optional(),

    estado: z
      .enum([ESTADOS_ORGANIZACION.ACTIVA, ESTADOS_ORGANIZACION.HISTORICA])
    .default(ESTADOS_ORGANIZACION.ACTIVA),
});

export const organizacionSchema = organizacionBase.refine(
    (org) => org.tipo !== TIPOS_ORGANIZACION.OTRA || (org.tipoOtro?.trim().length ?? 0) > 0,
    {
      // RF24: al elegir "Otra" el tipo debe especificarse por texto.
      path: ['tipoOtro'],
      message: 'Debe especificar el tipo de Organización.',
    }
  );

export type OrganizacionInput = z.infer<typeof organizacionSchema>;

/**
 * Para editar: todo opcional salvo el identificador.
 *
 * La regla de "Otra" (RF24) se revalida en el modulo al componer el registro
 * completo, no aqui: la edicion parcial puede no incluir el campo `tipo`.
 */
export const organizacionUpdateSchema = organizacionBase
  .partial()
  // `version` es la que leyo quien edita: sin ella no hay forma de saber si
  // otra persona guardo antes (RNF22).
  .extend({ id: z.uuid(), version: z.number().int().positive() });

export type OrganizacionUpdateInput = z.infer<typeof organizacionUpdateSchema>;
