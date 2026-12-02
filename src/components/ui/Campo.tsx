import { useId, type InputHTMLAttributes } from 'react';

export interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  ayuda?: string;
}

export default function Campo({ label, error, ayuda, className = '', required, ...props }: CampoProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const errorId = `${id}-error`;
  const ayudaId = `${id}-ayuda`;
  
  const ariaDescribedBy = error ? errorId : (ayuda ? ayudaId : undefined);

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-texto">
        {label} {required && <span aria-hidden="true" className="text-urgencia-rojo">*</span>}
      </label>
      <input
        {...props}
        id={id}
        required={required}
        aria-invalid={!!error}
        aria-describedby={ariaDescribedBy}
        className={`touch-target w-full rounded-md border bg-superficie px-3 text-base text-texto outline-none transition focus:border-marca-primario focus:ring-1 focus:ring-marca-primario disabled:bg-fondo disabled:text-texto-secundario ${
          error ? 'border-urgencia-rojo' : 'border-borde'
        }`}
      />
      {error && <p id={errorId} className="text-sm font-medium text-urgencia-rojo" role="alert">{error}</p>}
      {!error && ayuda && <p id={ayudaId} className="text-sm text-texto-secundario">{ayuda}</p>}
    </div>
  );
}