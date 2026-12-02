import { useState } from 'react';
import { actions } from 'astro:actions';
import { BOTON_PRIMARIO, INPUT, MENSAJE_ERROR, MENSAJE_OK, type EstadoEnvio } from '@/components/ui/estilos';

/** Alta de pais (RF04): nombre, codigo ISO, codigo telefonico y zona horaria. */
export default function FormAltaPais() {
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setEstado('loading');
    setMensaje('');

    const { error } = await actions.paises.crear(new FormData(form));

    if (error) {
      setEstado('error');
      setMensaje(error.message);
      return;
    }

    setEstado('success');
    setMensaje('País registrado.');
    form.reset();
    window.location.reload();
  }

  return (
    <form onSubmit={handleSubmit} className="admin-superficie admin-formulario space-y-4 p-5 md:p-6">
      <h2 className="text-lg font-semibold text-[#2f2753]">Alta de país</h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Nombre</span>
          <input name="nombre" type="text" required minLength={2} placeholder="Ej: Paraguay" className={INPUT} />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Código ISO (2 letras)</span>
          <input
            name="codigo"
            type="text"
            required
            minLength={2}
            maxLength={2}
            pattern="[A-Za-z]{2}"
            placeholder="Ej: PY"
            className={`${INPUT} uppercase`}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Código telefónico</span>
          <input
            name="codigoTelefonico"
            type="text"
            required
            pattern="\+\d{1,4}"
            placeholder="Ej: +595"
            className={INPUT}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#57556a]">Zona horaria (IANA)</span>
          <input name="zonaHoraria" type="text" required placeholder="Ej: America/Asuncion" className={INPUT} />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button type="submit" disabled={estado === 'loading'} className={BOTON_PRIMARIO}>
          {estado === 'loading' ? 'Guardando…' : 'Registrar país'}
        </button>
        {mensaje && <p className={estado === 'success' ? MENSAJE_OK : MENSAJE_ERROR}>{mensaje}</p>}
      </div>
    </form>
  );
}
