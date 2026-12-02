import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PLANTILLA_INSTITUCIONAL as plantilla, colorInstitucionalRgb } from '@/modules/reportes/plantilla-institucional';
import { logoBase64 } from '@/components/reportes/activos-pdf';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';
import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  PDFDocument,
  PDFDict,
  PDFName,
  PDFRawStream,
  PDFArray,
  type PDFObject,
  decodePDFRawStream,
} from 'pdf-lib';

import type {
  ReporteCompilado,
} from '@/modules/reportes/compilacion';

import {
  ROLES,
} from '@/lib/constants';

import {
  crearReporteExterno,
} from '@/modules/reportes/externo';

import {
  ErrorGeneracionPdf,
  generarPdf,
  generarPdfReporte,
  generarPdfReporteExterno,
  validarReporteCompilado,
} from './pdf';

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                    */
/* -------------------------------------------------------------------------- */

const ID_PAIS =
  '10000000-0000-4000-8000-000000000001';

const ID_ORGANIZACION =
  '20000000-0000-4000-8000-000000000001';

const ID_PROGRAMA =
  '30000000-0000-4000-8000-000000000001';

const ID_PLAN =
  '40000000-0000-4000-8000-000000000001';

const ID_ACCION =
  '50000000-0000-4000-8000-000000000001';

const ID_ACTA =
  '60000000-0000-4000-8000-000000000001';

const ID_COMPROMISO =
  '70000000-0000-4000-8000-000000000001';

const ID_DONACION =
  '80000000-0000-4000-8000-000000000001';

const ID_INDICADOR =
  'numero_beneficiarios';

function crearReporteVacio():
  ReporteCompilado {
  return {
    generadoEn:
      '2026-10-17T20:00:00.000Z',

    filtros: {
      fechaInicio:
        '2026-01-01',

      fechaTermino:
        '2026-12-31',

      paisId:
        null,

      organizacionId:
        null,

      programaId:
        null,

      indicadoresIds:
        [],
    },

    organizaciones: {
      total:
        0,

      totalBeneficiarios:
        0,

      items:
        [],
    },

    planes: {
      total:
        0,

      activos:
        0,

      historicos:
        0,

      avancePromedio:
        0,

      items:
        [],
    },

    acciones: {
      total:
        0,

      cumplidas:
        0,

      enDesarrollo:
        0,

      noIniciadas:
        0,

      canceladas:
        0,

      items:
        [],
    },

    compromisos: {
      total:
        0,

      cumplidos:
        0,

      pendientes:
        0,

      porcentajeCumplimiento:
        0,

      items:
        [],
    },

    donaciones: {
      total:
        0,

      porMoneda:
        [],

      montoTotalValorizado:
        0,

      porEstado: {
        comprometida:
          0,

        recibida:
          0,

        entregada:
          0,

        cerrada:
          0,
      },

      porTipo: {
        dinero:
          0,

        producto:
          0,

        servicio:
          0,

        insumos:
          0,

        otro:
          0,
      },

      items:
        [],
    },

    indicadores: {
      total:
        0,

      items:
        [],
    },
  };
}

