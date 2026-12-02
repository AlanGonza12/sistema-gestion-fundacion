import type { ReactNode, HTMLAttributes } from 'react';

export interface EstadoVacioProps extends HTMLAttributes<HTMLDivElement> {
  mensaje: string;
  accion?: ReactNode;
}

export default function EstadoVacio({ mensaje, accion, className = '', ...props }: EstadoVacioProps) {
  return (
    <div {...props} className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-borde bg-fondo p-8 text-center ${className}`}>
      <p className="text-sm font-medium text-texto-secundario">{mensaje}</p>
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}