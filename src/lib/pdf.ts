import { agruparValorizaciones } from '@/modules/reportes/monedas';
import fontkit from '@pdf-lib/fontkit';
import { PLANTILLA_INSTITUCIONAL as plantilla, colorInstitucionalRgb } from '@/modules/reportes/plantilla-institucional';
import { logoBase64, latoNormalBase64, latoNegritaBase64 } from '@/components/reportes/activos-pdf';
import {
  PDFDocument,
  PageSizes,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  rectangle,
  clip,
  endPath,
  type PDFFont,
  type PDFPage,
  type PDFImage,
} from 'pdf-lib';

import type {
  AccionReporteItem,
  CompromisoReporteItem,
  DonacionReporteItem,
  IndicadorReporteItem,
  OrganizacionReporteItem,
  PlanReporteItem,
  ReporteCompilado,
} from '@/modules/reportes/compilacion';

import {
  filtrosReporteSchema,
} from '@/modules/reportes/schemas';

import {
  ErrorReporteExterno,
  exigirReporteExternoConDatos,
  type ReporteExterno,
} from '@/modules/reportes/externo';

// pdf-lib crea un alias de recurso al pasar font en cada drawText. Mantener la
// fuente de la página evita miles de alias redundantes y su coste de compresión.
// Las páginas son claves débiles; ninguna fuente ni documento se conserva vivo.
const fuentePorPagina = new WeakMap<PDFPage, PDFFont>();
/** Medidas puras de una fuente de ESTE documento; cota de memoria explícita. */
function memoizarMedidasFuente(fuente: PDFFont) {
  const medir = fuente.widthOfTextAtSize.bind(fuente);
  const medidas = new Map<string, number>();
  fuente.widthOfTextAtSize = (texto, tamano) => {
    const clave = `${tamano}\0${texto}`;
    const previa = medidas.get(clave);
    if (previa !== undefined) return previa;
    const ancho = medir(texto, tamano);
    if (medidas.size >= 8192) medidas.clear();
    medidas.set(clave, ancho);
    return ancho;
  };
}
function dibujarTexto(pagina: PDFPage, texto: string, opciones: NonNullable<Parameters<PDFPage['drawText']>[1]>) {
  const { font, ...resto } = opciones;
  if (font && fuentePorPagina.get(pagina) !== font) {
    pagina.setFont(font);
    fuentePorPagina.set(pagina, font);
  }
  pagina.drawText(texto, resto);
}

/* -------------------------------------------------------------------------- */
/* Constantes                                                                  */
/* -------------------------------------------------------------------------- */

const TITULO_DOCUMENTO = plantilla.titulos.interno;
const MARGEN_X = plantilla.pagina.margenX;
const MARGEN_SUPERIOR = plantilla.pagina.margenSuperior;
const MARGEN_INFERIOR = plantilla.pagina.margenInferior;
const TAMANO_TITULO = plantilla.tipografia.titulo;
const TAMANO_SUBTITULO = plantilla.tipografia.subtitulo;
const TAMANO_TEXTO = plantilla.tipografia.texto;
const TAMANO_TEXTO_PEQUENO = plantilla.tipografia.pequeno;
const TAMANO_TABLA = plantilla.tipografia.tabla;
const TAMANO_TABLA_CABECERA = plantilla.tipografia.tabla;
const ALTURA_LINEA = plantilla.tipografia.interlineado;
const ALTURA_LINEA_TABLA = plantilla.tipografia.interlineadoTabla;
const ALTURA_CABECERA_TABLA = plantilla.tabla.altoCabecera;
const SEPARACION_CABECERA_TABLA = plantilla.tabla.separacionCabecera;
const COLOR_TEXTO = rgb(...colorInstitucionalRgb(plantilla.colores.texto));
const COLOR_SECUNDARIO = rgb(...colorInstitucionalRgb(plantilla.colores.secundario));
const COLOR_LINEA = rgb(...colorInstitucionalRgb(plantilla.colores.linea));
const COLOR_FONDO_CABECERA = rgb(...colorInstitucionalRgb(plantilla.colores.fondoCabecera));
const COLOR_TITULO = rgb(...colorInstitucionalRgb(plantilla.colores.primario));
const COLOR_ACENTO = rgb(...colorInstitucionalRgb(plantilla.colores.acento));

/** Bytes estáticos por bundle; fuentes e imagen pertenecen siempre a cada PDF. */
async function incrustarIdentidad(documento: PDFDocument) {
  documento.registerFontkit(fontkit);
  const normal = await documento.embedFont(latoNormalBase64, { subset: true });
  const negrita = await documento.embedFont(latoNegritaBase64, { subset: true });
  const logo = await documento.embedPng(logoBase64);
  memoizarMedidasFuente(normal);
  memoizarMedidasFuente(negrita);
  return { fuentes: { normal, negrita }, logo };
}

function dibujarIdentidad(pagina: PDFPage, fuentes: FuentesPdf, logo: PDFImage) {
  const alto = pagina.getHeight();
  const { encuadre, relleno } = plantilla.logo;
  const escala = Math.min(plantilla.logo.anchoMaximo / encuadre.ancho, plantilla.logo.altoMaximo / encuadre.alto);
  const width = encuadre.ancho * escala;
  const height = encuadre.alto * escala;
  const x = MARGEN_X + relleno;
  const y = alto - 60 + relleno;
  // Marca transparente para el fondo blanco de la hoja.
  pagina.pushOperators(pushGraphicsState(), rectangle(x, y, width, height), clip(), endPath());
  pagina.drawImage(logo, {
    x: x - encuadre.x * escala,
    y: y - (logo.height - encuadre.y - encuadre.alto) * escala,
    width: logo.width * escala, height: logo.height * escala,
  });
  pagina.pushOperators(popGraphicsState());
  dibujarTexto(pagina, plantilla.institucion, {
    x: MARGEN_X + width + relleno * 2 + 16, y: alto - 40,
    size: TAMANO_TEXTO_PEQUENO, font: fuentes.negrita, color: COLOR_TITULO,
  });
  pagina.drawLine({
    start: { x: MARGEN_X, y: alto - 68 },
    end: { x: pagina.getWidth() - MARGEN_X, y: alto - 68 },
    thickness: 2, color: COLOR_ACENTO,
  });
}

/* -------------------------------------------------------------------------- */
/* Errores                                                                     */
/* -------------------------------------------------------------------------- */

export type CodigoErrorPdf =
  | 'DATOS_INVALIDOS'
  | 'GENERACION_FALLIDA';

export class ErrorGeneracionPdf extends Error {
  readonly codigo: CodigoErrorPdf;
  readonly causa?: unknown;

  constructor(
    codigo: CodigoErrorPdf,
    mensaje: string,
    causa?: unknown
  ) {
    super(mensaje);

    this.name =
      'ErrorGeneracionPdf';

    this.codigo =
      codigo;

    this.causa =
      causa;
  }
}

/* -------------------------------------------------------------------------- */
/* Tipos internos                                                              */
/* -------------------------------------------------------------------------- */

type FuentesPdf = {
  normal: PDFFont;
  negrita: PDFFont;
};

type ContextoPdf = {
  documento: PDFDocument;
  fuentes: FuentesPdf;
  logo: PDFImage;
  pagina: PDFPage;
  y: number;
};

type ColumnaTabla = {
  titulo: string;
  ancho: number;
  alinear?:
    | 'izquierda'
    | 'derecha';
};

type FilaTabla =
  readonly string[];

type SeccionReporteValidada =
  Record<string, unknown> & {
    total: number;
    items: unknown[];
  };

/* -------------------------------------------------------------------------- */
/* Validación                                                                  */
/* -------------------------------------------------------------------------- */

function esObjeto(
  valor: unknown
): valor is Record<string, unknown> {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

function esNumeroFinito(
  valor: unknown
): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isFinite(valor)
  );
}

function esEnteroNoNegativo(
  valor: unknown
): valor is number {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    valor >= 0
  );
}

function exigirObjeto(
  valor: unknown,
  campo: string
): asserts valor is Record<string, unknown> {
  if (
    !esObjeto(valor)
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe ser un objeto válido`
    );
  }
}

function exigirArreglo(
  valor: unknown,
  campo: string
): asserts valor is unknown[] {
  if (
    !Array.isArray(valor)
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe ser un arreglo`
    );
  }
}

function exigirTexto(
  valor: unknown,
  campo: string
): asserts valor is string {
  if (
    typeof valor !== 'string' ||
    valor.trim().length === 0
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe contener texto`
    );
  }
}

function exigirTextoONull(
  valor: unknown,
  campo: string
): asserts valor is string | null {
  if (
    valor !== null &&
    typeof valor !== 'string'
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe contener texto o null`
    );
  }
}

