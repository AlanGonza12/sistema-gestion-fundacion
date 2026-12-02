import { useState } from 'react';
import { actions } from 'astro:actions';
import type { Pais } from '@/modules/paises/schemas';
import { BOTON_PRIMARIO, INPUT, MENSAJE_ERROR, MENSAJE_OK, type EstadoEnvio } from '@/components/ui/estilos';

interface Props {
  paises: Pick<Pais, 'id' | 'nombre'>[];
}

/**
 * Alta de Coordinador (RF03). Desde la plataforma solo se crean
 * Coordinadores: el formulario no ofrece el rol (RF68). Un Coordinador
 * siempre tiene pais asignado (HU01).
 */
export default function FormAltaCoordinador({ paises }: Props) {
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setEstado('loading');
    setMensaje('');

    const { error } = await actions.usuarios.crear(new FormData(form));

    if (error) {
      setEstado('error');
      setMensaje(error.message);
      return;
    }

    setEstado('success');
    setMensaje('Cuenta creada. Entregue la contraseña inicial por un canal seguro.');
    form.reset();
    window.location.reload();
  }

  return (
    <form onSubmit={handleSubmit} className="admin-superficie admin-formulario space-y-4 p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#2f2753]">Alta de Coordinador</h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Nombre completo</span>
          <input name="nombre" type="text" required minLength={2} autoComplete="off" className={INPUT} />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Correo electrónico</span>
          <input name="correo" type="email" required autoComplete="off" className={INPUT} />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">País asignado</span>
          <select name="paisId" required defaultValue="" className={INPUT}>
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

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Contraseña inicial</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className={INPUT} />
          <span className="mt-1 block text-xs text-slate-500">
            Mínimo 8 caracteres. La persona podrá cambiarla con «Recuperar contraseña».
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button type="submit" disabled={estado === 'loading' || paises.length === 0} className={BOTON_PRIMARIO}>
          {estado === 'loading' ? 'Creando…' : 'Crear cuenta'}
        </button>
        {paises.length === 0 && (
          <span className={MENSAJE_ERROR}>Primero registre al menos un país activo.</span>
        )}
        {mensaje && <p className={estado === 'success' ? MENSAJE_OK : MENSAJE_ERROR}>{mensaje}</p>}
      </div>
    </form>
  );
}
