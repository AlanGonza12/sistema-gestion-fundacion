import { useId, type SelectHTMLAttributes } from 'react';

export interface Opcion {
  valor: string;
  etiqueta: string;
}

export interface SelectorProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  opciones: Opcion[];
  placeholder?: string;
  error?: string;
}

export default function Selector({ 
  label, 
  opciones, 
  placeholder = 'Seleccione una opción', 
  error, 
  className = '', 
  required, 
  ...props 
}: SelectorProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const errorId = `${id}-error`;
  const vacio = opciones.length === 0;

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-texto">
        {label} {required && <span aria-hidden="true" className="text-urgencia-rojo">*</span>}
      </label>
      <select
        {...props}
        id={id}
        required={required}
        disabled={props.disabled || vacio}
        // Sin valor inicial queda en el placeholder: el navegador si no elegiria
        // la primera opcion y el formulario la enviaria sin que nadie la escogiera.
        {...(props.value === undefined ? { defaultValue: props.defaultValue ?? '' } : {})}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={`touch-target w-full rounded-md border bg-superficie px-3 text-base text-texto outline-none transition focus:border-marca-primario focus:ring-1 focus:ring-marca-primario disabled:bg-fondo disabled:text-texto-secundario ${
          error ? 'border-urgencia-rojo' : 'border-borde'
        }`}
      >
        <option value="" disabled>
          {vacio ? 'No hay opciones disponibles' : placeholder}
        </option>
        {opciones.map((opt) => (
          <option key={opt.valor} value={opt.valor}>{opt.etiqueta}</option>
        ))}
      </select>
      {error && <p id={errorId} className="text-sm font-medium text-urgencia-rojo" role="alert">{error}</p>}
    </div>
  );
}