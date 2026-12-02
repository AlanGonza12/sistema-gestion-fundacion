import { useState } from 'react';
import { actions } from 'astro:actions';
import type { Pais } from '@/modules/paises/schemas';
import { BOTON_PRIMARIO, INPUT, MENSAJE_ERROR, MENSAJE_OK, type EstadoEnvio } from '@/components/ui/estilos';

interface Props {
  pais: Pais;
}

/** Modificacion de pais (RF04). El codigo ISO no se edita: identifica al pais. */
export default function FormModificarPais({ pais }: Props) {
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEstado('loading');
    setMensaje('');

    const { error } = await actions.paises.modificar(new FormData(event.currentTarget));

    if (error) {
      setEstado('error');
      setMensaje(error.message);
      return;
    }

    setEstado('success');
    setMensaje('Cambios guardados.');
  }

  return (
    <form onSubmit={handleSubmit} className="admin-formulario space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-6 shadow-sm">
      <h3 className="text-base font-semibold text-slate-800">
        Modificar {pais.nombre} <span className="font-mono text-sm text-slate-500">({pais.codigo})</span>
      </h3>

      <input type="hidden" name="id" value={pais.id} />

      <label className="block">
        <span className="text-sm font-medium text-slate-700">Nombre</span>
        <input name="nombre" type="text" defaultValue={pais.nombre} required minLength={2} className={INPUT} />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-slate-700">Código telefónico</span>
        <input
          name="codigoTelefonico"
          type="text"
          defaultValue={pais.codigo_telefonico}
          required
          pattern="\+\d{1,4}"
          className={INPUT}
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-slate-700">Zona horaria (IANA)</span>
        <input name="zonaHoraria" type="text" defaultValue={pais.zona_horaria} required className={INPUT} />
      </label>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button type="submit" disabled={estado === 'loading'} className={BOTON_PRIMARIO}>
          {estado === 'loading' ? 'Guardando…' : 'Guardar cambios'}
        </button>
        {mensaje && <span className={estado === 'success' ? MENSAJE_OK : MENSAJE_ERROR}>{mensaje}</span>}
      </div>
    </form>
  );
}