function crearReporteRepresentativo():
  ReporteCompilado {
  return {
    generadoEn:
      '2026-10-17T20:00:00.000Z',

    filtros: {
      fechaInicio:
        '2026-01-01',

      fechaTermino:
        '2026-12-31',

      paisId:
        ID_PAIS,

      organizacionId:
        ID_ORGANIZACION,

      programaId:
        ID_PROGRAMA,

      indicadoresIds: [
        ID_INDICADOR,
      ],
    },

    organizaciones: {
      total:
        1,

      totalBeneficiarios:
        120,

      items: [
        {
          id:
            ID_ORGANIZACION,

          nombre:
            'Organizacion Alfa',

          tipo:
            'centro_comunitario',

          region:
            'Metropolitana',

          comuna:
            'Santiago',

          beneficiariosAtendidos:
            120,

          estado:
            'activa',
        },
      ],
    },

    planes: {
      total:
        1,

      activos:
        1,

      historicos:
        0,

      avancePromedio:
        50,

      items: [
        {
          id:
            ID_PLAN,

          nombre:
            'Plan Principal',

          organizacionId:
            ID_ORGANIZACION,

          organizacionNombre:
            'Organizacion Alfa',

          programaId:
            ID_PROGRAMA,

          programaNombre:
            'Programa Comunidad',

          fechaInicio:
            '2026-01-15',

          fechaTermino:
            '2026-11-30',

          avance:
            50,

          totalAcciones:
            2,

          accionesCumplidas:
            1,
        },
      ],
    },

    acciones: {
      total:
        1,

      cumplidas:
        0,

      enDesarrollo:
        1,

      noIniciadas:
        0,

      canceladas:
        0,

      items: [
        {
          id:
            ID_ACCION,

          planId:
            ID_PLAN,

          planNombre:
            'Plan Principal',

          nombre:
            'Accion de terreno',

          estado:
            'en_desarrollo',

          fechaInicio:
            '2026-03-01',

          fechaTermino:
            '2026-10-30',

          lineaAccionNombre:
            'Desarrollo comunitario',

          motivoCancelacion:
            null,
        },
      ],
    },

    compromisos: {
      total:
        1,

      cumplidos:
        0,

      pendientes:
        1,

      porcentajeCumplimiento:
        0,

      items: [
        {
          id:
            ID_COMPROMISO,

          actaId:
            ID_ACTA,

          planId:
            ID_PLAN,

          descripcion:
            'Entregar materiales',

          responsable:
            'Equipo territorial',

          fechaLimite:
            '2026-10-25',

          estado:
            'pendiente',
        },
      ],
    },

    donaciones: {
      total:
        1,

      porMoneda:
        [],

      montoTotalValorizado:
        350000,

      porEstado: {
        comprometida:
          0,

        recibida:
          1,

        entregada:
          0,

        cerrada:
          0,
      },

      porTipo: {
        dinero:
          0,

        producto:
          1,

        servicio:
          0,

        insumos:
          0,

        otro:
          0,
      },

      items: [
        {
          id:
            ID_DONACION,

          donante:
            'Empresa colaboradora',

          tipo:
            'producto',

          estado:
            'recibida',

          fecha:
            '2026-09-20',

          descripcion:
            'Materiales educativos',

          cantidad:
            100,

          unidad:
            'unidades',

          valorEstimado:
            350000,

          moneda:
            'CLP',
        },
      ],
    },

    indicadores: {
      total:
        1,

      items: [
        {
          indicadorId:
            ID_INDICADOR,

          nombre:
            'Numero de participantes',

          unidad:
            'personas',

          metaTotal:
            150,

          resultadoTotal:
            120,

          tienePendientes:
            false,
        },
      ],
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Helpers PDF                                                                 */
/* -------------------------------------------------------------------------- */

function comienzaComoPdf(
  bytes: Uint8Array
): boolean {
  const cabecera =
    Buffer.from(
      bytes.slice(
        0,
        5
      )
    ).toString(
      'latin1'
    );

  return (
    cabecera ===
    '%PDF-'
  );
}

/** Lee el documento real con PDF.js, incluidos ToUnicode y ligaduras Lato. */
async function extraerTextoPdf(documento: PDFDocument): Promise<string> {
  const carga = getDocument({ data: await documento.save(), useSystemFonts: false });
  const pdf = await carga.promise;
  try {
    const paginas: string[] = [];
    for (let numero = 1; numero <= pdf.numPages; numero++) {
      const pagina = await pdf.getPage(numero);
      const contenido = await pagina.getTextContent();
      paginas.push(contenido.items.map((item) => 'str' in item ? item.str : '').join('\n'));
    }
    return paginas.join('\n');
  } finally {
    await carga.destroy();
  }
}

function exigirStreamPdf(objeto: PDFObject | undefined): PDFRawStream {
  if (!(objeto instanceof PDFRawStream)) throw new Error('Se esperaba un stream en el PDF serializado');
  return objeto;
}

function streamsPagina(documento: PDFDocument, pagina = documento.getPage(0)): string {
  const contenidos = pagina.node.Contents();
  const objetos = contenidos instanceof PDFArray ? contenidos.asArray() : [contenidos];
  return objetos.filter(Boolean).map((objeto) => {
    const stream = exigirStreamPdf(documento.context.lookup(objeto!));
    return Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1');
  }).join('\n');
}

/* -------------------------------------------------------------------------- */
/* PDF válido                                                                  */
/* -------------------------------------------------------------------------- */

describe(
  'generarPdfReporte',
  () => {
    it(
      'genera un PDF real, válido y no vacío',
      async () => {
        const bytes =
          await generarPdfReporte(
            crearReporteVacio()
          );

        expect(
          bytes
        ).toBeInstanceOf(
          Uint8Array
        );

        expect(
          bytes.length
        ).toBeGreaterThan(
          100
        );

        expect(
          comienzaComoPdf(
            bytes
          )
        ).toBe(
          true
        );

        const documento =
          await PDFDocument.load(
            bytes
          );

        expect(
          documento.getPageCount()
        ).toBeGreaterThanOrEqual(
          1
        );
      }
    );

    it(
      'define metadatos institucionales del documento',
      async () => {
        const bytes =
          await generarPdfReporte(
            crearReporteVacio()
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        expect(
          documento.getTitle()
        ).toContain(
          'Reporte institucional'
        );

        expect(
          documento.getAuthor()
        ).toBe(
          'Fundación Gestionar Esperanzas'
        );

        expect(
          documento.getSubject()
        ).toBe(
          'Reporte institucional consolidado'
        );

        expect(
          documento.getCreator()
        ).toBe(
          'Sistema de Gestión Interna'
        );
      }
    );

    it(
      'el alias generarPdf utiliza el mismo contrato del generador principal',
      async () => {
        const reporte =
          crearReporteVacio();

        const bytes =
          await generarPdf(
            reporte
          );

        expect(
          comienzaComoPdf(
            bytes
          )
        ).toBe(
          true
        );

        await expect(
          PDFDocument.load(
            bytes
          )
        ).resolves.toBeDefined();
      }
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Contenido                                                                   */
/* -------------------------------------------------------------------------- */

describe(
  'contenido del PDF',
  () => {
    it(
      'incluye datos representativos del contrato compilado',
      async () => {
        const bytes =
          await generarPdfReporte(
            crearReporteRepresentativo()
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        const texto =
          await extraerTextoPdf(
            documento
          );

        expect(
          texto
        ).toContain(
          'Organizacion Alfa'
        );

        expect(
          texto
        ).toContain(
          'Plan Principal'
        );

        expect(
          texto
        ).toContain(
          'Accion de terreno'
        );

        expect(
          texto
        ).toContain(
          'Entregar materiales'
        );

        expect(
          texto
        ).toContain(
          'Materiales educativos'
        );

        expect(
          texto
        ).toContain(
          'Numero de participantes'
        );
      }
    );

    it(
      'genera correctamente un Reporte sin registros sin inventar información',
      async () => {
        const bytes =
          await generarPdfReporte(
            crearReporteVacio()
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        const texto =
          await extraerTextoPdf(
            documento
          );

        expect(
          texto
        ).toContain(
          'No hay registros para los filtros seleccionados.'
        );

        expect(
          texto
        ).not.toContain(
          'Organizacion inventada'
        );
      }
    );

    it(
      'tolera texto latino y reemplaza caracteres Unicode incompatibles sin invalidar el PDF',
      async () => {
        const reporte =
          crearReporteRepresentativo();

        reporte.organizaciones
          .items[0]!.nombre =
          'Organización Ñandú — apoyo';

        reporte.acciones
          .items[0]!.nombre =
          'Acción comunitaria 🌱';

        const bytes =
          await generarPdfReporte(
            reporte
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        expect(
          documento.getPageCount()
        ).toBeGreaterThan(
          0
        );

        expect(
          comienzaComoPdf(
            bytes
          )
        ).toBe(
          true
        );
      }
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Privacidad                                                                  */
/* -------------------------------------------------------------------------- */

describe(
  'campos privados y referencias locales',
  () => {
    it(
      'no renderiza propiedades ajenas al contrato compilado',
      async () => {
        const base =
          crearReporteRepresentativo();

        const reporteConPrivados =
          {
            ...base,

            rutaPrivada:
              'C:\\Users\\Pablo\\documento-secreto.pdf',

            tokenPrivado:
              'TOKEN-SUPER-SECRETO',

            archivoTemporal:
              '/tmp/reporte-privado.pdf',
          } as ReporteCompilado & {
            rutaPrivada:
              string;

            tokenPrivado:
              string;

            archivoTemporal:
              string;
          };

        const bytes =
          await generarPdfReporte(
            reporteConPrivados
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        const texto =
          await extraerTextoPdf(
            documento
          );

        expect(
          texto
        ).toContain(
          'Organizacion Alfa'
        );

        expect(
          texto
        ).not.toContain(
          'TOKEN-SUPER-SECRETO'
        );

        expect(
          texto
        ).not.toContain(
          'documento-secreto.pdf'
        );

        expect(
          texto
        ).not.toContain(
          '/tmp/reporte-privado.pdf'
        );

        expect(
          texto
        ).not.toContain(
          'C:\\Users\\Pablo'
        );
      }
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Paginación                                                                  */
/* -------------------------------------------------------------------------- */

describe(
  'volumen y paginación',
  () => {
    it(
      'genera varias páginas cuando el volumen excede una hoja',
      async () => {
        const reporte =
          crearReporteVacio();

        reporte.organizaciones
          .items =
          Array.from(
            {
              length:
                80,
            },
            (
              _,
              indice
            ) => ({
              id:
                `20000000-0000-4000-8000-${String(
                  indice + 1
                ).padStart(
                  12,
                  '0'
                )}`,

              nombre:
                `Organizacion de prueba ${indice + 1}`,

              tipo:
                'centro_comunitario' as const,

              region:
                'Metropolitana',

              comuna:
                'Santiago',

              beneficiariosAtendidos:
                10,

              estado:
                'activa' as const,
            })
          );

        reporte.organizaciones
          .total =
          reporte.organizaciones
            .items.length;

        reporte.organizaciones
          .totalBeneficiarios =
          800;

        const bytes =
          await generarPdfReporte(
            reporte
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        expect(
          documento.getPageCount()
        ).toBeGreaterThan(
          1
        );
        // No volver a registrar Lato por cada celda/línea: conserva
        // los mismos dos objetos de fuente y una cantidad acotada de aliases.
        const fuentes = new Set<string>();
        for (const pagina of documento.getPages()) {
          const diccionario = pagina.node.Resources()!.lookup(PDFName.of('Font'), PDFDict);
          expect(diccionario.entries().length).toBeLessThan(80);
          for (const [, referencia] of diccionario.entries()) fuentes.add(referencia.toString());
        }
        expect(fuentes.size).toBe(2);
      }
    );

    it(
      'mantiene el PDF válido con textos largos y saltos automáticos de línea',
      async () => {
        const reporte =
          crearReporteRepresentativo();

        reporte.compromisos
          .items[0]!.descripcion =
          'Coordinar y ejecutar la entrega de materiales educativos para todas las familias participantes de la intervención, registrando oportunamente el resultado y verificando el cumplimiento del compromiso asumido.';

        reporte.donaciones
          .items[0]!.descripcion =
          'Conjunto de materiales destinados a actividades comunitarias, talleres de formación, apoyo territorial y fortalecimiento de la intervención desarrollada por la Fundación.';

        const bytes =
          await generarPdfReporte(
            reporte
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        expect(
          documento.getPageCount()
        ).toBeGreaterThanOrEqual(
          1
        );

        expect(
          bytes.length
        ).toBeGreaterThan(
          100
        );
      }
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Entrada inválida                                                            */
/* -------------------------------------------------------------------------- */

describe(
  'validación de entrada',
  () => {
    it(
      'rechaza una entrada que no cumple el contrato compilado',
      () => {
        expect(
            () =>
                validarReporteCompilado(
            {}
            )
    ).toThrow(
        ErrorGeneracionPdf
    );

        try {
          validarReporteCompilado(
            {}
          );
        } catch (
          error
        ) {
          expect(
            error
          ).toMatchObject({
            codigo:
              'DATOS_INVALIDOS',
          });
        }
      }
    );

    it(
      'rechaza un rango de fechas incoherente',
      async () => {
        const reporte =
          crearReporteVacio();

        reporte.filtros
          .fechaInicio =
          '2026-12-31';

        reporte.filtros
          .fechaTermino =
          '2026-01-01';

        await expect(
          generarPdfReporte(
            reporte
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'rechaza totales que no coinciden con los registros reales',
      async () => {
        const reporte =
          crearReporteVacio();

        reporte.organizaciones
          .total =
          3;

        await expect(
          generarPdfReporte(
            reporte
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'rechaza una distribución de estados de Acciones incoherente',
      async () => {
        const reporte =
          crearReporteRepresentativo();

        reporte.acciones
          .cumplidas =
          1;

        /*
         * total = 1, pero:
         *
         * cumplidas = 1
         * enDesarrollo = 1
         *
         * suma = 2
         */
        await expect(
          generarPdfReporte(
            reporte
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'rechaza porcentajes fuera del rango válido',
      async () => {
        const reporte =
          crearReporteVacio();

        reporte.planes
          .avancePromedio =
          120;

        await expect(
          generarPdfReporte(
            reporte
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'rechaza una fecha de calendario inexistente',
      async () => {
        const reporte =
          crearReporteRepresentativo();

        reporte.planes
          .items[0]!.fechaInicio =
          '2026-02-31';

        await expect(
          generarPdfReporte(
            reporte
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );
  }
);

/* -------------------------------------------------------------------------- */
/* PDF externo RF91                                                           */
/* -------------------------------------------------------------------------- */

describe(
  'generarPdfReporteExterno',
  () => {
    it(
      'genera un PDF externo real, válido y no vacío',
      async () => {
        const reporteInterno =
          crearReporteRepresentativo();

        const reporteExterno =
          crearReporteExterno(
            reporteInterno,
            ROLES.VISITANTE
          );

        const bytes =
          await generarPdfReporteExterno(
            reporteExterno
          );

        expect(
          comienzaComoPdf(
            bytes
          )
        ).toBe(
          true
        );

        expect(
          bytes.length
        ).toBeGreaterThan(
          100
        );

        const documento =
          await PDFDocument.load(
            bytes
          );

        expect(
          documento.getPageCount()
        ).toBeGreaterThan(
          0
        );

        expect(
          documento.getTitle()
        ).toBe(
          'Reporte institucional agregado - Fundación Gestionar Esperanzas'
        );

        expect(
          documento.getSubject()
        ).toBe(
          'Reporte agregado para donantes y organismos externos'
        );
      }
    );

    it(
      'incluye las cifras agregadas del contrato externo',
      async () => {
        const reporteExterno =
          crearReporteExterno(
            crearReporteRepresentativo(),
            ROLES.VISITANTE
          );

        const bytes =
          await generarPdfReporteExterno(
            reporteExterno
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        const texto =
          await extraerTextoPdf(
            documento
          );

        expect(
          texto
        ).toContain(
          'REPORTE INSTITUCIONAL AGREGADO'
        );

        expect(
          texto
        ).toContain(
          'Organizaciones y beneficiarios'
        );

        expect(
          texto
        ).toContain(
          'Planes'
        );

        expect(
          texto
        ).toContain(
          'Acciones'
        );

        expect(
          texto
        ).toContain(
          'Compromisos'
        );

        expect(
          texto
        ).toContain(
          'Donaciones y recursos'
        );

        expect(
          texto
        ).toContain(
          'Indicadores y resultados'
        );
      }
    );

    it(
      'no incorpora identidades ni detalles privados del reporte interno',
      async () => {
        const reporteInterno =
          crearReporteRepresentativo();

        /*
         * Sembramos deliberadamente información que jamás debe
         * aparecer en un documento externo.
         */
        if (
          reporteInterno
            .organizaciones
            .items[0]
        ) {
          reporteInterno
            .organizaciones
            .items[0]
            .nombre =
            'ORG-PRIVADA-SECRETA';
        }

        if (
          reporteInterno
            .planes
            .items[0]
        ) {
          reporteInterno
            .planes
            .items[0]
            .nombre =
            'PLAN-PRIVADO-SECRETO';

          reporteInterno
            .planes
            .items[0]
            .organizacionNombre =
            'ORG-PRIVADA-SECRETA';

          reporteInterno
            .planes
            .items[0]
            .programaNombre =
            'PROGRAMA-PRIVADO-SECRETO';
        }

        if (
          reporteInterno
            .acciones
            .items[0]
        ) {
          reporteInterno
            .acciones
            .items[0]
            .nombre =
            'ACCION-PRIVADA-SECRETA';

          reporteInterno
            .acciones
            .items[0]
            .motivoCancelacion =
            'MOTIVO-PRIVADO-SECRETO';
        }

        if (
          reporteInterno
            .compromisos
            .items[0]
        ) {
          reporteInterno
            .compromisos
            .items[0]
            .responsable =
            'PERSONA-PRIVADA-SECRETA';

          reporteInterno
            .compromisos
            .items[0]
            .descripcion =
            'COMPROMISO-PRIVADO-SECRETO';
        }

        if (
          reporteInterno
            .donaciones
            .items[0]
        ) {
          reporteInterno
            .donaciones
            .items[0]
            .donante =
            'DONANTE-PRIVADO-SECRETO';

          reporteInterno
            .donaciones
            .items[0]
            .descripcion =
            'DONACION-PRIVADA-SECRETA';
        }

        const reporteExterno =
          crearReporteExterno(
            reporteInterno,
            ROLES.VISITANTE
          );

        const bytes =
          await generarPdfReporteExterno(
            reporteExterno
          );

        const documento =
          await PDFDocument.load(
            bytes
          );

        const texto =
          await extraerTextoPdf(
            documento
          );

        const prohibidos = [
          'ORG-PRIVADA-SECRETA',
          'PLAN-PRIVADO-SECRETO',
          'PROGRAMA-PRIVADO-SECRETO',
          'ACCION-PRIVADA-SECRETA',
          'MOTIVO-PRIVADO-SECRETO',
          'PERSONA-PRIVADA-SECRETA',
          'COMPROMISO-PRIVADO-SECRETO',
          'DONANTE-PRIVADO-SECRETO',
          'DONACION-PRIVADA-SECRETA',
        ];

        for (
          const prohibido of
          prohibidos
        ) {
          expect(
            texto
          ).not.toContain(
            prohibido
          );
        }
      }
    );

    it(
      'no genera un PDF externo vacío cuando el periodo no contiene registros',
      async () => {
        const reporteExterno =
          crearReporteExterno(
            crearReporteVacio(),
            ROLES.VISITANTE
          );

        await expect(
          generarPdfReporteExterno(
            reporteExterno
          )
        ).rejects.toMatchObject({
          codigo:
            'SIN_DATOS',
        });
      }
    );

    it(
      'rechaza un periodo externo incoherente',
      async () => {
        const reporteExterno =
          crearReporteExterno(
            crearReporteRepresentativo(),
            ROLES.VISITANTE
          );

        reporteExterno
          .periodo
          .fechaInicio =
          '2026-12-31';

        reporteExterno
          .periodo
          .fechaTermino =
          '2026-01-01';

        await expect(
          generarPdfReporteExterno(
            reporteExterno
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'rechaza cifras negativas en el contrato externo',
      async () => {
        const reporteExterno =
          crearReporteExterno(
            crearReporteRepresentativo(),
            ROLES.VISITANTE
          );

        reporteExterno
          .acciones
          .total =
          -1;

        await expect(
          generarPdfReporteExterno(
            reporteExterno
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'rechaza porcentajes externos superiores a cien',
      async () => {
        const reporteExterno =
          crearReporteExterno(
            crearReporteRepresentativo(),
            ROLES.VISITANTE
          );

        reporteExterno
          .planes
          .avancePromedio =
          101;

        await expect(
          generarPdfReporteExterno(
            reporteExterno
          )
        ).rejects.toMatchObject({
          codigo:
            'DATOS_INVALIDOS',
        });
      }
    );

    it(
      'genera el PDF externo sin APIs del navegador',
      async () => {
        expect(
          typeof window
        ).toBe(
          'undefined'
        );

        expect(
          typeof document
        ).toBe(
          'undefined'
        );

        const reporteExterno =
          crearReporteExterno(
            crearReporteRepresentativo(),
            ROLES.VISITANTE
          );

        const bytes =
          await generarPdfReporteExterno(
            reporteExterno
          );

        expect(
          comienzaComoPdf(
            bytes
          )
        ).toBe(
          true
        );
      }
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Serverless                                                                  */
/* -------------------------------------------------------------------------- */

describe(
  'compatibilidad serverless',
  () => {
    it(
      'genera el documento sin requerir APIs del navegador',
      async () => {
        expect(
          typeof window
        ).toBe(
          'undefined'
        );

        expect(
          typeof document
        ).toBe(
          'undefined'
        );

        const bytes =
          await generarPdfReporte(
            crearReporteRepresentativo()
          );

        expect(
          comienzaComoPdf(
            bytes
          )
        ).toBe(
          true
        );
      }
    );
  }
);


describe('identidad visual institucional en el PDF real', () => {
  it.each(['interno', 'externo'] as const)('incrusta logo original, dos fuentes y paleta en %s, sin red', async (tipo) => {
    const fetchBloqueado = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('PDF sin red'));
    try {
      const reporte = crearReporteRepresentativo();
      const bytes = tipo === 'interno'
        ? await generarPdfReporte(reporte)
        : await generarPdfReporteExterno(crearReporteExterno(reporte, ROLES.VISITANTE));
      expect(fetchBloqueado).not.toHaveBeenCalled();
      const documento = await PDFDocument.load(bytes);
      const objetos = documento.context.enumerateIndirectObjects().map(([, objeto]) => objeto);
      const fuentes = objetos.filter((objeto) => objeto instanceof PDFDict && objeto.get(PDFName.of('Subtype'))?.toString() === '/Type0') as PDFDict[];
      expect(fuentes).toHaveLength(2);
      for (const fuente of fuentes) {
        expect(fuente.get(PDFName.of('BaseFont'))?.toString()).toContain('Lato');
        expect(exigirStreamPdf(fuente.lookup(PDFName.of('ToUnicode'))).getContents().length).toBeGreaterThan(20);
        const descendiente = fuente.lookup(PDFName.of('DescendantFonts'), PDFArray).lookup(0, PDFDict);
        const descriptor = descendiente.lookup(PDFName.of('FontDescriptor'), PDFDict);
        const archivo = exigirStreamPdf(descriptor.lookup(PDFName.of('FontFile2')));
        expect(decodePDFRawStream(archivo).decode().length).toBeGreaterThan(1000);
      }
      // No basta que el objeto esté en el PDF: cada página debe dibujarlo (Do).
      const logoOriginal = readFileSync(fileURLToPath(new URL(`../../public${plantilla.logo.src}`, import.meta.url)));
      expect(Buffer.from(logoBase64, 'base64').equals(logoOriginal),
        'El logo incrustado debe coincidir con el recurso declarado en la plantilla').toBe(true);
      const width = logoOriginal.readUInt32BE(16);
      const height = logoOriginal.readUInt32BE(20);
      for (const pagina of documento.getPages()) {
        const xobjects = pagina.node.Resources()!.lookup(PDFName.of('XObject'), PDFDict);
        const imagen = xobjects.entries().find(([, ref]) => {
          const stream = exigirStreamPdf(documento.context.lookup(ref));
          return stream.dict.get(PDFName.of('Subtype'))?.toString() === '/Image';
        });
        expect(imagen).toBeDefined();
        const [nombre, ref] = imagen!;
        const stream = exigirStreamPdf(documento.context.lookup(ref));
        expect(stream.dict.get(PDFName.of('Width'))?.toString()).toBe(String(width));
        expect(stream.dict.get(PDFName.of('Height'))?.toString()).toBe(String(height));
        expect(streamsPagina(documento, pagina)).toContain(`${nombre.toString()} Do`);
      }
      const contenido = documento.getPages().map((pagina) => streamsPagina(documento, pagina)).join('\n');
      const colores = [...contenido.matchAll(/([\d.]+) ([\d.]+) ([\d.]+) (?:rg|RG)\b/g)]
        .map((match) => match.slice(1, 4).map(Number));
      for (const hex of [plantilla.colores.primario, plantilla.colores.oscuro, plantilla.colores.acento]) {
        const esperado = colorInstitucionalRgb(hex);
        expect(colores.some((valor) => valor.every((canal, i) => Math.abs(canal - esperado[i]!) < 0.00001))).toBe(true);
      }
      // Solo fixtures sintéticas, en directorio ignorado, para inspección visual.
      if (process.env.PDF_EVIDENCIA_VISUAL === '1') {
        mkdirSync('test-results/pdf-s5-t12', { recursive: true });
        writeFileSync(`test-results/pdf-s5-t12/${tipo}.pdf`, bytes);
      }
    } finally { fetchBloqueado.mockRestore(); }
  });

  it('conserva español UTF-8 y divide una fila más alta que una página con cabeceras', async () => {
    const reporte = crearReporteVacio();
    const nombre = 'Organización Ñandú, acción, gestión, niñez y educación';
    reporte.organizaciones.items = [{
      id: ID_ORGANIZACION, nombre: `${(nombre + ' ').repeat(170)} FINAL-NOMBRE`,
      tipo: 'centro_comunitario', region: 'Metropolitana', comuna: 'Santiago',
      beneficiariosAtendidos: 10, estado: 'activa',
    }];
    reporte.organizaciones.total = 1;
    reporte.organizaciones.totalBeneficiarios = 10;
    const bytes = await generarPdfReporte(reporte);
    const carga = getDocument({ data: bytes.slice(), useSystemFonts: false });
    const pdf = await carga.promise;
    let paginasFila = 0;
    let textoCompleto = '';
    try {
      for (let numero = 1; numero <= pdf.numPages; numero++) {
        const pagina = await pdf.getPage(numero);
        const contenido = await pagina.getTextContent();
        const textos = contenido.items.filter((item) => 'str' in item);
        const texto = textos.map((item) => item.str).join(' ');
        textoCompleto += texto + ' ';
        if (texto.includes('Ñandú')) {
          paginasFila++;
          expect(texto).toContain('Organización');
          expect(texto).toContain('Ubicación');
          expect(texto).toContain('Benef.');
        }
        for (const item of textos) {
          if (!item.str.trim()) continue;
          expect(item.transform[4]).toBeGreaterThanOrEqual(plantilla.pagina.margenX - 1);
          expect(item.transform[4] + item.width).toBeLessThanOrEqual(plantilla.pagina.ancho - plantilla.pagina.margenX + 1);
          expect(item.transform[5]).toBeGreaterThanOrEqual(19);
          expect(item.transform[5]).toBeLessThanOrEqual(plantilla.pagina.alto - 19);
        }
      }
    } finally { await carga.destroy(); }
    expect(paginasFila).toBeGreaterThan(2);
    expect(textoCompleto).toContain('Ñandú');
    expect(textoCompleto).toContain('educación');
    expect(textoCompleto).toContain('FINAL-NOMBRE');
    if (process.env.PDF_EVIDENCIA_VISUAL === '1') writeFileSync('test-results/pdf-s5-t12/nombre-largo.pdf', bytes);
  });
});


describe('indicadores externos separados por unidad', () => {
  it('muestra metas y resultados por unidad, distingue cero de pendiente y excluye totales heterogéneos', async () => {
    const interno = crearReporteRepresentativo();
    interno.indicadores.items = [
      { indicadorId: 'i-1', nombre: 'NOMBRE-INDICADOR-PRIVADO', unidad: 'personas', metaTotal: 100, resultadoTotal: 80, tienePendientes: false },
      { indicadorId: 'i-2', nombre: 'Otra medición', unidad: 'actividades', metaTotal: 20, resultadoTotal: 10, tienePendientes: false },
      { indicadorId: 'i-3', nombre: 'Medición pendiente', unidad: 'talleres', metaTotal: 5, resultadoTotal: null, tienePendientes: true },
      { indicadorId: 'i-4', nombre: 'Medición en cero', unidad: 'entregas', metaTotal: 3, resultadoTotal: 0, tienePendientes: false },
    ];
    interno.indicadores.total = 4;
    const bytes = await generarPdfReporteExterno(crearReporteExterno(interno, ROLES.VISITANTE));
    const texto = await extraerTextoPdf(await PDFDocument.load(bytes));
    expect(texto).toMatch(/Unidad: personas\s+Meta total: 100\s+Resultado total: 80/);
    expect(texto).toMatch(/Unidad: actividades\s+Meta total: 20\s+Resultado total: 10/);
    expect(texto).toMatch(/Unidad: talleres\s+Meta total: 5\s+Resultado total: Sin resultado/);
    expect(texto).toMatch(/Unidad: entregas\s+Meta total: 3\s+Resultado total: 0/);
    expect(texto).not.toContain('Meta total agregada');
    expect(texto).not.toContain('Resultado total agregado');
    expect(texto).not.toContain('NOMBRE-INDICADOR-PRIVADO');
    if (process.env.PDF_EVIDENCIA_VISUAL === '1') writeFileSync('test-results/pdf-s5-t12/unidades.pdf', bytes);
  });

  it.each(['metaTotal', 'resultadoTotal', 'conResultado', 'sinResultado'] as const)('rechaza un grupo con %s negativo', async (campo) => {
    const externo = crearReporteExterno(crearReporteRepresentativo(), ROLES.VISITANTE);
    externo.indicadores.porUnidad[0]![campo] = -1;
    await expect(generarPdfReporteExterno(externo)).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' });
  });
});
