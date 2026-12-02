import { useState } from 'react';
import { actions } from 'astro:actions';
import type { Usuario } from '@/modules/usuarios/schemas';
import type { Pais } from '@/modules/paises/schemas';
import { BOTON_PRIMARIO, INPUT, MENSAJE_ERROR, MENSAJE_OK, type EstadoEnvio } from '@/components/ui/estilos';

interface Props {
  usuario: Usuario;
  paises: Pick<Pais, 'id' | 'nombre'>[];
}

/** Modificacion de Coordinador (RF03): nombre y pais. El correo y el rol no se editan (RF68). */
export default function FormModificarCoordinador({ usuario, paises }: Props) {
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEstado('loading');
    setMensaje('');

    const { error } = await actions.usuarios.modificar(new FormData(event.currentTarget));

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
      <h3 className="text-base font-semibold text-slate-800">Modificar {usuario.nombre}</h3>

      <input type="hidden" name="id" value={usuario.id} />

      <label className="block">
        <span className="text-sm font-medium text-slate-700">Nombre completo</span>
        <input name="nombre" type="text" defaultValue={usuario.nombre} required minLength={2} className={INPUT} />
      </label>

      <label className="block opacity-70">
        <span className="text-sm font-medium text-slate-700">Correo (no editable)</span>
        <input type="email" value={usuario.correo} disabled className={`${INPUT} cursor-not-allowed bg-slate-100`} />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-slate-700">País asignado</span>
        <select name="paisId" required defaultValue={usuario.pais_id ?? ''} className={INPUT}>
          <option value="" disabled>
            Seleccione un país
          </option>
          {paises.map((pais) => (
            <option key={pais.id} value={pais.id}>
              {pais.nombre}
            </option>
          ))}
        </select>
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
