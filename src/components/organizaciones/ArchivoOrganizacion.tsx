import { useState } from 'react';
import { actions } from 'astro:actions';
import Aviso from '@/components/ui/Aviso';
import Boton from '@/components/ui/Boton';
import DialogoEdicion from '@/components/ui/DialogoEdicion';

interface Props {
  id: string;
  nombre: string;
  historica: boolean;
}

/**
 * Archivar o reactivar una Organizacion, previa confirmacion (RF26, HU10).
 *
 * Archivar la saca de los listados activos y del conteo, conservando todo su
 * historial; reactivarla la devuelve. Ninguna de las dos borra nada (RNF26).
 */
export default function ArchivoOrganizacion({ id, nombre, historica }: Props) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmar() {
    setEnviando(true);
    setError(null);
    const { error: fallo } = historica
      ? await actions.organizaciones.reactivar({ id })
      : await actions.organizaciones.archivar({ id });
    setEnviando(false);
    if (fallo) {
      setError(fallo.message);
      return;
    }
    window.location.reload();
  }

  return (
    <DialogoEdicion
      accion={historica ? 'Reactivar' : 'Archivar'}
      titulo={historica ? `Reactivar ${nombre}` : `Archivar ${nombre}`}
    >
      <div className="space-y-4">
        <p className="text-texto">
          {historica
            ? 'Vuelve a figurar entre las organizaciones activas y se puede editar de nuevo.'
            : 'Deja de figurar entre las activas y del conteo del panel. Conserva sus planes, acciones, actas, compromisos, indicadores, evidencias y donaciones, y se puede reactivar después.'}
        </p>
        {error && <Aviso tipo="error" mensaje={error} />}
        <Boton variante={historica ? 'primario' : 'peligro'} cargando={enviando} onClick={confirmar}>
          {historica ? 'Sí, reactivar' : 'Sí, archivar'}
        </Boton>
      </div>
    </DialogoEdicion>
  );
}
