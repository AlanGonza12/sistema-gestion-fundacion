import { describe, expect, it } from 'vitest';
import {
  ESTADOS_ACCION,
  URGENCIA,
  type EstadoAccion,
} from '@/lib/constants';
import {
  resolverUrgenciaVista,
  type DatosUrgenciaVista,
} from './urgencia-vistas';

const ZONAS = {
  CL: 'America/Santiago',
  AR: 'America/Argentina/Buenos_Aires',
  UY: 'America/Montevideo',
} as const;

const INSTANTE_BASE = new Date('2026-09-15T15:00:00Z');

function resolver(
  fechaTermino: string | null,
  estado: EstadoAccion = ESTADOS_ACCION.EN_DESARROLLO,
) {
  return resolverUrgenciaVista(
    {
      estado,
      fechaTermino,
      zonaHoraria: ZONAS.CL,
    },
    INSTANTE_BASE,
  );
}

describe('resolverUrgenciaVista', () => {
  it.each([
    ['2026-10-01', 16, URGENCIA.VERDE],
    ['2026-09-30', 15, URGENCIA.AMARILLO],
    ['2026-09-21', 6, URGENCIA.AMARILLO],
    ['2026-09-20', 5, URGENCIA.ROJO],
    ['2026-09-15', 0, URGENCIA.ROJO],
  ])(
    'calcula %s como %i dias y urgencia %s',
    (fechaTermino, dias, urgencia) => {
      const resultado = resolver(fechaTermino);

      expect(resultado.diasRestantes).toBe(dias);
      expect(resultado.urgencia).toBe(urgencia);
      expect(resultado.vencida).toBe(false);
    },
  );

  it('mantiene el estado separado de la urgencia calculada', () => {
    const verde = resolver('2026-10-20');
    const amarillo = resolver('2026-09-25');
    const rojo = resolver('2026-09-10');

    expect([verde, amarillo, rojo].map((item) => item.estado)).toEqual([
      ESTADOS_ACCION.EN_DESARROLLO,
      ESTADOS_ACCION.EN_DESARROLLO,
      ESTADOS_ACCION.EN_DESARROLLO,
    ]);
    expect([verde, amarillo, rojo].map((item) => item.urgencia)).toEqual([
      URGENCIA.VERDE,
      URGENCIA.AMARILLO,
      URGENCIA.ROJO,
    ]);
  });

  it('mantiene roja y vencida una Accion no terminal con fecha pasada', () => {
    expect(resolver('2026-09-14')).toEqual({
      estado: ESTADOS_ACCION.EN_DESARROLLO,
      urgencia: URGENCIA.ROJO,
      vencida: true,
      diasRestantes: -1,
    });
  });

  it.each([
    ESTADOS_ACCION.CUMPLIDA,
    ESTADOS_ACCION.CANCELADA,
  ])('deja %s en verde, sin vencimiento ni plazo visible', (estado) => {
    expect(resolver('2026-09-01', estado)).toEqual({
      estado,
      urgencia: URGENCIA.VERDE,
      vencida: false,
      diasRestantes: null,
    });
  });

  it.each([null, 'fecha-invalida'])(
    'tolera una fecha ausente o invalida: %s',
    (fechaTermino) => {
      expect(resolver(fechaTermino)).toEqual({
        estado: ESTADOS_ACCION.EN_DESARROLLO,
        urgencia: URGENCIA.VERDE,
        vencida: false,
        diasRestantes: null,
      });
    },
  );

  it('usa el dia local de Chile, Argentina y Uruguay para el mismo instante', () => {
    // En este instante Chile sigue en el 15; Argentina y Uruguay ya estan en
    // el 16. El resultado no depende de la zona configurada en el navegador.
    const instante = new Date('2026-06-16T03:30:00Z');
    const datos = {
      estado: ESTADOS_ACCION.EN_DESARROLLO,
      fechaTermino: '2026-06-15',
    } as const;

    expect(
      resolverUrgenciaVista({ ...datos, zonaHoraria: ZONAS.CL }, instante),
    ).toMatchObject({ vencida: false, diasRestantes: 0 });
    expect(
      resolverUrgenciaVista({ ...datos, zonaHoraria: ZONAS.AR }, instante),
    ).toMatchObject({ vencida: true, diasRestantes: -1 });
    expect(
      resolverUrgenciaVista({ ...datos, zonaHoraria: ZONAS.UY }, instante),
    ).toMatchObject({ vencida: true, diasRestantes: -1 });
  });

  it('resuelve correctamente un cambio de mes para los tres paises', () => {
    const instante = new Date('2026-10-01T15:00:00Z');

    for (const zonaHoraria of Object.values(ZONAS)) {
      expect(
        resolverUrgenciaVista(
          {
            estado: ESTADOS_ACCION.NO_INICIADA,
            fechaTermino: '2026-10-02',
            zonaHoraria,
          },
          instante,
        ),
      ).toMatchObject({
        estado: ESTADOS_ACCION.NO_INICIADA,
        urgencia: URGENCIA.ROJO,
        vencida: false,
        diasRestantes: 1,
      });
    }
  });

  it('no modifica los datos de la Accion recibida', () => {
    const datos: DatosUrgenciaVista = Object.freeze({
      estado: ESTADOS_ACCION.EN_DESARROLLO,
      fechaTermino: '2026-09-20',
      zonaHoraria: ZONAS.CL,
    });

    resolverUrgenciaVista(datos, INSTANTE_BASE);

    expect(datos).toEqual({
      estado: ESTADOS_ACCION.EN_DESARROLLO,
      fechaTermino: '2026-09-20',
      zonaHoraria: ZONAS.CL,
    });
  });

  it('usa UTC como respaldo cuando no se recibe la zona del pais', () => {
    const resultado = resolverUrgenciaVista(
      {
        estado: ESTADOS_ACCION.EN_DESARROLLO,
        fechaTermino: '2026-10-07',
      },
      new Date('2026-10-07T02:30:00Z'),
    );

    expect(resultado).toMatchObject({
      urgencia: URGENCIA.ROJO,
      vencida: false,
      diasRestantes: 0,
    });
  });
});
