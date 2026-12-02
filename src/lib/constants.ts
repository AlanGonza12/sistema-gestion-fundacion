/**
 * Constantes transversales del sistema.
 *
 * Documento de referencia: REQUERIMIENTOS FINAL.docx (25 HU, 99 RF, 44 RNF).
 * Cada bloque cita el requerimiento que lo origina. Si un valor cambia en el
 * documento, se cambia aqui y en ningun otro lugar del codigo.
 */

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */

/**
 * Los cuatro roles del sistema. Cada usuario posee exactamente uno.
 *
 * El Visitante no tiene cuenta: designa a quien navega el sitio publico
 * sin identificarse. Se declara aqui porque la matriz de visibilidad
 * (src/modules/visibilidad) lo trata como un rol mas.
 */
export const ROLES = {
  ADMINISTRADOR: 'administrador',
  COORDINADOR: 'coordinador',
  INVITADO: 'invitado',
  VISITANTE: 'visitante',
} as const;

export type Rol = (typeof ROLES)[keyof typeof ROLES];

/** Roles que corresponden a una cuenta interna de FGE. */
export const ROLES_INTERNOS: readonly Rol[] = [ROLES.ADMINISTRADOR, ROLES.COORDINADOR];

/* ------------------------------------------------------------------ */
/* Paises y estructura territorial                                     */
/* ------------------------------------------------------------------ */

/** Paises habilitados en la instalacion inicial (RF04). */
export const PAISES_INICIALES = [
  { codigo: 'CL', nombre: 'Chile', codigoTelefonico: '+56', zonaHoraria: 'America/Santiago' },
  { codigo: 'AR', nombre: 'Argentina', codigoTelefonico: '+54', zonaHoraria: 'America/Argentina/Buenos_Aires' },
  { codigo: 'UY', nombre: 'Uruguay', codigoTelefonico: '+598', zonaHoraria: 'America/Montevideo' },
] as const;

/**
 * Zona horaria por pais (RNF30).
 *
 * Se usa para presentar timestamps de auditoria y para resolver el corte de
 * las 23:59 que cierra una cobertura temporal (RF07). NO se usa para calcular
 * vencimientos: las fechas limite son DATE sin hora, ver urgencia.ts.
 */
export const ZONAS_HORARIAS: Record<string, string> = Object.fromEntries(
  PAISES_INICIALES.map((p) => [p.codigo, p.zonaHoraria])
);

/* ------------------------------------------------------------------ */
/* Programas Institucionales                                           */
/* ------------------------------------------------------------------ */

/**
 * Los seis Programas confirmados por FGE (RF71).
 *
 * Se cargan como datos en la migracion inicial, no como enum de PostgreSQL:
 * el documento exige que modificar el listado no requiera cambios de codigo.
 * Esta constante alimenta el seed, nada mas.
 */
export const PROGRAMAS_INICIALES = [
  'Programa de Formalización',
  'Espacios con Valor',
  'Referentes al Frente',
  'Una vuelta +',
  'Voluntariado Corporativo «Una hora para salvar al mundo»',
  'Donación de Recursos a Organizaciones Comunitarias',
] as const;

/** Estado de un Programa Institucional (RF14, RF15). */
export const ESTADOS_PROGRAMA = {
  ACTIVO: 'activo',
  CERRADO: 'cerrado',
} as const;

export type EstadoPrograma = (typeof ESTADOS_PROGRAMA)[keyof typeof ESTADOS_PROGRAMA];

/* ------------------------------------------------------------------ */
/* Organizaciones                                                      */
/* ------------------------------------------------------------------ */

/** Categorias iniciales de Organizacion (RF24). */
export const TIPOS_ORGANIZACION = {
  COMEDOR_MERENDERO: 'comedor_solidario_merendero',
  CENTRO_COMUNITARIO: 'centro_comunitario',
  EMPRENDIMIENTO_UV: 'emprendimiento_uv_mas',
  OTRA: 'otra',
} as const;

export type TipoOrganizacion = (typeof TIPOS_ORGANIZACION)[keyof typeof TIPOS_ORGANIZACION];

