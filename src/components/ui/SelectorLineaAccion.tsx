import { useId } from 'react';

/**
 * Selector opcional de la línea de acción de una Acción (RF103) · S3-T11.
 *
 * La línea es opcional: una Acción puede no corresponder a ninguna («Sin línea»).
 * Las líneas archivadas no se ofrecen para asignaciones nuevas, pero la que una
 * Acción ya tiene referenciada se conserva y se muestra como antecedente histórico.
 */
export type OpcionLinea = { id: string; nombre: string; archivada: boolean };

type Props = {
  lineas: OpcionLinea[];
  /** Línea que la Acción ya tiene referenciada, si existe. */
  actual?: string | null;
  name?: string;
  disabled?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
};

export default function SelectorLineaAccion({
  lineas,
  actual = null,
  name = 'lineaAccionId',
  disabled,
  onChange,
}: Props) {
  const id = useId();
  const ayudaId = `${id}-ayuda`;

  // Filtra las líneas activas o conserva la línea archivada solo si es la actual
  const visibles = lineas.filter((linea) => !linea.archivada || linea.id === actual);
  const esLineaActualArchivada = lineas.some((l) => l.id === actual && l.archivada);

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-texto">
        Línea de acción
      </label>

      <select
        id={id}
        name={name}
        defaultValue={actual ?? ''}
        disabled={disabled}
        onChange={onChange}
        aria-label="Selector de línea de acción"
        aria-describedby={ayudaId}
        className="touch-target w-full rounded-md border border-borde bg-superficie px-3 text-base text-texto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-primario disabled:bg-gray-100 disabled:cursor-not-allowed"
      >
        <option value="">Sin línea de acción</option>
        {visibles.map((linea) => (
          <option key={linea.id} value={linea.id}>
            {linea.nombre}
            {linea.archivada ? ' (histórica)' : ''}
          </option>
        ))}
      </select>

      <p id={ayudaId} className="text-xs text-texto-secundario">
        {esLineaActualArchivada ? (
          <span className="text-urgencia-amarillo font-medium">
            ⚠️ Esta acción tiene asignada una línea archivada (antecedente histórico). Puedes conservarla o cambiarla por una disponible.
          </span>
        ) : (
          'Opcional. Permite asociar una línea del Programa del Plan actual.'
        )}
      </p>
    </div>
  );
}
