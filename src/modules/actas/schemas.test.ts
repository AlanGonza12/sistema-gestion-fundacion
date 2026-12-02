import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  insertarActaSchema,
} from './schemas';

describe(
  'insertarActaSchema (HU16, RF41, RF81)',
  () => {
    const planId =
      'd9b2d63d-a233-4123-8478-31b6e826b527';

    const perfilId =
      '10000000-0000-4000-8000-000000000001';

    function fechaLocal(
      fecha: Date
    ): string {
      const anio =
        fecha.getFullYear();

      const mes = String(
        fecha.getMonth() + 1
      ).padStart(2, '0');

      const dia = String(
        fecha.getDate()
      ).padStart(2, '0');

      return `${anio}-${mes}-${dia}`;
    }

    const hoy =
      fechaLocal(new Date());

    it(
      'acepta un Acta con asistente interno',
      () => {
        const resultado =
          insertarActaSchema.safeParse({
            plan_id: planId,

            fecha: hoy,

            objetivo:
              'Reunión de seguimiento',

            asistentes_internos: [
              perfilId,
            ],

            asistentes_externos:
              [],
          });

        expect(
          resultado.success
        ).toBe(true);
      }
    );

    it(
      'acepta un Acta con asistente externo',
      () => {
        const resultado =
          insertarActaSchema.safeParse({
            plan_id: planId,

            fecha: hoy,

            objetivo:
              'Reunión de seguimiento',

            asistentes_internos:
              [],

            asistentes_externos: [
              'María González',
            ],
          });

        expect(
          resultado.success
        ).toBe(true);
      }
    );

    it(
      'rechaza un Acta sin asistentes',
      () => {
        const resultado =
          insertarActaSchema.safeParse({
            plan_id: planId,

            fecha: hoy,

            objetivo:
              'Reunión de seguimiento',

            asistentes_internos:
              [],

            asistentes_externos:
              [],
          });

        expect(
          resultado.success
        ).toBe(false);

        if (!resultado.success) {
          expect(
            resultado.error.issues.some(
              (issue) =>
                issue.message ===
                'Debe completar todos los campos obligatorios para registrar el Acta'
            )
          ).toBe(true);
        }
      }
    );

    it(
      'rechaza una fecha futura con el mensaje requerido',
      () => {
        const manana =
          new Date();

        manana.setDate(
          manana.getDate() + 1
        );

        const resultado =
          insertarActaSchema.safeParse({
            plan_id: planId,

            fecha:
              fechaLocal(manana),

            objetivo:
              'Reunión de seguimiento',

            asistentes_internos: [
              perfilId,
            ],

            asistentes_externos:
              [],
          });

        expect(
          resultado.success
        ).toBe(false);

        if (!resultado.success) {
          expect(
            resultado.error.issues
          ).toContainEqual(
            expect.objectContaining({
              path: ['fecha'],

              message:
                'La fecha del acta no puede ser futura',
            })
          );
        }
      }
    );

    it(
      'rechaza un objetivo incompleto',
      () => {
        const resultado =
          insertarActaSchema.safeParse({
            plan_id: planId,

            fecha: hoy,

            objetivo: 'Reu',

            asistentes_internos: [
              perfilId,
            ],

            asistentes_externos:
              [],
          });

        expect(
          resultado.success
        ).toBe(false);
      }
    );

    it(
      'permite crear un Acta con compromisos anidados',
      () => {
        const resultado =
          insertarActaSchema.safeParse({
            plan_id: planId,

            fecha: hoy,

            objetivo:
              'Reunión de seguimiento',

            asistentes_internos:
              [],

            asistentes_externos: [
              'Juan Pérez',
            ],

            compromisos: [
              {
                descripcion:
                  'Enviar documentación pendiente',

                responsable:
                  'Juan Pérez',

                contacto:
                  'juan@test.com',

                fecha_limite:
                  '2026-12-31',
              },
            ],
          });

        expect(
          resultado.success
        ).toBe(true);
      }
    );
  }
);