/** Estado de acompanamiento de una Organizacion (RF26). */
export const ESTADOS_ORGANIZACION = {
  ACTIVA: 'activa',
  HISTORICA: 'historica',
} as const;

export type EstadoOrganizacion = (typeof ESTADOS_ORGANIZACION)[keyof typeof ESTADOS_ORGANIZACION];

/**
 * Titular de un dato de contacto (RF22).
 *
 * El documento exige distinguir de quien es cada telefono y cada correo.
 * Guardar solo el numero fue una observacion explicita en la revision.
 */
export const TITULARES_CONTACTO = {
  PERSONA_RESPONSABLE: 'persona_responsable',
  REPRESENTANTE_LEGAL: 'representante_legal',
  ORGANIZACION: 'organizacion',
} as const;

export type TitularContacto = (typeof TITULARES_CONTACTO)[keyof typeof TITULARES_CONTACTO];

/** Tipo de linea telefonica (RF22). */
export const TIPOS_TELEFONO = {
  FIJO: 'fijo',
  MOVIL: 'movil',
} as const;

export type TipoTelefono = (typeof TIPOS_TELEFONO)[keyof typeof TIPOS_TELEFONO];

/* ------------------------------------------------------------------ */
/* Diagnostico                                                         */
/* ------------------------------------------------------------------ */

/**
 * Periodicidad obligatoria del indicador de raciones (RF28).
 *
 * "Racion" es una porcion individual de alimento preparado entregada a una
 * persona en una jornada. Sin periodicidad el numero no significa nada, que
 * fue la observacion de los profesores.
 */
export const PERIODICIDADES = {
  DIARIA: 'diaria',
  SEMANAL: 'semanal',
  MENSUAL: 'mensual',
} as const;

export type Periodicidad = (typeof PERIODICIDADES)[keyof typeof PERIODICIDADES];

/** Limites de texto del diagnostico (HU11). */
export const LIMITES_TEXTO = {
  DIAGNOSTICO_CAMPO: 500,
  DIAGNOSTICO_OBSERVACIONES: 1000,
  TIPO_ORGANIZACION_OTRA: 50,
} as const;

/* ------------------------------------------------------------------ */
/* Expediente legal                                                    */
/* ------------------------------------------------------------------ */

/** Situacion juridica de la Organizacion (RF29). */
export const PERSONALIDAD_JURIDICA = {
  SI: 'si',
  NO: 'no',
  EN_PROCESO: 'en_proceso',
} as const;

export type PersonalidadJuridica =
  (typeof PERSONALIDAD_JURIDICA)[keyof typeof PERSONALIDAD_JURIDICA];

/**
 * Estado de cada documento requerido (RF31, RF32).
 *
 * CARGADO no lo asigna la persona: se deriva de la existencia del archivo.
 */
export const ESTADOS_DOCUMENTO = {
  PENDIENTE: 'pendiente',
  NO_APLICA: 'no_aplica',
  CARGADO: 'cargado',
} as const;

export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[keyof typeof ESTADOS_DOCUMENTO];

/* ------------------------------------------------------------------ */
/* Acciones: estado y urgencia son ejes INDEPENDIENTES                 */
/* ------------------------------------------------------------------ */

/**
 * Estados asignables de una Accion (RF38).
 *
 * Son cuatro. "Atrasada" fue eliminada del documento: mezclaba el eje que
 * asigna la persona con el que calcula el sistema, y permitia marcar como
 * atrasada una accion que vence dentro de un mes. Su reemplazo es la
 * condicion Vencida, derivada de la fecha (RF80) y no almacenada.
 */
export const ESTADOS_ACCION = {
  NO_INICIADA: 'no_iniciada',
  EN_DESARROLLO: 'en_desarrollo',
  CANCELADA: 'cancelada',
  CUMPLIDA: 'cumplida',
} as const;

export type EstadoAccion = (typeof ESTADOS_ACCION)[keyof typeof ESTADOS_ACCION];

/** Estados en los que una Accion ya no admite seguimiento de vencimiento. */
export const ESTADOS_ACCION_TERMINALES: readonly EstadoAccion[] = [
  ESTADOS_ACCION.CUMPLIDA,
  ESTADOS_ACCION.CANCELADA,
];

