import { useState } from 'react';
import { actions } from 'astro:actions';
import type { CoberturaTemporal } from '@/modules/coberturas-temporales/schemas';
import DialogoEdicion from '@/components/ui/DialogoEdicion';
import {
  BOTON_PELIGRO,
  BOTON_PRIMARIO,
  INPUT,
  MENSAJE_ERROR,
  MENSAJE_OK,
  type EstadoEnvio,
} from '@/components/ui/estilos';

interface Props {
  cobertura: Pick<CoberturaTemporal, 'id' | 'hasta'>;
  /** Solo una cobertura que aun rige se extiende o se revoca. */
  modificable: boolean;
}

/**
 * Extension y revocacion anticipada (RF66). Extender conserva el termino
 * anterior; revocar corta la cobertura desde ese instante. Ninguna de las
 * dos borra nada y ambas quedan auditadas por la base.
 */
export default function AccionesCobertura({ cobertura, modificable }: Props) {
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');

  if (!modificable) {
    return <span className="text-xs italic text-slate-400">—</span>;
  }

  async function extender(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEstado('loading');
    setMensaje('');

    const { error } = await actions.coberturas.extender(new FormData(event.currentTarget));

    if (error) {
      setEstado('error');
      setMensaje(error.message);
      return;
    }

    setEstado('success');
    setMensaje('Cobertura extendida.');
    window.location.reload();
  }

  async function revocar() {
    if (!confirm('¿Revocar esta cobertura ahora? El Coordinador dejará de poder escribir en ese país de inmediato.')) {
      return;
    }

    setEstado('loading');
    setMensaje('');

    const formData = new FormData();
    formData.append('id', cobertura.id);
    const { error } = await actions.coberturas.revocar(formData);

    if (error) {
      setEstado('error');
      setMensaje(error.message);
      return;
    }

    setEstado('success');
    setMensaje('Cobertura revocada.');
    window.location.reload();
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <DialogoEdicion accion="Extender" titulo="Extender cobertura temporal">
          <form onSubmit={extender} className="space-y-4">
            <input type="hidden" name="id" value={cobertura.id} />

            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                Nuevo término (posterior a {cobertura.hasta})
              </span>
              <input name="hasta" type="date" required min={cobertura.hasta} className={INPUT} />
              <span className="mt-1 block text-xs text-slate-500">
                El término actual queda registrado como fecha anterior (RF66).
              </span>
            </label>

            <button type="submit" disabled={estado === 'loading'} className={BOTON_PRIMARIO}>
              {estado === 'loading' ? 'Guardando…' : 'Confirmar extensión'}
            </button>
          </form>
        </DialogoEdicion>

        <button type="button" onClick={revocar} disabled={estado === 'loading'} className={BOTON_PELIGRO}>
          Revocar
        </button>
      </div>

      {mensaje && <p className={estado === 'success' ? MENSAJE_OK : MENSAJE_ERROR}>{mensaje}</p>}
    </div>
  );
}
