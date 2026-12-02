import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BOTON_SECUNDARIO } from './estilos';

interface Props {
  /** Texto del botón que abre el diálogo. */
  accion: string;
  /** Encabezado del diálogo; también lo anuncia el lector de pantalla. */
  titulo: string;
  claseDisparador?: string;
  children: ReactNode;
}

/**
 * Diálogo modal del sistema de diseño.
 *
 * Aporte original de la Pareja 3, incorporado al sistema de diseño en la
 * Fase 1. Reemplaza al `<details>` que usaban las pantallas de
 * administración: `showModal()` del elemento `<dialog>` atrapa el foco,
 * cierra con Escape y deja inerte el resto de la página, que es lo que
 * RNF5 pide de un formulario superpuesto. Un `<details>` no hace nada de
 * eso y deja el formulario alcanzable con el tabulador por detrás.
 *
 * El botón de apertura y el de cierre respetan el área táctil de 48 px
 * (RNF11).
 */
export default function DialogoEdicion({ accion, titulo, claseDisparador = '', children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const [listo, setListo] = useState(false);

  useEffect(() => setListo(true), []);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={!listo}
        onClick={() => dialogo.current?.showModal()}
        className={`${BOTON_SECUNDARIO} ${claseDisparador}`}
      >
        {accion}
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby={tituloId}
        className="m-auto max-h-[calc(100vh-2rem)] w-[min(64rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-slate-300 bg-white p-0 text-slate-900 shadow-[0_24px_70px_rgba(37,28,66,0.20)] backdrop:bg-slate-950/35"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-[#fbfbfd] px-5 py-4">
          <h2 id={tituloId} className="text-lg font-semibold">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            className="touch-target rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            Cerrar
          </button>
        </div>

        <div className="p-5">{children}</div>
      </dialog>
    </>
  );
}