/**
 * Nivel de urgencia (RF57-RF59, RF90).
 *
 * Calculado en cada consulta a partir de la fecha de termino. Nunca se
 * almacena ni se edita: RF59 lo declara valor calculado.
 */
export const URGENCIA = {
  VERDE: 'verde',
  AMARILLO: 'amarillo',
  ROJO: 'rojo',
} as const;

export type Urgencia = (typeof URGENCIA)[keyof typeof URGENCIA];

/** Amarillo cuando restan 15 dias o menos (RF58). */
export const DIAS_ALERTA_AMARILLO = 15;

/** Rojo cuando restan 5 dias o menos (RF59). */
export const DIAS_ALERTA_ROJO = 5;

/* ------------------------------------------------------------------ */
/* Compromisos                                                         */
/* ------------------------------------------------------------------ */

/**
 * Estados de un Compromiso (RF44). Son dos.
 *
 * "Vencido" NO es un estado: es un destacado visual sobre un compromiso
 * Pendiente cuya fecha limite paso (RF82). El estado solo cambia cuando la
 * persona lo marca como cumplido.
 */
export const ESTADOS_COMPROMISO = {
  PENDIENTE: 'pendiente',
  CUMPLIDO: 'cumplido',
} as const;

export type EstadoCompromiso = (typeof ESTADOS_COMPROMISO)[keyof typeof ESTADOS_COMPROMISO];

/* ------------------------------------------------------------------ */
/* Indicadores                                                         */
/* ------------------------------------------------------------------ */

/**
 * Catalogo estandarizado (RF49).
 *
 * RF85 exige que la definicion y la unidad sean identicas en los tres
 * paises: por eso el catalogo es cerrado y se declara en el codigo.
 */
export const INDICADORES = {
  BENEFICIARIOS: 'numero_beneficiarios',
  PARTICIPANTES: 'numero_participantes',
  CAPACITACIONES: 'numero_capacitaciones',
  RACIONES: 'numero_raciones',
  ACCIONES_EJECUTADAS: 'acciones_ejecutadas',
} as const;

export type Indicador = (typeof INDICADORES)[keyof typeof INDICADORES];

/** Unidad de medida de cada indicador del catalogo (RF85). */
export const UNIDADES_INDICADOR: Record<Indicador, string> = {
  [INDICADORES.BENEFICIARIOS]: 'personas',
  [INDICADORES.PARTICIPANTES]: 'personas',
  [INDICADORES.CAPACITACIONES]: 'capacitaciones',
  [INDICADORES.RACIONES]: 'raciones',
  [INDICADORES.ACCIONES_EJECUTADAS]: 'acciones',
};

/* ------------------------------------------------------------------ */
/* Donaciones                                                          */
/* ------------------------------------------------------------------ */

/** Clasificacion de una Donacion (RF53). */
export const TIPOS_DONACION = {
  DINERO: 'dinero',
  PRODUCTO: 'producto',
  SERVICIO: 'servicio',
  INSUMOS: 'insumos',
  OTRO: 'otro',
} as const;

export type TipoDonacion = (typeof TIPOS_DONACION)[keyof typeof TIPOS_DONACION];

/** Ciclo de vida de una Donacion (RF55). */
export const ESTADOS_DONACION = {
  COMPROMETIDA: 'comprometida',
  RECIBIDA: 'recibida',
  ENTREGADA: 'entregada',
  CERRADA: 'cerrada',
} as const;

export type EstadoDonacion = (typeof ESTADOS_DONACION)[keyof typeof ESTADOS_DONACION];

/* ------------------------------------------------------------------ */
/* Cotizacion (modulo externo)                                         */
/* ------------------------------------------------------------------ */

/**
 * Ciclo de vida de una solicitud de cotizacion (RF100).
 *
 * La solicitud NO nace dentro de la plataforma: la envia una persona externa
 * desde el sitio publico (RF86) y entra aqui para que el Coordinador del pais
 * la gestione. El modulo se alimenta del sistema de gestion pero no forma
 * parte de el (RF88, RF102).
 *
 * RF101 acota su alcance: sin pasarela de pago, sin calculo de despacho y sin
 * seguimiento de pedidos.
 */
