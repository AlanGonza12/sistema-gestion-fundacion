import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'primario' | 'secundario' | 'peligro';
  cargando?: boolean;
  children: ReactNode;
}

export default function Boton({ 
  variante = 'primario', 
  cargando = false, 
  children, 
  disabled, 
  className = '', 
  ...props 
}: BotonProps) {
  const base = 'touch-target inline-flex items-center justify-center rounded-md px-4 py-2 text-sm md:text-base font-semibold transition disabled:opacity-60 disabled:cursor-not-allowed';
  
  const estilos = {
    primario: 'bg-marca-primario text-texto-invertido hover:bg-marca-primario-hover border border-transparent',
    secundario: 'bg-transparent text-texto border border-borde hover:border-texto',
    peligro: 'bg-transparent text-urgencia-rojo border border-urgencia-rojo hover:bg-urgencia-rojo-fondo'
  };

  return (
    <button 
      {...props}
      disabled={disabled || cargando} 
      className={`${base} ${estilos[variante]} ${className}`}
      aria-busy={cargando}
    >
      {cargando ? 'Cargando…' : children}
    </button>
  );
}