function exigirBooleano(
  valor: unknown,
  campo: string
): asserts valor is boolean {
  if (
    typeof valor !== 'boolean'
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe ser booleano`
    );
  }
}

function exigirNumeroNoNegativo(
  valor: unknown,
  campo: string
): asserts valor is number {
  if (
    !esNumeroFinito(valor) ||
    valor < 0
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe ser un número no negativo`
    );
  }
}

function exigirNumeroONullNoNegativo(
  valor: unknown,
  campo: string
): asserts valor is number | null {
  if (
    valor === null
  ) {
    return;
  }

  exigirNumeroNoNegativo(
    valor,
    campo
  );
}

function exigirEnteroNoNegativo(
  valor: unknown,
  campo: string
): asserts valor is number {
  if (
    !esEnteroNoNegativo(valor)
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe ser un entero no negativo`
    );
  }
}

function exigirPorcentaje(
  valor: unknown,
  campo: string
): asserts valor is number {
  exigirNumeroNoNegativo(
    valor,
    campo
  );

  if (
    valor > 100
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe estar entre 0 y 100`
    );
  }
}

function validarFechaDate(
  valor: unknown,
  campo: string
): asserts valor is string {
  exigirTexto(
    valor,
    campo
  );

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe usar formato YYYY-MM-DD`
    );
  }

  const [
    anoTexto,
    mesTexto,
    diaTexto,
  ] =
    valor.split('-');

  const ano =
    Number(anoTexto);

  const mes =
    Number(mesTexto);

  const dia =
    Number(diaTexto);

  const fecha =
    new Date(
      ano,
      mes - 1,
      dia
    );

  if (
    fecha.getFullYear() !== ano ||
    fecha.getMonth() !==
      mes - 1 ||
    fecha.getDate() !== dia
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" contiene una fecha de calendario inválida`
    );
  }
}

