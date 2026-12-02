import { URGENCIA, type Urgencia } from '@/lib/constants';
import { etiquetaUrgencia } from '@/modules/acciones/urgencia';

/**
 * Indicador de urgencia de una Accion para el Dashboard y los listados de
 * seguimiento.
 *
 * Requerimientos: RF57, RF58, RF59, RF90 · RNF13, RNF34 · HU21.
 *
 * RNF13 exige que el nivel no dependa solo del color: cada nivel lleva su
 * etiqueta de texto (etiquetaUrgencia, o "Vencida" cuando ya pasó la fecha) y un
 * icono de forma distinta, de modo que se distingue tambien en escala de
 * grises o con daltonismo. El icono es decorativo (aria-hidden): el nombre
 * accesible lo da el texto visible, y asi el lector de pantalla no lo repite.
 *
 * El componente es solo presentacion. No calcula la urgencia: la recibe ya
 * calculada desde las consultas, que usan calcularUrgencia con la fecha local
 * del pais (RF59: la urgencia no se almacena). Tampoco recibe el estado de la
 * Accion, porque estado y urgencia son ejes independientes (RF90) y se pintan
 * como dos datos separados.
 */

export interface EstadoUrgenciaProps {
  urgencia: Urgencia;
  /**
   * Dias de calendario hasta la fecha de termino (diasRestantes de
   * acciones/urgencia.ts). Negativo si ya vencio. Se omite para Acciones
   * Cumplidas o Canceladas, donde el plazo deja de ser relevante (RF57).
   */
  diasRestantes?: number | null;
  className?: string;
  /** Distingue una fecha ya pasada de la urgencia roja de los próximos cinco días. */
  vencida?: boolean;
}

const ESTILOS: Record<Urgencia, string> = {
  [URGENCIA.VERDE]: 'bg-urgencia-verde-fondo text-urgencia-verde',
  [URGENCIA.AMARILLO]: 'bg-urgencia-amarillo-fondo text-urgencia-amarillo',
  [URGENCIA.ROJO]: 'bg-urgencia-rojo-fondo text-urgencia-rojo',
};

/**
 * Plazo en palabras. Se exporta para que tarjetas y listados usen el mismo
 * texto aunque no muestren el indicador completo.
 */
export function textoPlazo(dias: number): string {
  if (dias < -1) return `Vencida hace ${-dias} días`;
  if (dias === -1) return 'Vencida hace 1 día';
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  return `Vence en ${dias} días`;
}

function Icono({ urgencia }: { urgencia: Urgencia }) {
  // Circulo con visto, triangulo y octogono: tres siluetas reconocibles sin color.
  const comun = {
    'aria-hidden': true,
    focusable: false,
    viewBox: '0 0 16 16',
    className: 'h-4 w-4 shrink-0',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'data-icono': urgencia,
  };

  switch (urgencia) {
    case URGENCIA.VERDE:
      return (
        <svg {...comun}>
          <circle cx="8" cy="8" r="6.25" />
          <path d="M5.25 8.25l1.75 1.75 3.75-3.75" />
        </svg>
      );
    case URGENCIA.AMARILLO:
      return (
        <svg {...comun}>
          <path d="M8 1.75L14.5 13.5h-13z" />
          <path d="M8 6.25v3M8 11.25v.01" />
        </svg>
      );
    case URGENCIA.ROJO:
      return (
        <svg {...comun}>
          <path d="M5.4 1.75h5.2l3.65 3.65v5.2l-3.65 3.65H5.4L1.75 10.6V5.4z" />
          <path d="M8 4.75v3.75M8 11v.01" />
        </svg>
      );
  }
}

export default function EstadoUrgencia({ urgencia, diasRestantes, className = '', vencida = false }: EstadoUrgenciaProps) {
  // Un plazo negativo con urgencia verde solo ocurre en Acciones terminadas
  // (calcularUrgencia devuelve rojo para toda Accion vencida en curso). Se
  // oculta para no mostrar "Vencida" en una Accion Cumplida.
  const mostrarPlazo =
    typeof diasRestantes === 'number' && !(urgencia === URGENCIA.VERDE && diasRestantes < 0);
  const etiqueta = urgencia === URGENCIA.ROJO
    ? vencida || (typeof diasRestantes === 'number' && diasRestantes < 0) ? 'Vencida' : 'Vence pronto'
    : urgencia === URGENCIA.AMARILLO ? 'Próxima a vencer' : etiquetaUrgencia(urgencia);

  return (
    <span
      data-urgencia={urgencia}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${ESTILOS[urgencia]} ${className}`}
    >
      <Icono urgencia={urgencia} />
      <span>{etiqueta}</span>
      {mostrarPlazo && (
        <>
          <span aria-hidden="true">·</span>
          <span className="font-medium">{textoPlazo(diasRestantes)}</span>
        </>
      )}
    </span>
  );
}