export const ESTADOS_COTIZACION = {
  SOLICITADA: 'solicitada',
  EN_GESTION: 'en_gestion',
  COTIZADA: 'cotizada',
  CERRADA: 'cerrada',
  RECHAZADA: 'rechazada',
} as const;

export type EstadoCotizacion = (typeof ESTADOS_COTIZACION)[keyof typeof ESTADOS_COTIZACION];

/* ------------------------------------------------------------------ */
/* Coberturas temporales                                               */
/* ------------------------------------------------------------------ */

/** Situacion de una cobertura temporal (RF06, RF07, RF66). */
export const ESTADOS_COBERTURA = {
  VIGENTE: 'vigente',
  EXTENDIDA: 'extendida',
  REVOCADA: 'revocada',
  CADUCADA: 'caducada',
} as const;

export type EstadoCobertura = (typeof ESTADOS_COBERTURA)[keyof typeof ESTADOS_COBERTURA];

/* ------------------------------------------------------------------ */
/* Acceso de Invitado                                                  */
/* ------------------------------------------------------------------ */

/** Ciclo de una solicitud de acceso de Invitado (RF09, RF10, RF69). */
export const ESTADOS_SOLICITUD_INVITADO = {
  PENDIENTE: 'pendiente',
  APROBADA: 'aprobada',
  RECHAZADA: 'rechazada',
  REVOCADA: 'revocada',
} as const;

export type EstadoSolicitudInvitado =
  (typeof ESTADOS_SOLICITUD_INVITADO)[keyof typeof ESTADOS_SOLICITUD_INVITADO];

/* ------------------------------------------------------------------ */
/* Seguridad y sesiones                                                */
/* ------------------------------------------------------------------ */

/** Vigencia del enlace de acceso del Invitado, desde su primer uso (RF10, RNF6). */
export const HORAS_SESION_INVITADO = 24;

/** Vigencia del enlace de restablecimiento de contrasena (RF02). */
export const MINUTOS_ENLACE_PASSWORD = 30;

/** Cierre de sesion por inactividad (RNF23). */
export const MINUTOS_INACTIVIDAD = 30;

/** Vigencia de una URL firmada hacia un documento con datos personales (RNF39). */
export const MINUTOS_ENLACE_FIRMADO = 5;

/** Bloqueo por intentos fallidos de autenticacion (RNF4). */
export const INTENTOS_FALLIDOS_MAX = 3;
export const MINUTOS_BLOQUEO = 15;

/* ------------------------------------------------------------------ */
/* Archivos                                                            */
/* ------------------------------------------------------------------ */

/**
 * Limites de archivo (RNF18, RNF19, RNF36, RF30).
 *
 * La imagen y el video se comprimen EN EL DISPOSITIVO antes de enviarse
 * (RNF19, RNF37): Vercel limita el cuerpo de una peticion serverless a
 * ~4,5 MB, de modo que una imagen de 10 MB no puede pasar por el servidor.
 */
export const LIMITES_ARCHIVO = {
  IMAGEN_MAX_BYTES: 10 * 1024 * 1024,
  VIDEO_MAX_BYTES: 50 * 1024 * 1024,
  DOCUMENTO_LEGAL_MAX_BYTES: 10 * 1024 * 1024,
  IMAGEN_MAX_LADO_PX: 2000,
  IMAGEN_OBJETIVO_BYTES: 600 * 1024,
} as const;

/** Formatos aceptados por tipo de adjunto (HU03, HU12, HU18). */
export const FORMATOS_ACEPTADOS = {
  IMAGEN_PROGRAMA: ['image/jpeg', 'image/png', 'image/webp'],
  DOCUMENTO_LEGAL: ['application/pdf'],
} as const;

/* ------------------------------------------------------------------ */
/* Interfaz                                                            */
/* ------------------------------------------------------------------ */

/** Lado minimo de un componente tactil, en pixeles (RNF11). */
export const TOQUE_MIN_PX = 48;

/** Ancho bajo el cual los formularios pasan a una sola columna (RNF9). */
export const ANCHO_UNA_COLUMNA_PX = 768;

/** Intervalo de autoguardado del borrador local en terreno (RNF20). */
export const SEGUNDOS_AUTOGUARDADO = 30;