function validarFechaIso(
  valor: unknown,
  campo: string
): asserts valor is string {
  exigirTexto(
    valor,
    campo
  );

  const fecha =
    new Date(valor);

  if (
    Number.isNaN(
      fecha.getTime()
    )
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El campo "${campo}" debe contener una fecha ISO válida`
    );
  }
}

function validarSeccion(
  valor: unknown,
  campo: string
): asserts valor is SeccionReporteValidada {
  exigirObjeto(
    valor,
    campo
  );

  exigirEnteroNoNegativo(
    valor.total,
    `${campo}.total`
  );

  exigirArreglo(
    valor.items,
    `${campo}.items`
  );

  if (
    valor.total !==
    valor.items.length
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      `El total de "${campo}" no coincide con la cantidad de registros`
    );
  }
}

function validarOrganizaciones(
  items: unknown[]
) {
  items.forEach(
    (
      item,
      indice
    ) => {
      const campo =
        `organizaciones.items[${indice}]`;

      exigirObjeto(
        item,
        campo
      );

      exigirTexto(
        item.id,
        `${campo}.id`
      );

      exigirTexto(
        item.nombre,
        `${campo}.nombre`
      );

      exigirTexto(
        item.tipo,
        `${campo}.tipo`
      );

      exigirTexto(
        item.region,
        `${campo}.region`
      );

      exigirTexto(
        item.comuna,
        `${campo}.comuna`
      );

      exigirNumeroNoNegativo(
        item.beneficiariosAtendidos,
        `${campo}.beneficiariosAtendidos`
      );

      exigirTexto(
        item.estado,
        `${campo}.estado`
      );
    }
  );
}

function validarPlanes(
  items: unknown[]
) {
  items.forEach(
    (
      item,
      indice
    ) => {
      const campo =
        `planes.items[${indice}]`;

      exigirObjeto(
        item,
        campo
      );

      exigirTexto(
        item.id,
        `${campo}.id`
      );

      exigirTexto(
        item.nombre,
        `${campo}.nombre`
      );

      exigirTexto(
        item.organizacionId,
        `${campo}.organizacionId`
      );

      exigirTexto(
        item.organizacionNombre,
        `${campo}.organizacionNombre`
      );

      exigirTexto(
        item.programaId,
        `${campo}.programaId`
      );

      exigirTexto(
        item.programaNombre,
        `${campo}.programaNombre`
      );

      validarFechaDate(
        item.fechaInicio,
        `${campo}.fechaInicio`
      );

      validarFechaDate(
        item.fechaTermino,
        `${campo}.fechaTermino`
      );

      exigirPorcentaje(
        item.avance,
        `${campo}.avance`
      );

      exigirEnteroNoNegativo(
        item.totalAcciones,
        `${campo}.totalAcciones`
      );

      exigirEnteroNoNegativo(
        item.accionesCumplidas,
        `${campo}.accionesCumplidas`
      );

      if (
        item.accionesCumplidas >
        item.totalAcciones
      ) {
        throw new ErrorGeneracionPdf(
          'DATOS_INVALIDOS',
          `Las Acciones cumplidas de "${campo}" superan su total`
        );
      }
    }
  );
}

function validarAcciones(
  items: unknown[]
) {
  items.forEach(
    (
      item,
      indice
    ) => {
      const campo =
        `acciones.items[${indice}]`;

      exigirObjeto(
        item,
        campo
      );

      exigirTexto(
        item.id,
        `${campo}.id`
      );

      exigirTexto(
        item.planId,
        `${campo}.planId`
      );

      exigirTexto(
        item.planNombre,
        `${campo}.planNombre`
      );

      exigirTexto(
        item.nombre,
        `${campo}.nombre`
      );

      exigirTexto(
        item.estado,
        `${campo}.estado`
      );

      validarFechaDate(
        item.fechaInicio,
        `${campo}.fechaInicio`
      );

      validarFechaDate(
        item.fechaTermino,
        `${campo}.fechaTermino`
      );

      exigirTextoONull(
        item.lineaAccionNombre,
        `${campo}.lineaAccionNombre`
      );

      exigirTextoONull(
        item.motivoCancelacion,
        `${campo}.motivoCancelacion`
      );
    }
  );
}

function validarCompromisos(
  items: unknown[]
) {
  items.forEach(
    (
      item,
      indice
    ) => {
      const campo =
        `compromisos.items[${indice}]`;

      exigirObjeto(
        item,
        campo
      );

      exigirTexto(
        item.id,
        `${campo}.id`
      );

      exigirTexto(
        item.actaId,
        `${campo}.actaId`
      );

      exigirTexto(
        item.planId,
        `${campo}.planId`
      );

      exigirTexto(
        item.descripcion,
        `${campo}.descripcion`
      );

      exigirTexto(
        item.responsable,
        `${campo}.responsable`
      );

      validarFechaDate(
        item.fechaLimite,
        `${campo}.fechaLimite`
      );

      exigirTexto(
        item.estado,
        `${campo}.estado`
      );
    }
  );
}

function validarDonaciones(
  items: unknown[]
) {
  items.forEach(
    (
      item,
      indice
    ) => {
      const campo =
        `donaciones.items[${indice}]`;

      exigirObjeto(
        item,
        campo
      );

      exigirTexto(
        item.id,
        `${campo}.id`
      );

      exigirTexto(
        item.donante,
        `${campo}.donante`
      );

      exigirTexto(
        item.tipo,
        `${campo}.tipo`
      );

      exigirTexto(
        item.estado,
        `${campo}.estado`
      );

      validarFechaDate(
        item.fecha,
        `${campo}.fecha`
      );

      exigirTexto(
        item.descripcion,
        `${campo}.descripcion`
      );

      exigirNumeroNoNegativo(
        item.cantidad,
        `${campo}.cantidad`
      );

      exigirTexto(
        item.unidad,
        `${campo}.unidad`
      );

      exigirNumeroONullNoNegativo(
        item.valorEstimado,
        `${campo}.valorEstimado`
      );

      exigirTexto(
        item.moneda,
        `${campo}.moneda`
      );
    }
  );
}

function validarIndicadores(
  items: unknown[]
) {
  items.forEach(
    (
      item,
      indice
    ) => {
      const campo =
        `indicadores.items[${indice}]`;

      exigirObjeto(
        item,
        campo
      );

      exigirTexto(
        item.indicadorId,
        `${campo}.indicadorId`
      );

      exigirTexto(
        item.nombre,
        `${campo}.nombre`
      );

      exigirTexto(
        item.unidad,
        `${campo}.unidad`
      );

      exigirNumeroNoNegativo(
        item.metaTotal,
        `${campo}.metaTotal`
      );

      exigirNumeroONullNoNegativo(
        item.resultadoTotal,
        `${campo}.resultadoTotal`
      );

      exigirBooleano(
        item.tienePendientes,
        `${campo}.tienePendientes`
      );
    }
  );
}

/**
 * Valida en runtime el contrato recibido.
 *
 * TypeScript protege en compilación, pero esta validación evita producir
 * un PDF aparentemente válido cuando la entrada llega desde una API,
 * una llamada dinámica o un objeto alterado en runtime.
 */
export function validarReporteCompilado(
  valor: unknown
): asserts valor is ReporteCompilado {
  exigirObjeto(
    valor,
    'reporte'
  );

  validarFechaIso(
    valor.generadoEn,
    'generadoEn'
  );

  const filtros =
    filtrosReporteSchema.safeParse(
      valor.filtros
    );

  if (
    !filtros.success
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      'Los filtros del Reporte no son válidos',
      filtros.error
    );
  }

  const organizaciones =
    valor.organizaciones;

  const planes =
    valor.planes;

  const acciones =
    valor.acciones;

  const compromisos =
    valor.compromisos;

  const donaciones =
    valor.donaciones;

  const indicadores =
    valor.indicadores;

  validarSeccion(
    organizaciones,
    'organizaciones'
  );

  validarSeccion(
    planes,
    'planes'
  );

  validarSeccion(
    acciones,
    'acciones'
  );

  validarSeccion(
    compromisos,
    'compromisos'
  );

  validarSeccion(
    donaciones,
    'donaciones'
  );

  validarSeccion(
    indicadores,
    'indicadores'
  );

  exigirNumeroNoNegativo(
    organizaciones
      .totalBeneficiarios,
    'organizaciones.totalBeneficiarios'
  );

  exigirEnteroNoNegativo(
    planes.activos,
    'planes.activos'
  );

  exigirEnteroNoNegativo(
    planes.historicos,
    'planes.historicos'
  );

  exigirPorcentaje(
    planes.avancePromedio,
    'planes.avancePromedio'
  );

  exigirEnteroNoNegativo(
    acciones.cumplidas,
    'acciones.cumplidas'
  );

  exigirEnteroNoNegativo(
    acciones.enDesarrollo,
    'acciones.enDesarrollo'
  );

  exigirEnteroNoNegativo(
    acciones.noIniciadas,
    'acciones.noIniciadas'
  );

  exigirEnteroNoNegativo(
    acciones.canceladas,
    'acciones.canceladas'
  );

  exigirEnteroNoNegativo(
    compromisos.cumplidos,
    'compromisos.cumplidos'
  );

  exigirEnteroNoNegativo(
    compromisos.pendientes,
    'compromisos.pendientes'
  );

  exigirPorcentaje(
    compromisos
      .porcentajeCumplimiento,
    'compromisos.porcentajeCumplimiento'
  );

  exigirNumeroNoNegativo(
    donaciones
      .montoTotalValorizado,
    'donaciones.montoTotalValorizado'
  );

  exigirObjeto(
    donaciones.porEstado,
    'donaciones.porEstado'
  );

  exigirObjeto(
    donaciones.porTipo,
    'donaciones.porTipo'
  );

  validarOrganizaciones(
    organizaciones.items
  );

  validarPlanes(
    planes.items
  );

  validarAcciones(
    acciones.items
  );

  validarCompromisos(
    compromisos.items
  );

  validarDonaciones(
    donaciones.items
  );

  validarIndicadores(
    indicadores.items
  );

  if (
    planes.activos +
      planes.historicos !==
    planes.total
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      'La distribución de Planes activos e históricos no coincide con el total'
    );
  }

  if (
    acciones.cumplidas +
      acciones.enDesarrollo +
      acciones.noIniciadas +
      acciones.canceladas !==
    acciones.total
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      'La distribución de estados de las Acciones no coincide con el total'
    );
  }

  if (
    compromisos.cumplidos +
      compromisos.pendientes !==
    compromisos.total
  ) {
    throw new ErrorGeneracionPdf(
      'DATOS_INVALIDOS',
      'La distribución de estados de los Compromisos no coincide con el total'
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Texto seguro                                                                */
/* -------------------------------------------------------------------------- */

function textoSeguro(
  valor: unknown
): string {
  if (
    valor === null ||
    valor === undefined
  ) {
    return '-';
  }

  const texto =
    String(valor).normalize('NFC')
      .replace(
        /\r\n?/g,
        '\n'
      )
      .replace(
        /\u00a0/g,
        ' '
      )
      .replace(
        /\u2028|\u2029/g,
        '\n'
      )
      .replace(
        /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,
        ''
      );

  let salida = '';

  for (
    const caracter of texto
  ) {
    const codigo =
      caracter.codePointAt(0) ??
      0;

    if (
      codigo === 10 ||
      codigo === 9 ||
      (
        codigo >= 32 &&
        codigo <= 255
      )
    ) {
      salida +=
        caracter;

      continue;
    }

    switch (
      caracter
    ) {
      case '–':
      case '—':
        salida += '-';
        break;

      case '“':
      case '”':
        salida += '"';
        break;

      case '‘':
      case '’':
        salida += "'";
        break;

      case '…':
        salida += '...';
        break;

      case '•':
        salida += '*';
        break;

      default:
        salida += '?';
    }
  }

  return (
    salida.trim() ||
    '-'
  );
}

function humanizar(
  valor: unknown
): string {
  const texto =
    textoSeguro(valor);

  if (
    texto === '-'
  ) {
    return texto;
  }

  return texto
    .replace(
      /_/g,
      ' '
    )
    .replace(
      /\b\w/g,
      (letra) =>
        letra.toUpperCase()
    );
}

function cortarPalabra(
  palabra: string,
  fuente: PDFFont,
  tamano: number,
  anchoMaximo: number
): string[] {
  const partes:
    string[] =
      [];

  let actual = '';

  for (
    const caracter of palabra
  ) {
    const candidato =
      `${actual}${caracter}`;

    if (
      fuente.widthOfTextAtSize(
        candidato,
        tamano
      ) <= anchoMaximo
    ) {
      actual =
        candidato;

      continue;
    }

    if (
      actual
    ) {
      partes.push(
        actual
      );
    }

    actual =
      caracter;
  }

  if (
    actual
  ) {
    partes.push(
      actual
    );
  }

  return (
    partes.length > 0
      ? partes
      : ['']
  );
}

function dividirLinea(
  linea: string,
  fuente: PDFFont,
  tamano: number,
  anchoMaximo: number
): string[] {
  const palabras =
    linea.split(/\s+/);

  const resultado:
    string[] =
      [];

  let actual = '';

  for (
    const palabraOriginal of
    palabras
  ) {
    if (
      !palabraOriginal
    ) {
      continue;
    }

    const fragmentos =
      fuente.widthOfTextAtSize(
        palabraOriginal,
        tamano
      ) > anchoMaximo
        ? cortarPalabra(
            palabraOriginal,
            fuente,
            tamano,
            anchoMaximo
          )
        : [
            palabraOriginal,
          ];

    for (
      const fragmento of
      fragmentos
    ) {
      const candidato =
        actual
          ? `${actual} ${fragmento}`
          : fragmento;

      if (
        fuente.widthOfTextAtSize(
          candidato,
          tamano
        ) <= anchoMaximo
      ) {
        actual =
          candidato;

        continue;
      }

      if (
        actual
      ) {
        resultado.push(
          actual
        );
      }

      actual =
        fragmento;
    }
  }

  if (
    actual
  ) {
    resultado.push(
      actual
    );
  }

  return (
    resultado.length > 0
      ? resultado
      : ['']
  );
}

function dividirTexto(
  valor: unknown,
  fuente: PDFFont,
  tamano: number,
  anchoMaximo: number
): string[] {
  const texto =
    textoSeguro(valor);

  const resultado:
    string[] =
      [];

  const lineas =
    texto.split('\n');

  for (
    const linea of lineas
  ) {
    resultado.push(
      ...dividirLinea(
        linea,
        fuente,
        tamano,
        anchoMaximo
      )
    );
  }

  return (
    resultado.length > 0
      ? resultado
      : ['-']
  );
}

/* -------------------------------------------------------------------------- */
/* Formatos                                                                    */
/* -------------------------------------------------------------------------- */

// Formateadores puros reutilizables. Las fuentes siguen perteneciendo a cada PDF.
const formatoNumeroPdf = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const formatoMontoPdf = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const formatoFechaHoraPdf = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

function formatearNumero(
  valor: number
): string {
  return formatoNumeroPdf.format(valor);
}

function formatearPorcentaje(
  valor: number
): string {
  return `${formatearNumero(valor)}%`;
}

function formatearFechaDate(
  valor: string
): string {
  const [
    ano,
    mes,
    dia,
  ] =
    valor.split('-');

  if (
    !ano ||
    !mes ||
    !dia
  ) {
    return textoSeguro(valor);
  }

  return `${dia}-${mes}-${ano}`;
}

function formatearFechaHora(
  valor: string
): string {
  const fecha =
    new Date(valor);

  if (
    Number.isNaN(
      fecha.getTime()
    )
  ) {
    return textoSeguro(valor);
  }

  return formatoFechaHoraPdf.format(fecha);
}

function formatearMonto(
  valor: number
): string {
  return formatoMontoPdf.format(valor);
}

/* -------------------------------------------------------------------------- */
/* Página                                                                      */
/* -------------------------------------------------------------------------- */

function crearPagina(
  documento: PDFDocument
): PDFPage {
  return documento.addPage(
    PageSizes.A4
  );
}

function anchoContenido(
  pagina: PDFPage
): number {
  return (
    pagina.getWidth() -
    MARGEN_X * 2
  );
}

function dibujarCabeceraPagina(
  contexto: ContextoPdf
) {
  dibujarIdentidad(contexto.pagina, contexto.fuentes, contexto.logo);
  contexto.y = contexto.pagina.getHeight() - MARGEN_SUPERIOR;
}

function nuevaPagina(
  contexto: ContextoPdf
) {
  contexto.pagina =
    crearPagina(
      contexto.documento
    );

  dibujarCabeceraPagina(
    contexto
  );
}

function asegurarEspacio(
  contexto: ContextoPdf,
  alturaNecesaria: number
) {
  if (
    contexto.y -
      alturaNecesaria <
    MARGEN_INFERIOR
  ) {
    nuevaPagina(
      contexto
    );
  }
}

function espacio(
  contexto: ContextoPdf,
  cantidad = 8
) {
  contexto.y -=
    cantidad;
}

/* -------------------------------------------------------------------------- */
/* Elementos de texto                                                         */
/* -------------------------------------------------------------------------- */

function dibujarTituloPrincipal(
  contexto: ContextoPdf,
  titulo: string
) {
  const lineas = dividirTexto(titulo, contexto.fuentes.negrita, TAMANO_TITULO, anchoContenido(contexto.pagina));
  asegurarEspacio(contexto, lineas.length * 24 + 12);
  for (const linea of lineas) {
    dibujarTexto(contexto.pagina, linea, {
      x: MARGEN_X, y: contexto.y, size: TAMANO_TITULO,
      font: contexto.fuentes.negrita, color: COLOR_TITULO,
    });
    contexto.y -= 24;
  }
  contexto.y -= 8;
}

function dibujarSubtitulo(
  contexto: ContextoPdf,
  titulo: string
) {
  asegurarEspacio(
    contexto,
    32
  );

  dibujarTexto(contexto.pagina,
    textoSeguro(titulo),
    {
      x: MARGEN_X,
      y: contexto.y,
      size: TAMANO_SUBTITULO,
      font:
        contexto
          .fuentes
          .negrita,
      color: COLOR_TITULO,
    }
  );

  contexto.y -= 18;

  contexto.pagina.drawLine({
    start: {
      x: MARGEN_X,
      y: contexto.y + 6,
    },

    end: {
      x:
        contexto
          .pagina
          .getWidth() -
        MARGEN_X,

      y: contexto.y + 6,
    },

    thickness: 0.5,
    color: COLOR_LINEA,
  });

  contexto.y -= 4;
}

function dibujarParrafo(
  contexto: ContextoPdf,
  texto: unknown,
  opciones?: {
    negrita?: boolean;
    tamano?: number;
    color?: ReturnType<typeof rgb>;
    sangria?: number;
  }
) {
  const tamano =
    opciones?.tamano ??
    TAMANO_TEXTO;

  const fuente =
    opciones?.negrita
      ? contexto
          .fuentes
          .negrita
      : contexto
          .fuentes
          .normal;

  const sangria =
    opciones?.sangria ??
    0;

  const ancho =
    anchoContenido(
      contexto.pagina
    ) -
    sangria;

  const lineas =
    dividirTexto(
      texto,
      fuente,
      tamano,
      ancho
    );

  for (
    const linea of lineas
  ) {
    asegurarEspacio(
      contexto,
      ALTURA_LINEA
    );

    dibujarTexto(contexto.pagina,
      linea,
      {
        x:
          MARGEN_X +
          sangria,

        y: contexto.y,
        size: tamano,
        font: fuente,

        color:
          opciones?.color ??
          COLOR_TEXTO,
      }
    );

    contexto.y -=
      ALTURA_LINEA;
  }
}

function dibujarEtiquetaValor(
  contexto: ContextoPdf,
  etiqueta: string,
  valor: unknown
) {
  asegurarEspacio(
    contexto,
    ALTURA_LINEA
  );

  const etiquetaSegura =
    textoSeguro(
      `${etiqueta}:`
    );

  dibujarTexto(contexto.pagina,
    etiquetaSegura,
    {
      x: MARGEN_X,
      y: contexto.y,
      size: TAMANO_TEXTO,
      font:
        contexto
          .fuentes
          .negrita,
      color: COLOR_TEXTO,
    }
  );

  const anchoEtiqueta =
    contexto
      .fuentes
      .negrita
      .widthOfTextAtSize(
        etiquetaSegura,
        TAMANO_TEXTO
      );

  const xValor =
    MARGEN_X +
    anchoEtiqueta +
    5;

  const anchoValor =
    contexto
      .pagina
      .getWidth() -
    MARGEN_X -
    xValor;

  const lineas =
    dividirTexto(
      valor,
      contexto
        .fuentes
        .normal,
      TAMANO_TEXTO,
      anchoValor
    );

  for (
    let indice = 0;
    indice <
    lineas.length;
    indice++
  ) {
    if (
      indice > 0
    ) {
      asegurarEspacio(
        contexto,
        ALTURA_LINEA
      );
    }

    dibujarTexto(contexto.pagina,
      lineas[indice] ??
        '-',
      {
        x:
          indice === 0
            ? xValor
            : MARGEN_X,

        y: contexto.y,
        size: TAMANO_TEXTO,

        font:
          contexto
            .fuentes
            .normal,

        color: COLOR_TEXTO,
      }
    );

    contexto.y -=
      ALTURA_LINEA;
  }
}

/* -------------------------------------------------------------------------- */
/* Resumen                                                                     */
/* -------------------------------------------------------------------------- */

function dibujarResumen(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    'Resumen general'
  );

  const resumen = [
    [
      'Organizaciones',
      reporte
        .organizaciones
        .total,
    ],

    [
      'Beneficiarios atendidos',
      reporte
        .organizaciones
        .totalBeneficiarios,
    ],

    [
      'Planes',
      reporte
        .planes
        .total,
    ],

    [
      'Avance promedio',
      formatearPorcentaje(
        reporte
          .planes
          .avancePromedio
      ),
    ],

    [
      'Acciones',
      reporte
        .acciones
        .total,
    ],

    [
      'Compromisos',
      reporte
        .compromisos
        .total,
    ],

    [
      'Donaciones',
      reporte
        .donaciones
        .total,
    ],

    [
      'Indicadores',
      reporte
        .indicadores
        .total,
    ],
  ] as const;

  for (
    const [
      etiqueta,
      valor,
    ] of resumen
  ) {
    dibujarEtiquetaValor(
      contexto,
      etiqueta,
      typeof valor ===
        'number'
        ? formatearNumero(
            valor
          )
        : valor
    );
  }

  espacio(
    contexto,
    8
  );
}

/* -------------------------------------------------------------------------- */
/* Tabla                                                                       */
/* -------------------------------------------------------------------------- */

function dibujarCabeceraTabla(
  contexto: ContextoPdf,
  columnas:
    readonly ColumnaTabla[]
) {
  const alto = ALTURA_CABECERA_TABLA;

  asegurarEspacio(
    contexto,
    alto + SEPARACION_CABECERA_TABLA + ALTURA_LINEA_TABLA + 6
  );

  const yBase =
    contexto.y -
    alto +
    7;

  contexto.pagina.drawRectangle({
    x: MARGEN_X,

    y:
      contexto.y -
      alto,

    width:
      anchoContenido(
        contexto.pagina
      ),

    height: alto,
    color: COLOR_FONDO_CABECERA,
  });

  let x =
    MARGEN_X + 3;

  for (
    const columna of columnas
  ) {
    dibujarTexto(contexto.pagina,
      textoSeguro(
        columna.titulo
      ),
      {
        x,
        y: yBase,
        size:
          TAMANO_TABLA_CABECERA,

        font:
          contexto
            .fuentes
            .negrita,

        color: COLOR_TEXTO,
      }
    );

    x +=
      columna.ancho;
  }

  contexto.y -= alto + SEPARACION_CABECERA_TABLA;
}

function lineasCelda(
  valor: unknown,
  columna: ColumnaTabla,
  fuente: PDFFont
): string[] {
  return dividirTexto(
    valor,
    fuente,
    TAMANO_TABLA,
    Math.max(
      columna.ancho -
        6,
      12
    )
  );
}

function dibujarFilaTabla(
  contexto: ContextoPdf,
  columnas:
    readonly ColumnaTabla[],
  fila: FilaTabla,
  volverADibujarCabecera:
    () => void
) {
  const celdas =
    columnas.map(
      (
        columna,
        indice
      ) =>
        lineasCelda(
          fila[indice] ??
            '-',
          columna,
          contexto
            .fuentes
            .normal
        )
    );

  const maxLineas =
    Math.max(
      1,
      ...celdas.map(
        (lineas) =>
          lineas.length
      )
    );

  // Una fila puede ocupar varias hojas: partir por líneas, conservar columnas
  // y volver a dibujar la cabecera antes de cada continuación.
  let desde = 0;
  while (desde < maxLineas) {
    const alturaPendiente = (maxLineas - desde) * ALTURA_LINEA_TABLA + 6;
    const alturaPagina = contexto.pagina.getHeight() - MARGEN_SUPERIOR - ALTURA_CABECERA_TABLA - SEPARACION_CABECERA_TABLA - MARGEN_INFERIOR;
    if (contexto.y - 16 < MARGEN_INFERIOR ||
        (desde === 0 && alturaPendiente <= alturaPagina && contexto.y - alturaPendiente < MARGEN_INFERIOR)) {
      nuevaPagina(contexto);
      volverADibujarCabecera();
    }
    const capacidad = Math.max(1, Math.floor((contexto.y - MARGEN_INFERIOR - 6) / ALTURA_LINEA_TABLA));
    const cantidad = Math.min(capacidad, maxLineas - desde);
    let x = MARGEN_X + 3;
    columnas.forEach((columna, indiceColumna) => {
      const lineas = celdas[indiceColumna] ?? [];
      for (let i = 0; i < cantidad; i++) {
        const linea = lineas[desde + i];
        if (linea === undefined) continue;
        const xTexto = columna.alinear === 'derecha'
          ? x + columna.ancho - contexto.fuentes.normal.widthOfTextAtSize(linea, TAMANO_TABLA) - 6 : x;
        dibujarTexto(contexto.pagina, linea, {
          x: xTexto, y: contexto.y - 3 - i * ALTURA_LINEA_TABLA,
          size: TAMANO_TABLA, font: contexto.fuentes.normal, color: COLOR_TEXTO,
        });
      }
      x += columna.ancho;
    });
    contexto.y -= cantidad * ALTURA_LINEA_TABLA + 6;
    contexto.pagina.drawLine({
      start: { x: MARGEN_X, y: contexto.y + 2 },
      end: { x: contexto.pagina.getWidth() - MARGEN_X, y: contexto.y + 2 },
      thickness: 0.35, color: COLOR_LINEA,
    });
    desde += cantidad;
    if (desde < maxLineas) {
      nuevaPagina(contexto);
      volverADibujarCabecera();
    }
  }
}

function dibujarTabla(
  contexto: ContextoPdf,
  columnas:
    readonly ColumnaTabla[],
  filas:
    readonly FilaTabla[]
) {
  // Mantener la cabecera junto a la primera fila si esta cabe completa en una hoja.
  const primeraFila = filas[0];
  const alturaPrimeraFila = primeraFila
    ? Math.max(1, ...columnas.map((columna, i) => lineasCelda(primeraFila[i], columna, contexto.fuentes.normal).length)) * ALTURA_LINEA_TABLA + 6
    : ALTURA_LINEA;
  const alturaFilaEnHoja = contexto.pagina.getHeight() - MARGEN_SUPERIOR - MARGEN_INFERIOR - ALTURA_CABECERA_TABLA - SEPARACION_CABECERA_TABLA;
  asegurarEspacio(contexto, ALTURA_CABECERA_TABLA + SEPARACION_CABECERA_TABLA +
    (alturaPrimeraFila <= alturaFilaEnHoja ? alturaPrimeraFila : ALTURA_LINEA_TABLA + 6));
  const volverADibujarCabecera =
    () => {
      dibujarCabeceraTabla(
        contexto,
        columnas
      );
    };

  volverADibujarCabecera();

  if (
    filas.length === 0
  ) {
    espacio(
      contexto,
      4
    );

    dibujarParrafo(
      contexto,
      'No hay registros para los filtros seleccionados.',
      {
        color:
          COLOR_SECUNDARIO,
      }
    );

    return;
  }

  for (
    const fila of filas
  ) {
    dibujarFilaTabla(
      contexto,
      columnas,
      fila,
      volverADibujarCabecera
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Organizaciones                                                              */
/* -------------------------------------------------------------------------- */

function filasOrganizaciones(
  items:
    readonly OrganizacionReporteItem[]
): FilaTabla[] {
  return items.map(
    (item) => [
      textoSeguro(
        item.nombre
      ),

      humanizar(
        item.tipo
      ),

      textoSeguro(
        `${item.region}, ${item.comuna}`
      ),

      formatearNumero(
        item.beneficiariosAtendidos
      ),

      humanizar(
        item.estado
      ),
    ]
  );
}

function dibujarOrganizaciones(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    `Organizaciones (${reporte.organizaciones.total})`
  );

  dibujarEtiquetaValor(
    contexto,
    'Beneficiarios atendidos',
    formatearNumero(
      reporte
        .organizaciones
        .totalBeneficiarios
    )
  );

  espacio(
    contexto,
    5
  );

  const ancho =
    anchoContenido(
      contexto.pagina
    );

  dibujarTabla(
    contexto,
    [
      {
        titulo:
          'Organización',

        ancho:
          ancho * 0.27,
      },

      {
        titulo:
          'Tipo',

        ancho:
          ancho * 0.21,
      },

      {
        titulo:
          'Ubicación',

        ancho:
          ancho * 0.25,
      },

      {
        titulo:
          'Benef.',

        ancho:
          ancho * 0.12,

        alinear:
          'derecha',
      },

      {
        titulo:
          'Estado',

        ancho:
          ancho * 0.15,
      },
    ],
    filasOrganizaciones(
      reporte
        .organizaciones
        .items
    )
  );

  espacio(
    contexto,
    12
  );
}

/* -------------------------------------------------------------------------- */
/* Planes                                                                      */
/* -------------------------------------------------------------------------- */

function filasPlanes(
  items:
    readonly PlanReporteItem[]
): FilaTabla[] {
  return items.map(
    (item) => [
      textoSeguro(
        item.nombre
      ),

      textoSeguro(
        item.organizacionNombre
      ),

      textoSeguro(
        item.programaNombre
      ),

      `${formatearFechaDate(
        item.fechaInicio
      )}\n${formatearFechaDate(
        item.fechaTermino
      )}`,

      formatearPorcentaje(
        item.avance
      ),

      `${item.accionesCumplidas}/${item.totalAcciones}`,
    ]
  );
}

function dibujarPlanes(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    `Planes (${reporte.planes.total})`
  );

  dibujarParrafo(
    contexto,
    `Activos: ${reporte.planes.activos} | Históricos: ${reporte.planes.historicos} | Avance promedio: ${formatearPorcentaje(
      reporte
        .planes
        .avancePromedio
    )}`
  );

  espacio(
    contexto,
    5
  );

  const ancho =
    anchoContenido(
      contexto.pagina
    );

  dibujarTabla(
    contexto,
    [
      {
        titulo:
          'Plan',

        ancho:
          ancho * 0.20,
      },

      {
        titulo:
          'Organización',

        ancho:
          ancho * 0.21,
      },

      {
        titulo:
          'Programa',

        ancho:
          ancho * 0.19,
      },

      {
        titulo:
          'Fechas',

        ancho:
          ancho * 0.16,
      },

      {
        titulo:
          'Avance',

        ancho:
          ancho * 0.12,

        alinear:
          'derecha',
      },

      {
        titulo:
          'Acciones',

        ancho:
          ancho * 0.12,

        alinear:
          'derecha',
      },
    ],
    filasPlanes(
      reporte
        .planes
        .items
    )
  );

  espacio(
    contexto,
    12
  );
}

/* -------------------------------------------------------------------------- */
/* Acciones                                                                    */
/* -------------------------------------------------------------------------- */

function filasAcciones(
  items:
    readonly AccionReporteItem[]
): FilaTabla[] {
  return items.map(
    (item) => [
      textoSeguro(
        item.nombre
      ),

      textoSeguro(
        item.planNombre
      ),

      humanizar(
        item.estado
      ),

      `${formatearFechaDate(
        item.fechaInicio
      )}\n${formatearFechaDate(
        item.fechaTermino
      )}`,

      textoSeguro(
        item.lineaAccionNombre ??
        'Sin línea'
      ),

      textoSeguro(
        item.motivoCancelacion ??
        '-'
      ),
    ]
  );
}

function dibujarAcciones(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    `Acciones (${reporte.acciones.total})`
  );

  dibujarParrafo(
    contexto,
    `Cumplidas: ${reporte.acciones.cumplidas} | En desarrollo: ${reporte.acciones.enDesarrollo} | No iniciadas: ${reporte.acciones.noIniciadas} | Canceladas: ${reporte.acciones.canceladas}`
  );

  espacio(
    contexto,
    5
  );

  const ancho =
    anchoContenido(
      contexto.pagina
    );

  dibujarTabla(
    contexto,
    [
      {
        titulo:
          'Acción',

        ancho:
          ancho * 0.21,
      },

      {
        titulo:
          'Plan',

        ancho:
          ancho * 0.18,
      },

      {
        titulo:
          'Estado',

        ancho:
          ancho * 0.14,
      },

      {
        titulo:
          'Fechas',

        ancho:
          ancho * 0.15,
      },

      {
        titulo:
          'Línea',

        ancho:
          ancho * 0.14,
      },

      {
        titulo:
          'Motivo',

        ancho:
          ancho * 0.18,
      },
    ],
    filasAcciones(
      reporte
        .acciones
        .items
    )
  );

  espacio(
    contexto,
    12
  );
}

/* -------------------------------------------------------------------------- */
/* Compromisos                                                                 */
/* -------------------------------------------------------------------------- */

function filasCompromisos(
  items:
    readonly CompromisoReporteItem[]
): FilaTabla[] {
  return items.map(
    (item) => [
      textoSeguro(
        item.descripcion
      ),

      textoSeguro(
        item.responsable
      ),

      formatearFechaDate(
        item.fechaLimite
      ),

      humanizar(
        item.estado
      ),
    ]
  );
}

function dibujarCompromisos(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    `Compromisos (${reporte.compromisos.total})`
  );

  dibujarParrafo(
    contexto,
    `Cumplidos: ${reporte.compromisos.cumplidos} | Pendientes: ${reporte.compromisos.pendientes} | Cumplimiento: ${formatearPorcentaje(
      reporte
        .compromisos
        .porcentajeCumplimiento
    )}`
  );

  espacio(
    contexto,
    5
  );

  const ancho =
    anchoContenido(
      contexto.pagina
    );

  dibujarTabla(
    contexto,
    [
      {
        titulo:
          'Compromiso',

        ancho:
          ancho * 0.43,
      },

      {
        titulo:
          'Responsable',

        ancho:
          ancho * 0.25,
      },

      {
        titulo:
          'Fecha límite',

        ancho:
          ancho * 0.17,
      },

      {
        titulo:
          'Estado',

        ancho:
          ancho * 0.15,
      },
    ],
    filasCompromisos(
      reporte
        .compromisos
        .items
    )
  );

  espacio(
    contexto,
    12
  );
}

/* -------------------------------------------------------------------------- */
/* Donaciones                                                                  */
/* -------------------------------------------------------------------------- */

function filasDonaciones(
  items:
    readonly DonacionReporteItem[]
): FilaTabla[] {
  return items.map(
    (item) => [
      textoSeguro(
        item.donante
      ),

      humanizar(
        item.tipo
      ),

      humanizar(
        item.estado
      ),

      formatearFechaDate(
        item.fecha
      ),

      textoSeguro(
        item.descripcion
      ),

      `${formatearNumero(
        item.cantidad
      )} ${textoSeguro(
        item.unidad
      )}`,

      item.valorEstimado ===
      null
        ? '-'
        : `${formatearMonto(
            item.valorEstimado
          )} ${textoSeguro(
            item.moneda
          )}`,
    ]
  );
}

function dibujarDonaciones(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    `Donaciones (${reporte.donaciones.total})`
  );

  for (const grupo of agruparValorizaciones(reporte.donaciones.items)) {
    dibujarParrafo(contexto, `Valorización ${grupo.moneda ?? 'Sin moneda'}: ${grupo.total === null ? 'Sin valor estimado' : formatearMonto(grupo.total)} · Pendientes: ${grupo.sinValor}`);
  }

  dibujarParrafo(
    contexto,
    `Por estado - Comprometidas: ${
      reporte
        .donaciones
        .porEstado
        .comprometida
    }, Recibidas: ${
      reporte
        .donaciones
        .porEstado
        .recibida
    }, Entregadas: ${
      reporte
        .donaciones
        .porEstado
        .entregada
    }, Cerradas: ${
      reporte
        .donaciones
        .porEstado
        .cerrada
    }`
  );

  espacio(
    contexto,
    5
  );

  const ancho =
    anchoContenido(
      contexto.pagina
    );

  dibujarTabla(
    contexto,
    [
      {
        titulo:
          'Donante',

        ancho:
          ancho * 0.17,
      },

      {
        titulo:
          'Tipo',

        ancho:
          ancho * 0.11,
      },

      {
        titulo:
          'Estado',

        ancho:
          ancho * 0.12,
      },

      {
        titulo:
          'Fecha',

        ancho:
          ancho * 0.12,
      },

      {
        titulo:
          'Descripción',

        ancho:
          ancho * 0.20,
      },

      {
        titulo:
          'Cantidad',

        ancho:
          ancho * 0.13,
      },

      {
        titulo:
          'Valor',

        ancho:
          ancho * 0.15,

        alinear:
          'derecha',
      },
    ],
    filasDonaciones(
      reporte
        .donaciones
        .items
    )
  );

  espacio(
    contexto,
    12
  );
}

/* -------------------------------------------------------------------------- */
/* Indicadores                                                                 */
/* -------------------------------------------------------------------------- */

function filasIndicadores(
  items:
    readonly IndicadorReporteItem[]
): FilaTabla[] {
  return items.map(
    (item) => [
      textoSeguro(
        item.nombre
      ),

      textoSeguro(
        item.unidad
      ),

      formatearNumero(
        item.metaTotal
      ),

      item.resultadoTotal ===
      null
        ? 'Pendiente'
        : formatearNumero(
            item.resultadoTotal
          ),

      item.tienePendientes
        ? 'Sí'
        : 'No',
    ]
  );
}

function dibujarIndicadores(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarSubtitulo(
    contexto,
    `Indicadores (${reporte.indicadores.total})`
  );

  const ancho =
    anchoContenido(
      contexto.pagina
    );

  dibujarTabla(
    contexto,
    [
      {
        titulo:
          'Indicador',

        ancho:
          ancho * 0.34,
      },

      {
        titulo:
          'Unidad',

        ancho:
          ancho * 0.18,
      },

      {
        titulo:
          'Meta',

        ancho:
          ancho * 0.16,

        alinear:
          'derecha',
      },

      {
        titulo:
          'Resultado',

        ancho:
          ancho * 0.18,

        alinear:
          'derecha',
      },

      {
        titulo:
          'Pendientes',

        ancho:
          ancho * 0.14,
      },
    ],
    filasIndicadores(
      reporte
        .indicadores
        .items
    )
  );
}

/* -------------------------------------------------------------------------- */
/* Portada                                                                     */
/* -------------------------------------------------------------------------- */

function dibujarPortada(
  contexto: ContextoPdf,
  reporte: ReporteCompilado
) {
  dibujarTituloPrincipal(
    contexto,
    TITULO_DOCUMENTO
  );

  dibujarParrafo(
    contexto,
    'Consolidado institucional generado desde el contrato compilado de Reportes.',
    {
      color:
        COLOR_SECUNDARIO,
    }
  );

  espacio(
    contexto,
    10
  );

  dibujarEtiquetaValor(
    contexto,
    'Período',
    `${formatearFechaDate(
      reporte
        .filtros
        .fechaInicio
    )} al ${formatearFechaDate(
      reporte
        .filtros
        .fechaTermino
    )}`
  );

  dibujarEtiquetaValor(
    contexto,
    'Generado',
    formatearFechaHora(
      reporte.generadoEn
    )
  );

  if (
    reporte
      .filtros
      .paisId
  ) {
    dibujarEtiquetaValor(
      contexto,
      'Filtro de país',
      'Aplicado'
    );
  }

  if (
    reporte
      .filtros
      .organizacionId
  ) {
    dibujarEtiquetaValor(
      contexto,
      'Filtro de organización',
      'Aplicado'
    );
  }

  if (
    reporte
      .filtros
      .programaId
  ) {
    dibujarEtiquetaValor(
      contexto,
      'Filtro de programa',
      'Aplicado'
    );
  }

  if (
    reporte
      .filtros
      .indicadoresIds &&
    reporte
      .filtros
      .indicadoresIds
      .length > 0
  ) {
    dibujarEtiquetaValor(
      contexto,
      'Indicadores seleccionados',
      reporte
        .filtros
        .indicadoresIds
        .length
    );
  }

  espacio(
    contexto,
    14
  );

  dibujarResumen(
    contexto,
    reporte
  );
}

/* -------------------------------------------------------------------------- */
/* Pie de página                                                               */
/* -------------------------------------------------------------------------- */

function dibujarPiesPagina(
  documento: PDFDocument,
  fuentes: FuentesPdf
) {
  const paginas =
    documento.getPages();

  for (
    let indice = 0;
    indice <
    paginas.length;
    indice++
  ) {
    const pagina =
      paginas[indice];

    if (
      !pagina
    ) {
      continue;
    }

    const texto =
      `Página ${indice + 1} de ${paginas.length}`;

    const anchoTexto =
      fuentes
        .normal
        .widthOfTextAtSize(
          texto,
          TAMANO_TEXTO_PEQUENO
        );

    pagina.drawLine({
      start: {
        x: MARGEN_X,
        y: 32,
      },

      end: {
        x:
          pagina.getWidth() -
          MARGEN_X,

        y: 32,
      },

      thickness: 0.4,
      color: COLOR_LINEA,
    });

    dibujarTexto(pagina,
      texto,
      {
        x:
          pagina.getWidth() -
          MARGEN_X -
          anchoTexto,

        y: 20,

        size:
          TAMANO_TEXTO_PEQUENO,

        font:
          fuentes.normal,

        color:
          COLOR_SECUNDARIO,
      }
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Generador                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Genera un PDF real completamente en memoria.
 *
 * No consulta Supabase, no utiliza navegador, Puppeteer, Chromium,
 * filesystem, archivos temporales ni rutas locales.
 *
 * La salida Uint8Array puede enviarse directamente desde Astro SSR/Vercel.
 */
export async function generarPdfReporte(
  entrada: ReporteCompilado
): Promise<Uint8Array> {
  validarReporteCompilado(
    entrada
  );

  try {
    const documento =
      await PDFDocument.create();

    const { fuentes, logo } = await incrustarIdentidad(documento);

    const fechaGeneracion =
      new Date(
        entrada.generadoEn
      );

    documento.setTitle(
      TITULO_DOCUMENTO
    );

    documento.setAuthor(
      'Fundación Gestionar Esperanzas'
    );

    documento.setSubject(
      'Reporte institucional consolidado'
    );

    documento.setCreator(
      'Sistema de Gestión Interna'
    );

    documento.setProducer(
      'pdf-lib'
    );

    documento.setKeywords([
      'reporte',
      'fundacion',
      'gestion',
      'organizaciones',
      'planes',
      'acciones',
      'compromisos',
      'donaciones',
      'indicadores',
    ]);

    documento.setCreationDate(
      fechaGeneracion
    );

    documento.setModificationDate(
      fechaGeneracion
    );

    const pagina =
      crearPagina(
        documento
      );

    const contexto:
      ContextoPdf = {
        documento,
        fuentes,
        logo,
        pagina,
        y: 0,
      };

    dibujarCabeceraPagina(
      contexto
    );

    dibujarPortada(
      contexto,
      entrada
    );

    dibujarOrganizaciones(
      contexto,
      entrada
    );

    dibujarPlanes(
      contexto,
      entrada
    );

    dibujarAcciones(
      contexto,
      entrada
    );

    dibujarCompromisos(
      contexto,
      entrada
    );

    dibujarDonaciones(
      contexto,
      entrada
    );

    dibujarIndicadores(
      contexto,
      entrada
    );

    dibujarPiesPagina(
      documento,
      fuentes
    );

    const bytes =
      await documento.save();

    if (
      bytes.length < 100
    ) {
      throw new ErrorGeneracionPdf(
        'GENERACION_FALLIDA',
        'El generador produjo un documento PDF vacío o incompleto'
      );
    }

    return bytes;
  } catch (
    error
  ) {
    if (
      error instanceof
      ErrorGeneracionPdf
    ) {
      throw error;
    }

    throw new ErrorGeneracionPdf(
      'GENERACION_FALLIDA',
      'No fue posible generar el documento PDF',
      error
    );
  }

}

/* -------------------------------------------------------------------------- */
/* Generador de PDF para reportes externos (RF91)                              */
/* -------------------------------------------------------------------------- */

/**
 * Genera un PDF exclusivamente con cifras agregadas para terceros.
 *
 * No recibe el ReporteCompilado ni dibuja registros individuales.
 * La estructura ReporteExterno no incluye listas de personas,
 * identificadores de registros ni descripciones privadas.
 */
export async function generarPdfReporteExterno(
  entrada: ReporteExterno,
): Promise<Uint8Array> {
  try {
    if (!entrada || typeof entrada !== 'object') {
      throw new ErrorGeneracionPdf(
        'DATOS_INVALIDOS',
        'El reporte externo no es válido.',
      );
    }

    if (
      !entrada.periodo ||
      !Number.isFinite(
        Date.parse(entrada.generadoEn),
      ) ||
      !Number.isFinite(
        Date.parse(`${entrada.periodo.fechaInicio}T00:00:00Z`),
      ) ||
      !Number.isFinite(
        Date.parse(`${entrada.periodo.fechaTermino}T00:00:00Z`),
      ) ||
      entrada.periodo.fechaTermino <
        entrada.periodo.fechaInicio
    ) {
      throw new ErrorGeneracionPdf(
        'DATOS_INVALIDOS',
        'El periodo del reporte externo no es válido.',
      );
    }

    exigirReporteExternoConDatos(entrada);

    if (!Array.isArray(entrada.donaciones.porMoneda)) throw new ErrorGeneracionPdf('DATOS_INVALIDOS', 'Valorizaciones por moneda inválidas');
    for (const grupo of entrada.donaciones.porMoneda) {
      if (grupo.moneda !== null && !/^[A-Z]{3}$/.test(grupo.moneda)) throw new ErrorGeneracionPdf('DATOS_INVALIDOS', 'Moneda inválida');
      exigirNumeroONullNoNegativo(grupo.total, 'donaciones.porMoneda.total');
      exigirEnteroNoNegativo(grupo.conValor, 'donaciones.porMoneda.conValor');
      exigirEnteroNoNegativo(grupo.sinValor, 'donaciones.porMoneda.sinValor');
    }
    if (!Array.isArray(entrada.indicadores.porUnidad)) {
      throw new ErrorGeneracionPdf('DATOS_INVALIDOS', 'Falta el desglose de indicadores por unidad.');
    }
    for (const grupo of entrada.indicadores.porUnidad) {
      exigirObjeto(grupo, 'indicadores.porUnidad');
      exigirTexto(grupo.unidad, 'indicadores.porUnidad.unidad');
      exigirNumeroNoNegativo(grupo.metaTotal, 'indicadores.porUnidad.metaTotal');
      exigirNumeroONullNoNegativo(grupo.resultadoTotal, 'indicadores.porUnidad.resultadoTotal');
      exigirEnteroNoNegativo(grupo.conResultado, 'indicadores.porUnidad.conResultado');
      exigirEnteroNoNegativo(grupo.sinResultado, 'indicadores.porUnidad.sinResultado');
    }

    const valores = [
      entrada.organizaciones.total,
      entrada.organizaciones.totalBeneficiarios,
      entrada.planes.total,
      entrada.planes.activos,
      entrada.planes.historicos,
      entrada.planes.avancePromedio,
      entrada.acciones.total,
      entrada.acciones.cumplidas,
      entrada.acciones.enDesarrollo,
      entrada.acciones.noIniciadas,
      entrada.acciones.canceladas,
      entrada.compromisos.total,
      entrada.compromisos.cumplidos,
      entrada.compromisos.pendientes,
      entrada.compromisos.porcentajeCumplimiento,
      entrada.donaciones.total,
      entrada.indicadores.total,
      entrada.indicadores.conResultado,
      entrada.indicadores.pendientes,
      ...Object.values(entrada.donaciones.porEstado),
      ...Object.values(entrada.donaciones.porTipo),
    ];

    if (
      valores.some(
        (valor) =>
          typeof valor !== 'number' ||
          !Number.isFinite(valor) ||
          valor < 0,
      )
    ) {
      throw new ErrorGeneracionPdf(
        'DATOS_INVALIDOS',
        'El reporte contiene cifras inválidas.',
      );
    }

    if (
      entrada.planes.avancePromedio > 100 ||
      entrada.compromisos.porcentajeCumplimiento > 100
    ) {
      throw new ErrorGeneracionPdf(
        'DATOS_INVALIDOS',
        'El reporte contiene porcentajes fuera del rango válido.',
      );
    }

    const documento = await PDFDocument.create();

    const { fuentes, logo } = await incrustarIdentidad(documento);

    const fechaGeneracion = new Date(
      entrada.generadoEn,
    );

    documento.setTitle(
      plantilla.titulos.externo,
    );

    documento.setAuthor(
      'Fundación Gestionar Esperanzas',
    );

    documento.setSubject(
      'Reporte agregado para donantes y organismos externos',
    );

    documento.setCreator(
      'Sistema de Gestión Institucional',
    );

    documento.setProducer('pdf-lib');

    documento.setCreationDate(fechaGeneracion);
    documento.setModificationDate(fechaGeneracion);

    const anchoPagina = PageSizes.A4[0];
    const altoPagina = PageSizes.A4[1];
    const margen = MARGEN_X;
    const anchoTexto = anchoPagina - margen * 2;
    const altoPie = MARGEN_INFERIOR;

    let pagina: PDFPage = documento.addPage(PageSizes.A4);
    let y = altoPagina - MARGEN_SUPERIOR;

    function dibujarCabecera(): void {
      dibujarIdentidad(pagina, fuentes, logo);
      y = altoPagina - MARGEN_SUPERIOR;
    }

    function nuevaPagina(): void {
      pagina = documento.addPage(PageSizes.A4);
      y = altoPagina - MARGEN_SUPERIOR;
      dibujarCabecera();
    }

    function asegurarEspacio(altura: number): void {
      if (y - altura < altoPie) {
        nuevaPagina();
      }
    }

    function escribirLinea(
      texto: string,
      opciones?: {
        negrita?: boolean;
        tamano?: number;
        espacioAntes?: number;
      },
    ): void {
      const tamano = opciones?.tamano ?? 10;
      const font = opciones?.negrita
        ? fuentes.negrita
        : fuentes.normal;

      y -= opciones?.espacioAntes ?? 0;

      for (const linea of dividirTexto(texto, font, tamano, anchoTexto)) {
        asegurarEspacio(16);
        dibujarTexto(pagina, linea, {
          x: margen, y, size: tamano, font,
          color: opciones?.negrita ? COLOR_TITULO : COLOR_TEXTO,
        });
        y -= Math.max(16, tamano + 5);
      }
    }

    function escribirSeccion(titulo: string): void {
      asegurarEspacio(36);
      escribirLinea(titulo, {
        negrita: true,
        tamano: 12,
        espacioAntes: 8,
      });
    }

    function escribirCifra(
      etiqueta: string,
      valor: number,
    ): void {
      escribirLinea(`${etiqueta}: ${valor}`);
    }

    dibujarCabecera();

    escribirLinea('REPORTE INSTITUCIONAL AGREGADO', {
      negrita: true,
      tamano: 17,
      espacioAntes: 4,
    });

    escribirLinea('Reporte destinado a donantes y organismos externos.', {
      tamano: 10,
    });

    escribirLinea(
      `Periodo: ${entrada.periodo.fechaInicio} al ${entrada.periodo.fechaTermino}`,
    );

    escribirLinea(
      `Generado: ${fechaGeneracion.toLocaleDateString('es-CL', {
        timeZone: 'UTC',
      })}`,
    );

    escribirSeccion('Organizaciones y beneficiarios');

    escribirCifra(
      'Organizaciones',
      entrada.organizaciones.total,
    );

    escribirCifra(
      'Beneficiarios atendidos',
      entrada.organizaciones.totalBeneficiarios,
    );

    escribirSeccion('Planes');

    escribirCifra('Total de planes', entrada.planes.total);
    escribirCifra('Planes activos', entrada.planes.activos);
    escribirCifra('Planes históricos', entrada.planes.historicos);

    escribirLinea(
      `Avance promedio: ${entrada.planes.avancePromedio}%`,
    );

    escribirSeccion('Acciones');

    escribirCifra('Total de acciones', entrada.acciones.total);
    escribirCifra('Acciones cumplidas', entrada.acciones.cumplidas);
    escribirCifra('Acciones en desarrollo', entrada.acciones.enDesarrollo);
    escribirCifra('Acciones no iniciadas', entrada.acciones.noIniciadas);
    escribirCifra('Acciones canceladas', entrada.acciones.canceladas);

    escribirSeccion('Compromisos');

    escribirCifra('Total de compromisos', entrada.compromisos.total);
    escribirCifra('Compromisos cumplidos', entrada.compromisos.cumplidos);
    escribirCifra('Compromisos pendientes', entrada.compromisos.pendientes);

    escribirLinea(
      `Porcentaje de cumplimiento: ${entrada.compromisos.porcentajeCumplimiento}%`,
    );

    escribirSeccion('Donaciones y recursos');

    escribirCifra('Total de donaciones', entrada.donaciones.total);

    for (const grupo of entrada.donaciones.porMoneda) {
      escribirLinea(`Valorización ${grupo.moneda ?? 'Sin moneda'}: ${grupo.total === null ? 'Sin valor estimado' : formatearMonto(grupo.total)} · Pendientes: ${grupo.sinValor}`);
    }

    escribirLinea('Distribución por estado:', {
      negrita: true,
      espacioAntes: 4,
    });

    for (const estado of [
      'comprometida',
      'recibida',
      'entregada',
      'cerrada',
    ]) {
      escribirCifra(
        estado,
        entrada.donaciones.porEstado[estado] ?? 0,
      );
    }

    escribirLinea('Distribución por tipo:', {
      negrita: true,
      espacioAntes: 4,
    });

    for (const tipo of [
      'dinero',
      'producto',
      'servicio',
      'insumos',
      'otro',
    ]) {
      escribirCifra(
        tipo,
        entrada.donaciones.porTipo[tipo] ?? 0,
      );
    }

    escribirSeccion('Indicadores y resultados');

    escribirCifra(
      'Total de indicadores',
      entrada.indicadores.total,
    );

    escribirCifra(
      'Indicadores con resultado',
      entrada.indicadores.conResultado,
    );

    escribirCifra(
      'Indicadores pendientes',
      entrada.indicadores.pendientes,
    );

    // Magnitudes heterogéneas nunca se suman: cada unidad conserva su grupo.
    for (const grupo of entrada.indicadores.porUnidad) {
      asegurarEspacio(84);
      escribirLinea(`Unidad: ${grupo.unidad}`, { negrita: true, espacioAntes: 4 });
      escribirCifra('Meta total', grupo.metaTotal);
      escribirLinea(`Resultado total: ${grupo.resultadoTotal === null ? 'Sin resultado' : formatearNumero(grupo.resultadoTotal)}`);
      escribirCifra('Indicadores con resultado', grupo.conResultado);
      escribirCifra('Indicadores sin resultado', grupo.sinResultado);
    }

    dibujarPiesPagina(documento, fuentes);

    const bytes = await documento.save();

    if (bytes.length < 100) {
      throw new Error(
        'El generador produjo un PDF externo vacío o incompleto.',
      );
    }

    return bytes;
  } catch (error) {
    if (
      error instanceof ErrorGeneracionPdf ||
      error instanceof ErrorReporteExterno
    ) {
      throw error;
    }

    throw new ErrorGeneracionPdf(
      'GENERACION_FALLIDA',
      'No fue posible generar el PDF externo.',
      error,
    );
  }
}

/**
 * Alias corto para consumidores del generador.
 */
export const generarPdf =
  generarPdfReporte;
