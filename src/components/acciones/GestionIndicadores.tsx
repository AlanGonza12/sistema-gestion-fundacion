import { useMemo, useState } from 'react';
import { actions } from 'astro:actions';
import Boton from '@/components/ui/Boton';
import type { Indicador, IndicadorAsignado } from '@/modules/indicadores/queries';

type Props = {
  accionId: string;
  catalogo: Indicador[];
  asignados: IndicadorAsignado[];
  puedeEditar: boolean;
};

export default function GestionIndicadores({ accionId, catalogo, asignados: iniciales, puedeEditar }: Props) {
  const [asignados, setAsignados] = useState(iniciales);
  const [indicadorId, setIndicadorId] = useState('');
  const [meta, setMeta] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(false);

  const disponibles = useMemo(
    () => catalogo.filter((item) => !asignados.some((actual) => actual.indicador_id === item.id)),
    [catalogo, asignados]
  );

  async function asociar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMensaje('');
    setAviso('');
    setCargando(true);
    const datos = new FormData(event.currentTarget);
    const resultado = await actions.indicadores.asociar(datos);
    if (resultado.error) setMensaje(resultado.error.message);
    else window.location.reload();
    setCargando(false);
  }

  async function guardarResultado(item: IndicadorAsignado, resultado: string) {
    setMensaje('');
    setAviso('');
    const datos = new FormData();
    datos.set('accionId', accionId);
    datos.set('indicadorId', item.indicador_id);
    datos.set('resultado', resultado);
    const respuesta = await actions.indicadores.resultado(datos);
    if (respuesta.error) setMensaje(respuesta.error.message);
    else {
      setAsignados((actuales) => actuales.map((actual) => actual.indicador_id === item.indicador_id ? { ...actual, resultado: resultado === '' ? null : Number(resultado), resultado_en: resultado === '' ? null : new Date().toISOString() } : actual));
      setAviso(`Resultado guardado para ${item.indicador.nombre}.`);
    }
  }

  async function quitar(item: IndicadorAsignado) {
    setMensaje('');
    setAviso('');
    const datos = new FormData();
    datos.set('accionId', accionId);
    datos.set('indicadorId', item.indicador_id);
    const respuesta = await actions.indicadores.quitar(datos);
    if (respuesta.error) setMensaje(respuesta.error.message);
    else {
      setAsignados((actuales) => actuales.filter((actual) => actual.indicador_id !== item.indicador_id));
      setAviso(`Se quitó el indicador ${item.indicador.nombre}.`);
    }
  }

  return (
    <div className="space-y-5">
      {asignados.length === 0 ? (
        <p className="rounded-md bg-fondo px-4 py-3 text-sm text-texto-secundario">Esta acción todavía no tiene indicadores asociados.</p>
      ) : (
        <>
          {puedeEditar && (
            <p id="ayuda-resultado-indicador" className="text-sm text-texto-secundario">El resultado se guarda al salir del campo.</p>
          )}
          <ul className="divide-y divide-borde-suave" aria-label="Indicadores asociados">
            {asignados.map((item) => (
              <li key={item.indicador_id} className="grid gap-3 py-3 md:grid-cols-[minmax(0,1fr)_10rem_auto] md:items-end">
                <div>
                  <h3 className="font-bold text-marca-secundario">{item.indicador.nombre}</h3>
                  <p className="text-sm text-texto-secundario">Meta: {item.meta} {item.indicador.unidad}</p>
                </div>
                {puedeEditar ? <label className="min-w-0 text-sm font-semibold text-texto">
                  Resultado
                  <input
                    type="number"
                    min="0"
                    step="any"
                    aria-label={`Resultado: ${item.indicador.nombre}`}
                    aria-describedby="ayuda-resultado-indicador"
                    defaultValue={item.resultado ?? ''}
                    disabled={cargando}
                    onBlur={(event) => {
                      const campo = event.currentTarget;
                      if (!campo.validity.valid) {
                        setAviso('');
                        setMensaje(campo.validationMessage);
                      } else if (campo.value !== String(item.resultado ?? '')) {
                        void guardarResultado(item, campo.value);
                      }
                    }}
                    className="mt-1 w-full bg-superficie px-3 text-base font-normal"
                  />
                </label> : (
                  <div className="text-sm">
                    <p className="font-semibold text-texto">Resultado</p>
                    <p className="text-texto-secundario">
                      {item.resultado === null ? 'Sin resultado' : `${item.resultado} ${item.indicador.unidad}`}
                    </p>
                  </div>
                )}
                {puedeEditar && (
                  <button
                    type="button"
                    aria-label={`Quitar indicador: ${item.indicador.nombre}`}
                    onClick={() => void quitar(item)}
                    className="accion-quitar justify-self-start"
                  >
                    Quitar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {puedeEditar && disponibles.length > 0 && (
        <form onSubmit={asociar}>
          <input type="hidden" name="accionId" value={accionId} />
          <fieldset className="accion-grupo" disabled={cargando}>
            <legend>Asociar indicador</legend>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_10rem_auto] md:items-end">
              <label className="min-w-0 text-sm font-semibold text-texto">
                Indicador
                <select name="indicadorId" value={indicadorId} onChange={(event) => setIndicadorId(event.target.value)} required className="mt-1 w-full bg-superficie px-3 text-base font-normal">
                  <option value="" disabled>Selecciona un Indicador</option>
                  {disponibles.map((item) => <option key={item.id} value={item.id}>{item.nombre} ({item.unidad})</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-texto">
                Meta
                <input name="meta" type="number" min="0" step="any" value={meta} onChange={(event) => setMeta(event.target.value)} required className="mt-1 w-full bg-superficie px-3 text-base font-normal" />
              </label>
              <Boton type="submit" className="accion-primario" cargando={cargando}>Asociar</Boton>
            </div>
          </fieldset>
        </form>
      )}
      {mensaje && <p role="alert" className="text-sm text-urgencia-rojo">{mensaje}</p>}
      <p role="status" className={aviso ? 'text-sm text-accion-principal' : 'sr-only'}>{aviso}</p>
    </div>
  );
}

