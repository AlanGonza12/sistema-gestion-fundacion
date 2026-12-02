import { useId, useState, type TextareaHTMLAttributes } from 'react';

export interface AreaTextoProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  maxLength: number;
}

export default function AreaTexto({ 
  label, 
  error, 
  maxLength, 
  className = '', 
  required, 
  value, 
  defaultValue, 
  onChange, 
  ...props 
}: AreaTextoProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const errorId = `${id}-error`;
  
  const [largo, setLargo] = useState(() => {
    if (typeof value === 'string') return value.length;
    if (typeof defaultValue === 'string') return defaultValue.length;
    return 0;
  });

  const manejarCambio = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setLargo(e.target.value.length);
    if (onChange) onChange(e);
  };

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`}>
      <div className="flex justify-between items-end">
        <label htmlFor={id} className="text-sm font-semibold text-texto">
          {label} {required && <span aria-hidden="true" className="text-urgencia-rojo">*</span>}
        </label>
        <span className={`text-xs ${largo >= maxLength ? 'text-urgencia-rojo font-medium' : 'text-texto-secundario'}`}>
          {largo}/{maxLength}
        </span>
      </div>
      <textarea
        {...props}
        id={id}
        required={required}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChange={manejarCambio}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={`touch-target w-full rounded-md border bg-superficie px-3 py-2 text-base text-texto outline-none transition focus:border-marca-primario focus:ring-1 focus:ring-marca-primario resize-y min-h-[5rem] disabled:bg-fondo disabled:text-texto-secundario ${
          error ? 'border-urgencia-rojo' : 'border-borde'
        }`}
      />
      {error && <p id={errorId} className="text-sm font-medium text-urgencia-rojo" role="alert">{error}</p>}
    </div>
  );
}