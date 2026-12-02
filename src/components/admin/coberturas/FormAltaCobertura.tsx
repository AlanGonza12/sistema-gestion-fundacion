import { useState } from 'react';
import { actions } from 'astro:actions';
import { BOTON_PRIMARIO, INPUT, MENSAJE_ERROR, MENSAJE_OK, type EstadoEnvio } from '@/components/ui/estilos';

interface Opcion {
  id: string;
  nombre: string;
}

interface Props {
  coordinadores: Opcion[];
  paises: Opcion[];
}

/**
 * Otorgamiento de cobertura temporal (RF06, RF08, RF67): un Coordinador
 * queda autorizado a escribir en otro pais entre dos fechas. Es la unica
 * via para cubrir una ausencia; no se comparten credenciales.
 */
export default function FormAltaCobertura({ coordinadores, paises }: Props) {
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setEstado('loading');
    setMensaje('');

    const { error } = await actions.coberturas.otorgar(new FormData(form));

    if (error) {
      setEstado('error');
      setMensaje(error.message);
      return;
    }

    setEstado('success');
    setMensaje('Cobertura otorgada.');
    form.reset();
    window.location.reload();
  }

  const sinDatos = coordinadores.length === 0 || paises.length === 0;

  return (
    <form onSubmit={handleSubmit} className="admin-superficie admin-formulario space-y-4 p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#2f2753]">Otorgar cobertura temporal</h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Coordinador que cubre</span>
          <select name="coordinadorId" required defaultValue="" className={INPUT}>
            <option value="" disabled>
              Seleccione
            </option>
            {coordinadores.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">País cubierto</span>
          <select name="paisId" required defaultValue="" className={INPUT}>
            <option value="" disabled>
              Seleccione
            </option>
            {paises.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Desde</span>
          <input name="desde" type="date" required className={INPUT} />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Hasta (inclusive, hora local del país)</span>
          <input name="hasta" type="date" required className={INPUT} />
        </label>

        <label className="block md:col-span-2">
          <span className="text-sm font-semibold text-[#57556a]">Motivo</span>
          <input
            name="motivo"
            type="text"
            required
            minLength={3}
            maxLength={300}
            placeholder="Ej: Licencia médica de la titular de Argentina"
            className={INPUT}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button type="submit" disabled={estado === 'loading' || sinDatos} className={BOTON_PRIMARIO}>
          {estado === 'loading' ? 'Guardando…' : 'Otorgar cobertura'}
        </button>
        {sinDatos && <span className={MENSAJE_ERROR}>Se necesita al menos un Coordinador activo y un país activo.</span>}
        {mensaje && <p className={estado === 'success' ? MENSAJE_OK : MENSAJE_ERROR}>{mensaje}</p>}
      </div>
    </form>
  );
}
