import { useRef, useState } from 'react';
import { actions, isInputError } from './_clienteActions';
import Campo from '@/components/ui/Campo';
import Selector from '@/components/ui/Selector';
import AreaTexto from '@/components/ui/AreaTexto';
import Boton from '@/components/ui/Boton';
import AlertaConflicto from '@/components/ui/AlertaConflicto';
import { donacionSchema, type DonacionInput } from '@/modules/donaciones/schemas';
import { ETIQUETAS_ESTADO, ETIQUETAS_TIPO, opciones } from '@/modules/donaciones/presentacion';

interface Props {
  organizaciones: { id: string; nombre: string }[];
  programas: { id: string; nombre: string }[];
  fechaInicial: string;
  existente?: { id: string; version: number; valores: DonacionInput };
}

export default function FormularioDonacion({ organizaciones, programas, fechaInicial, existente }: Props) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [conflicto, setConflicto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const v = existente?.valores;

  function mostrarErrores(errores: Record<string, string>) {
    setErrores(errores);
    const nombre = Object.keys(errores)[0];
    // El foco llega al primer control, aun después de errores del servidor.
    requestAnimationFrame(() => {
      const control = formulario.current?.elements.namedItem(nombre);
      if (control instanceof HTMLElement) control.focus();
    });
  }

  async function guardar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando || conflicto) return;
    setErrorGeneral('');
    const resultado = donacionSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!resultado.success) {
      mostrarErrores(Object.fromEntries(resultado.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrores({});
    setEnviando(true);
    try {
      const { data, error } = existente
        ? await actions.donaciones.actualizar({ ...resultado.data, id: existente.id, version: existente.version })
        : await actions.donaciones.crear(resultado.data);
      if (error) {
        if (isInputError(error)) mostrarErrores(Object.fromEntries(Object.entries(error.fields).map(([k, mensajes]) => [k, mensajes?.[0] ?? 'Campo inválido'])));
        else if (error.code === 'CONFLICT') setConflicto(error.message);
        else setErrorGeneral(error.message);
        return;
      }
      if (data) window.location.assign(`/app/donaciones/${data.id}`);
    } catch {
      setErrorGeneral('No se pudo conectar. Tus datos siguen en el formulario; intenta nuevamente.');
    } finally {
      setEnviando(false);
    }
  }

  return <form ref={formulario} onSubmit={guardar} noValidate className="space-y-6" aria-busy={enviando}>
    <noscript>Activa JavaScript para completar este formulario.</noscript>
    {conflicto && <AlertaConflicto mensaje={conflicto} />}
    {errorGeneral && <p role="alert" className="rounded-md border border-urgencia-rojo bg-urgencia-rojo-fondo p-4 text-urgencia-rojo">{errorGeneral}</p>}
    <fieldset disabled={enviando || !!conflicto} className="min-w-0 space-y-6">
      <fieldset className="archivos-grupo space-y-4">
        <legend className="text-lg font-bold text-texto">Recepción y donante</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Selector name="organizacionId" label="Organización receptora" required defaultValue={v?.organizacionId ?? ''} opciones={organizaciones.map((o) => ({ valor: o.id, etiqueta: o.nombre }))} error={errores.organizacionId} />
          <Campo name="fecha" type="date" label="Fecha de la Donación" required defaultValue={v?.fecha ?? fechaInicial} error={errores.fecha} />
          <div>
            <label htmlFor="programaId" className="text-sm font-semibold text-texto">Programa relacionado (opcional)</label>
            <select id="programaId" name="programaId" defaultValue={v?.programaId ?? ''} aria-invalid={!!errores.programaId} aria-describedby={errores.programaId ? 'programaId-error' : undefined} className="touch-target mt-1 w-full rounded-md border border-borde bg-superficie px-3 text-base focus:ring-2 focus:ring-marca-primario">
              <option value="">Sin Programa relacionado</option>
              {programas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
            {errores.programaId && <p id="programaId-error" role="alert" className="text-sm text-urgencia-rojo">{errores.programaId}</p>}
          </div>
          <Campo name="donante" label="Donante" required maxLength={180} defaultValue={v?.donante} error={errores.donante} />
          <Campo name="tipoDonante" label="Tipo de donante" required maxLength={80} defaultValue={v?.tipoDonante} error={errores.tipoDonante} ayuda="Por ejemplo: persona, empresa u organización." />
          <Campo name="origen" label="Origen del donante" required maxLength={300} defaultValue={v?.origen} error={errores.origen} />
        </div>
      </fieldset>
      <fieldset className="archivos-grupo space-y-4">
          <legend>Aporte y estado</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Selector name="tipo" label="Tipo de Donación" required opciones={opciones(ETIQUETAS_TIPO)} defaultValue={v?.tipo ?? ''} error={errores.tipo} />
          <Selector name="estado" label="Estado" required opciones={opciones(ETIQUETAS_ESTADO)} defaultValue={v?.estado ?? 'comprometida'} error={errores.estado} />
        </div>
        <AreaTexto name="descripcion" label="Descripción" required maxLength={2000} defaultValue={v?.descripcion} error={errores.descripcion} />
      </fieldset>
      <fieldset className="archivos-grupo space-y-4">
          <legend>Cantidad y valorización</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Campo name="cantidad" type="number" min="0" step="any" label="Cantidad (cuando corresponda)" defaultValue={v?.cantidad ?? ''} error={errores.cantidad} />
          <Campo name="unidad" label="Unidad" maxLength={80} defaultValue={v?.unidad ?? ''} error={errores.unidad} ayuda="Obligatoria al indicar cantidad, incluso cero." />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Campo name="valorEstimado" type="number" min="0" step="any" label="Valor monetario estimado" defaultValue={v?.valorEstimado ?? ''} error={errores.valorEstimado} />
          <Campo name="moneda" label="Moneda" maxLength={3} defaultValue={v?.moneda ?? ''} error={errores.moneda} ayuda="Código de tres letras, por ejemplo CLP, ARS, UYU o USD." />
        </div>
        <Campo name="metodoValorizacion" label="Método de valorización" maxLength={300} defaultValue={v?.metodoValorizacion ?? ''} error={errores.metodoValorizacion} ayuda="Moneda y método son obligatorios al indicar un valor. Se conserva la moneda registrada." />
      </fieldset>
    </fieldset>
    <div className="flex flex-col gap-3 border-t border-borde-suave pt-4 sm:flex-row sm:items-center">
      <Boton className="archivos-primario" type="submit" cargando={enviando} disabled={!!conflicto || organizaciones.length === 0}>{existente ? 'Guardar cambios' : 'Registrar Donación'}</Boton>
      <a className="archivos-secundario" href={existente ? `/app/donaciones/${existente.id}` : '/app/donaciones'}>Cancelar</a>
      {enviando && <p role="status">Guardando Donación…</p>}
    </div>
  </form>;
}
