import type { HTMLAttributes } from 'react';

export interface EtiquetaProps extends HTMLAttributes<HTMLSpanElement> {
  texto: string;
  variante?: 'verde' | 'amarillo' | 'rojo' | 'neutro' | 'primario';
}

export default function Etiqueta({ texto, variante = 'neutro', className = '', ...props }: EtiquetaProps) {
  const estilos = {
    verde: 'bg-urgencia-verde-fondo text-urgencia-verde border border-transparent',
    amarillo: 'bg-urgencia-amarillo-fondo text-urgencia-amarillo border border-transparent',
    rojo: 'bg-urgencia-rojo-fondo text-urgencia-rojo border border-transparent',
    neutro: 'bg-fondo border border-borde text-texto-secundario',
    primario: 'bg-marca-primario-suave text-marca-primario border border-transparent',
  };

  return (
    <span 
      {...props}
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${estilos[variante]} ${className}`}
    >
      {texto}
    </span>
  );
}