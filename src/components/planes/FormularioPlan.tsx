import { useEffect, useState } from 'react';
import { actions } from 'astro:actions';
import type { OpcionOrganizacion, OpcionResponsable } from '@/modules/planes/queries';
import { INPUT, MENSAJE_ERROR, type EstadoEnvio } from '@/components/ui/estilos';

interface Props {
  organizaciones: OpcionOrganizacion[];
  responsables: OpcionResponsable[];
  organizacionInicialId?: string;
}

export default function FormularioPlan({ organizaciones, responsables, organizacionInicialId }: Props) {
  const [organizacionId, setOrganizacionId] = useState(organizacionInicialId ?? organizaciones[0]?.id ?? '');
  const [fechaInicio, setFechaInicio] = useState('');
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');
  const [listo, setListo] = useState(false);
  useEffect(() => setListo(true), []);
  const organizacion = organizaciones.find((item) => item.id === organizacionId);
  const volver = organizacionInicialId ? `/app/planes?organizacion=${organizacionInicialId}` : '/app/planes';

  async function guardar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEstado('loading');
    setMensaje('');
    const { data, error } = await actions.planes.crear(new FormData(event.currentTarget));
    if (error || !data) {
      setEstado('error');
      setMensaje(error?.message ?? 'No se pudo crear el Plan');
      return;
    }
    window.location.assign(`/app/planes/${data.id}`);
  }

  if (organizaciones.length === 0) {
    return <div className="space-y-4">
      <p className="text-texto-secundario">No hay organizaciones activas disponibles en este país.</p>
      <a href={volver} className="plan-secundario touch-target">Volver a planes</a>
    </div>;
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <fieldset disabled={!listo || estado === 'loading'} className="space-y-4">
        <fieldset className="plan-grupo grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend>Identificación y responsables</legend>
          <label className="md:col-span-1 min-w-0">
            <span className="text-sm font-medium text-texto">Organización</span>
            <select name="organizacionId" value={organizacionId} onChange={(e) => setOrganizacionId(e.target.value)} required className={INPUT}>
              {organizaciones.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </select>
          </label>
          
          <label className="md:col-span-1 min-w-0">
            <span className="text-sm font-medium text-texto">Programa vinculado</span>
            <select name="programaId" required className={INPUT} key={organizacionId} defaultValue="" aria-describedby={organizacion?.programas.length === 0 ? 'plan-sin-programas' : undefined}>
              <option value="" disabled>Seleccione un Programa</option>
              {organizacion?.programas.map((programa) => <option key={programa.id} value={programa.id}>{programa.nombre}</option>)}
            </select>
            {organizacion?.programas.length === 0 && <span id="plan-sin-programas" className="mt-1 block text-sm text-urgencia-rojo">Esta organización no tiene programas activos vinculados.</span>}
          </label>

          <label className="md:col-span-1">
            <span className="text-sm font-medium text-texto">Nombre del Plan</span>
            <input name="nombre" required maxLength={180} className={INPUT} />
          </label>

          <label className="md:col-span-1">
            <span className="text-sm font-medium text-texto">Responsable</span>
            <select name="responsableId" required className={INPUT} defaultValue="">
              <option value="" disabled>Seleccione un Coordinador</option>
              {responsables.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
            </select>
          </label>
        </fieldset>

        <fieldset className="plan-grupo grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend>Período</legend>
          <label className="md:col-span-1">
            <span className="text-sm font-medium text-texto">Fecha de inicio</span>
            <input name="fechaInicio" type="date" required value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className={INPUT} />
          </label>

          <label className="md:col-span-1">
            <span className="text-sm font-medium text-texto">Fecha de término</span>
            <input name="fechaTermino" type="date" required min={fechaInicio || undefined} className={INPUT} />
          </label>
        </fieldset>

        <fieldset className="plan-grupo grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend>Objetivos y resultado esperado</legend>
          <label className="md:col-span-2">
            <span className="text-sm font-medium text-texto">Situación o necesidad que aborda</span>
            <textarea name="situacion" required rows={2} maxLength={3000} className={INPUT} />
          </label>

          <label className="md:col-span-1">
            <span className="text-sm font-medium text-texto">Objetivo general</span>
            <textarea name="objetivoGeneral" required rows={3} maxLength={1500} className={INPUT} />
          </label>

          <label className="md:col-span-1">
            <span className="text-sm font-medium text-texto">Objetivos específicos</span>
            <textarea name="objetivosEspecificos" required rows={3} maxLength={3000} className={INPUT} />
          </label>

          <label className="md:col-span-2">
            <span className="text-sm font-medium text-texto">Resultado esperado</span>
            <textarea name="resultadoEsperado" required rows={3} maxLength={3000} className={INPUT} />
          </label>
        </fieldset>

        {mensaje && <p role="alert" className={MENSAJE_ERROR}>{mensaje}</p>}
        <div className="flex flex-col gap-3 border-t border-borde-suave pt-4 md:flex-row md:justify-between">
          <a href={volver} className="plan-secundario touch-target">Cancelar</a>
          <button type="submit" disabled={!organizacion?.programas.length} className="plan-primario touch-target disabled:cursor-not-allowed disabled:opacity-60">
            {estado === 'loading' ? 'Creando…' : 'Crear Plan'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
