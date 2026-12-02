import Boton from './Boton';

interface Props {
  mensaje: string;
  onRecargar?: () => void;
}

/**
 * Componente visual para manejar los conflictos de edición simultánea (RNF22).
 * Le indica a la persona que sus cambios colisionaron con los de otro Coordinador
 * y le ofrece recargar para ver la versión más reciente sin romper la base de datos.
 */
export default function AlertaConflicto({ mensaje, onRecargar }: Props) {
  function recargar() {
    if (onRecargar) onRecargar();
    else window.location.reload();
  }

  return (
    <div role="alert" className="flex flex-col gap-3 rounded-md border border-urgencia-amarillo bg-urgencia-amarillo-fondo p-4 text-urgencia-amarillo shadow-sm">
      <div className="flex items-start gap-3">
        <svg className="size-6 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <div>
          <h3 className="font-bold text-sm">Conflicto de edición</h3>
          <p className="text-sm font-medium mt-1">{mensaje}</p>
        </div>
      </div>
      <div className="flex justify-end">
        <Boton 
          variante="secundario" 
          onClick={recargar} 
          type="button" 
          className="bg-white border-urgencia-amarillo text-urgencia-amarillo hover:bg-urgencia-amarillo/10"
        >
          Recargar página
        </Boton>
      </div>
    </div>
  );
}