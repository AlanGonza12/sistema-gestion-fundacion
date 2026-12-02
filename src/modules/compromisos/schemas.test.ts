import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  ESTADOS_COMPROMISO,
} from '@/lib/constants';

import {
  actualizarCompromisoSchema,
  insertarCompromisoSchema,
} from './schemas';

const ACTA_ID =
  '10000000-0000-4000-8000-000000000001';

const ACCION_ID =
  '10000000-0000-4000-8000-000000000002';

const COMPROMISO_ID =
  '10000000-0000-4000-8000-000000000003';

const compromisoValido = {
  acta_id: ACTA_ID,

  accion_id: null,

  descripcion:
    'Enviar documentación pendiente',

  responsable:
    'Juan Pérez',

  contacto:
    'juan@ejemplo.cl',

  fecha_limite:
    '2026-10-20',

  estado:
    ESTADOS_COMPROMISO.PENDIENTE,

  version: 1,
};

describe(
  'insertarCompromisoSchema (HU17, RF43-RF45)',
  () => {
    it(
      'acepta un Compromiso válido asociado a un Acta',
      () => {
        expect(
          insertarCompromisoSchema.safeParse(
            compromisoValido
          ).success
        ).toBe(true);
      }
    );

    it(
      'acepta un Compromiso asociado solamente a una Acción',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            acta_id: null,

            accion_id:
              ACCION_ID,
          }).success
        ).toBe(true);
      }
    );

    it(
      'acepta un Compromiso asociado a Acta y Acción',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            accion_id:
              ACCION_ID,
          }).success
        ).toBe(true);
      }
    );

    it(
      'rechaza un Compromiso sin Acta ni Acción de origen',
      () => {
        const resultado =
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            acta_id: null,

            accion_id: null,
          });

        expect(
          resultado.success
        ).toBe(false);

        if (!resultado.success) {
          expect(
            resultado.error.issues
          ).toContainEqual(
            expect.objectContaining({
              message:
                'El Compromiso debe estar asociado a un Acta o una Acción',
            })
          );
        }
      }
    );

    it(
      'exige una descripción',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            descripcion: '',
          }).success
        ).toBe(false);
      }
    );

    it(
      'exige responsable',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            responsable: '',
          }).success
        ).toBe(false);
      }
    );

    it(
      'exige información de contacto',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            contacto: '',
          }).success
        ).toBe(false);
      }
    );

    it(
      'exige fecha límite válida',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            fecha_limite: '',
          }).success
        ).toBe(false);

        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            fecha_limite:
              '20/10/2026',
          }).success
        ).toBe(false);
      }
    );

    it.each([
      ESTADOS_COMPROMISO.PENDIENTE,
      ESTADOS_COMPROMISO.CUMPLIDO,
    ])(
      'acepta el estado %s',
      (estado) => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            estado,
          }).success
        ).toBe(true);
      }
    );

    it(
      'rechaza cualquier estado distinto de Pendiente o Cumplido',
      () => {
        expect(
          insertarCompromisoSchema.safeParse({
            ...compromisoValido,

            estado: 'vencido',
          }).success
        ).toBe(false);
      }
    );

    it(
      'asigna Pendiente por defecto',
      () => {
        const {
          estado: _estado,
          ...sinEstado
        } = compromisoValido;

        const resultado =
          insertarCompromisoSchema.safeParse(
            sinEstado
          );

        expect(
          resultado.success
        ).toBe(true);

        if (resultado.success) {
          expect(
            resultado.data.estado
          ).toBe(
            ESTADOS_COMPROMISO.PENDIENTE
          );
        }
      }
    );
  }
);

describe(
  'actualizarCompromisoSchema (RNF22)',
  () => {
    it(
      'acepta edición con id y versión válidos',
      () => {
        expect(
          actualizarCompromisoSchema.safeParse({
            ...compromisoValido,

            id:
              COMPROMISO_ID,

            estado:
              ESTADOS_COMPROMISO.CUMPLIDO,
          }).success
        ).toBe(true);
      }
    );

    it(
      'rechaza una versión inválida',
      () => {
        expect(
          actualizarCompromisoSchema.safeParse({
            ...compromisoValido,

            id:
              COMPROMISO_ID,

            version: 0,
          }).success
        ).toBe(false);
      }
    );
  }
);