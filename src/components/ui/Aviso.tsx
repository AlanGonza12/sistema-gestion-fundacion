import type { HTMLAttributes } from 'react';

export interface AvisoProps extends HTMLAttributes<HTMLDivElement> {
  mensaje: string;
  titulo?: string;
  tipo?: 'info' | 'exito' | 'advertencia' | 'error';
}

// Solo el error interrumpe al lector de pantalla (role="alert"); un aviso
// informativo presente al cargar la pagina se anuncia sin interrumpir.
export default function Aviso({ mensaje, titulo, tipo = 'info', className = '', ...props }: AvisoProps) {
  const estilos = {
    info: 'border-marca-primario bg-marca-primario-suave text-marca-secundario',
    exito: 'border-urgencia-verde bg-urgencia-verde-fondo text-urgencia-verde',
    advertencia: 'border-urgencia-amarillo bg-urgencia-amarillo-fondo text-urgencia-amarillo',
    error: 'border-urgencia-rojo bg-urgencia-rojo-fondo text-urgencia-rojo',
  };

  return (
    <div {...props} className={`border-l-4 p-4 rounded-r-md ${estilos[tipo]} ${className}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {titulo && <h3 className="text-sm font-bold mb-1">{titulo}</h3>}
      <p className="text-sm font-medium">{mensaje}</p>
    </div>
  );
}