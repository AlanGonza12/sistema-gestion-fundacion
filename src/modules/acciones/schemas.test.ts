import { describe, expect, it } from 'vitest';

import { ESTADOS_ACCION } from '@/lib/constants';

import {
  actualizarAccionSchema,
  crearAccionSchema,
} from './schemas';

const PLAN_ID =
  '10000000-0000-4000-8000-000000000001';

const RESPONSABLE_ID =
  '10000000-0000-4000-8000-000000000002';

const ACCION_ID =
  '10000000-0000-4000-8000-000000000003';

const accionValida = {
  planId: PLAN_ID,

  nombre: 'Realizar jornada de capacitación',

  responsableId: RESPONSABLE_ID,

  fechaInicio: '2026-10-01',

  fechaTermino: '2026-10-15',

  estado: ESTADOS_ACCION.NO_INICIADA,
};

describe(
  'crearAccionSchema (HU15, RF37-RF40, RF79, RF80)',
  () => {
    it('acepta una Acción completa y válida', () => {
      expect(
        crearAccionSchema.safeParse(accionValida).success
      ).toBe(true);
    });

    it('permite crear una Acción sin línea o con una línea válida', () => {
      expect(crearAccionSchema.safeParse({ ...accionValida, lineaAccionId: '' }).success).toBe(true);
      expect(crearAccionSchema.safeParse({
        ...accionValida,
        lineaAccionId: '10000000-0000-4000-8000-000000000004',
      }).success).toBe(true);
    });

    it('exige nombre, responsable, fechas y estado inicial', () => {
      expect(
        crearAccionSchema.safeParse({
          ...accionValida,
          nombre: '',
        }).success
      ).toBe(false);

      expect(
        crearAccionSchema.safeParse({
          ...accionValida,
          responsableId: '',
        }).success
      ).toBe(false);

      expect(
        crearAccionSchema.safeParse({
          ...accionValida,
          fechaInicio: '',
        }).success
      ).toBe(false);

      expect(
        crearAccionSchema.safeParse({
          ...accionValida,
          fechaTermino: '',
        }).success
      ).toBe(false);

      const {
        estado: _estado,
        ...sinEstado
      } = accionValida;

      expect(
        crearAccionSchema.safeParse(sinEstado).success
      ).toBe(false);
    });

    it(
      'rechaza una fecha de término anterior a la fecha de inicio',
      () => {
        const resultado =
          crearAccionSchema.safeParse({
            ...accionValida,

            fechaTermino: '2026-09-30',
          });

        expect(resultado.success).toBe(false);

        if (!resultado.success) {
          expect(
            resultado.error.issues.some(
              (issue) =>
                issue.path[0] === 'fechaTermino'
            )
          ).toBe(true);
        }
      }
    );

    it.each([
      ESTADOS_ACCION.NO_INICIADA,
      ESTADOS_ACCION.EN_DESARROLLO,
      ESTADOS_ACCION.CANCELADA,
      ESTADOS_ACCION.CUMPLIDA,
    ])(
      'admite el estado asignable %s',
      (estado) => {
        const datos = {
          ...accionValida,

          estado,

          ...(estado ===
          ESTADOS_ACCION.CANCELADA
            ? {
                motivoCancelacion:
                  'La actividad dejó de ser necesaria.',
              }
            : {}),
        };

        expect(
          crearAccionSchema.safeParse(datos)
            .success
        ).toBe(true);
      }
    );

    it(
      'rechaza "vencida" como estado asignable',
      () => {
        expect(
          crearAccionSchema.safeParse({
            ...accionValida,

            estado: 'vencida',
          }).success
        ).toBe(false);
      }
    );

    it(
      'rechaza cualquier otro estado no definido',
      () => {
        expect(
          crearAccionSchema.safeParse({
            ...accionValida,

            estado: 'atrasada',
          }).success
        ).toBe(false);
      }
    );

    it(
      'rechaza cancelar sin motivo con el mensaje exigido',
      () => {
        const resultado =
          crearAccionSchema.safeParse({
            ...accionValida,

            estado:
              ESTADOS_ACCION.CANCELADA,

            motivoCancelacion: '   ',
          });

        expect(resultado.success).toBe(false);

        if (!resultado.success) {
          expect(
            resultado.error.issues
          ).toContainEqual(
            expect.objectContaining({
              path: ['motivoCancelacion'],

              message:
                'Debe ingresar un motivo para cancelar la acción',
            })
          );
        }
      }
    );

    it(
      'acepta cancelar cuando se registra un motivo',
      () => {
        expect(
          crearAccionSchema.safeParse({
            ...accionValida,

            estado:
              ESTADOS_ACCION.CANCELADA,

            motivoCancelacion:
              'La organización solicitó suspender la actividad.',
          }).success
        ).toBe(true);
      }
    );

    it(
      'permite crear una Acción sin Evidencias',
      () => {
        /**
         * RF40:
         * No existe ningún campo de Evidencias
         * obligatorio durante la creación.
         */
        expect(
          crearAccionSchema.safeParse(
            accionValida
          ).success
        ).toBe(true);
      }
    );
  }
);

describe(
  'actualizarAccionSchema (RNF22)',
  () => {
    it(
      'acepta una edición con id y versión válidos',
      () => {
        expect(
          actualizarAccionSchema.safeParse({
            id: ACCION_ID,

            version: 1,

            nombre:
              accionValida.nombre,

            responsableId:
              accionValida.responsableId,

            fechaInicio:
              accionValida.fechaInicio,

            fechaTermino:
              accionValida.fechaTermino,

            estado:
              ESTADOS_ACCION.EN_DESARROLLO,
          }).success
        ).toBe(true);
      }
    );

    it('rechaza una versión inválida', () => {
      expect(
        actualizarAccionSchema.safeParse({
          id: ACCION_ID,

          version: 0,

          nombre:
            accionValida.nombre,

          responsableId:
            accionValida.responsableId,

          fechaInicio:
            accionValida.fechaInicio,

          fechaTermino:
            accionValida.fechaTermino,

          estado:
            ESTADOS_ACCION.EN_DESARROLLO,
        }).success
      ).toBe(false);
    });
  }
);
