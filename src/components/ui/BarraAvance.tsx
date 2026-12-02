import { useId, type ProgressHTMLAttributes } from 'react';

export interface BarraAvanceProps extends ProgressHTMLAttributes<HTMLProgressElement> {
  porcentaje: number;
}

export default function BarraAvance({ porcentaje, className = '', ...props }: BarraAvanceProps) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  // Redondeado: el avance de RF79 es una division y puede dar 33,333...
  const valor = Math.round(Math.max(0, Math.min(100, porcentaje)));

  return (
    <div className={`flex flex-col gap-1 w-full ${className}`}>
      <div className="flex justify-between items-center text-xs font-semibold text-texto-secundario">
        <label htmlFor={id}>Avance</label>
        <span>{valor}%</span>
      </div>
      <progress 
        {...props}
        id={id}
        value={valor} 
        max="100" 
        className="h-2 w-full overflow-hidden rounded-full border border-borde bg-fondo [&::-webkit-progress-bar]:bg-fondo [&::-webkit-progress-value]:bg-marca-primario [&::-moz-progress-bar]:bg-marca-primario"
        aria-label={props['aria-label'] || `Avance del plan: ${valor} por ciento`}
      />
    </div>
  );
}