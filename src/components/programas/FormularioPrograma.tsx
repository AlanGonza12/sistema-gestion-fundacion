import { useEffect, useState } from 'react';
import { actions } from 'astro:actions';
import type { ProgramaConLineas } from '@/modules/programas/queries';
import { convertirImagenPrograma } from '@/modules/programas/imagen';
import {
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  INPUT,
  MENSAJE_ERROR,
  MENSAJE_OK,
  type EstadoEnvio,
} from '@/components/ui/estilos';

type LineaEditable = { id?: string; nombre: string; resultadoEsperado: string };

interface Props {
  programa?: ProgramaConLineas;
}

const lineaVacia = (): LineaEditable => ({ nombre: '', resultadoEsperado: '' });

export default function FormularioPrograma({ programa }: Props) {
  const [lineas, setLineas] = useState<LineaEditable[]>(
    programa?.lineas.map((linea) => ({
      id: linea.id,
      nombre: linea.nombre,
      resultadoEsperado: linea.resultado_esperado,
    })) ?? [lineaVacia()]
  );
  const [estado, setEstado] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');
  const [listo, setListo] = useState(false);
  useEffect(() => setListo(true), []);

  function modificarLinea(indice: number, cambio: Partial<LineaEditable>) {
    setLineas((actuales) => actuales.map((linea, i) => (i === indice ? { ...linea, ...cambio } : linea)));
  }

  async function guardar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const datos = new FormData(formulario);
    setEstado('loading');
    setMensaje('');

    try {
      const entradaImagen = formulario.elements.namedItem('imagen') as HTMLInputElement | null;
      const archivo = entradaImagen?.files?.[0];
      if (archivo) datos.set('imagen', await convertirImagenPrograma(archivo));
      datos.set(
        'lineas',
        JSON.stringify(lineas.map((linea, indice) => ({ ...linea, orden: indice + 1 })))
      );

      const respuesta = programa
        ? await actions.programas.actualizar(datos)
        : await actions.programas.crear(datos);
      if (respuesta.error) throw new Error(respuesta.error.message);

      setEstado('success');
      setMensaje(programa ? 'Cambios guardados.' : 'Programa registrado.');
      window.location.reload();
    } catch (error) {
      setEstado('error');
      setMensaje(error instanceof Error ? error.message : 'No se pudo guardar el Programa');
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-5">
      <fieldset disabled={!listo || estado === 'loading'} className="min-w-0 space-y-6">
        {programa && <input type="hidden" name="id" value={programa.id} />}

        <fieldset className="programa-grupo">
          <legend>Información del programa</legend>
          <div className="grid gap-4">
            <label>
              <span className="text-sm font-bold text-texto">Nombre</span>
              <input name="nombre" required maxLength={160} defaultValue={programa?.nombre} className={INPUT} />
            </label>
            <label>
              <span className="text-sm font-bold text-texto">Descripción</span>
              <textarea name="descripcion" required rows={3} maxLength={3000} defaultValue={programa?.descripcion} className={INPUT} />
            </label>
          </div>
        </fieldset>

        <fieldset className="programa-grupo">
          <legend>Objetivos y resultados</legend>
          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-texto">Objetivo general</span>
              <textarea name="objetivoGeneral" required rows={3} maxLength={1500} defaultValue={programa?.objetivo_general} className={INPUT} />
            </label>
            <label>
              <span className="text-sm font-bold text-texto">Objetivos específicos</span>
              <textarea name="objetivosEspecificos" required rows={3} maxLength={3000} defaultValue={programa?.objetivos_especificos} className={INPUT} />
            </label>
            <label className="md:col-span-2">
              <span className="text-sm font-bold text-texto">Resultados esperados</span>
              <textarea name="resultadosEsperados" required rows={3} maxLength={3000} defaultValue={programa?.resultados_esperados} className={INPUT} />
            </label>
          </div>
        </fieldset>

        <fieldset className="programa-grupo space-y-4">
          <legend>Líneas de acción</legend>
          <p className="text-sm text-texto-secundario">Incluye al menos una línea con su resultado esperado. Los cambios se aplican al guardar el programa.</p>
          <ol className="space-y-3">
            {lineas.map((linea, indice) => (
              <li key={linea.id ?? indice} className="min-w-0 space-y-2 rounded-md bg-fondo px-3 pb-3 pt-1 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-x-2">
                  <p className="text-sm font-bold text-marca-secundario">Línea {indice + 1}</p>
                  <button
                    type="button"
                    disabled={lineas.length === 1}
                    onClick={() => setLineas((actuales) => actuales.filter((_, i) => i !== indice))}
                    className="touch-target rounded-md px-3 text-sm font-bold text-urgencia-rojo transition-colors hover:bg-urgencia-rojo-fondo disabled:cursor-not-allowed disabled:text-texto-secundario disabled:hover:bg-transparent"
                    aria-label={`Quitar línea ${indice + 1}`}
                  >
                    Quitar
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
                  <label>
                    <span className="text-sm font-bold text-texto">Nombre de la línea</span>
                    <input value={linea.nombre} onChange={(e) => modificarLinea(indice, { nombre: e.target.value })} required maxLength={140} className={INPUT} />
                  </label>
                  <label>
                    <span className="text-sm font-bold text-texto">Resultado esperado</span>
                    <textarea value={linea.resultadoEsperado} onChange={(e) => modificarLinea(indice, { resultadoEsperado: e.target.value })} required rows={2} maxLength={600} className={INPUT} />
                  </label>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setLineas((actuales) => [...actuales, lineaVacia()])} className={`${BOTON_SECUNDARIO} programa-secundario`}>
            Agregar línea
          </button>
        </fieldset>

        <fieldset className="programa-grupo">
          <legend>Referencias e imagen</legend>
          <div className="grid gap-4">
            <label>
              <span className="text-sm font-bold text-texto">Referencias ODS o ESG (opcional)</span>
              <textarea name="referenciasOdsEsg" rows={2} maxLength={3000} defaultValue={programa?.referencias_ods_esg ?? ''} className={INPUT} />
            </label>
            <label>
              <span className="text-sm font-bold text-texto">Imagen JPG, PNG o WebP (opcional)</span>
              <input name="imagen" type="file" accept="image/jpeg,image/png,image/webp" className={`${INPUT} file:mr-3 file:rounded-md file:border-0 file:bg-marca-primario-suave file:px-3 file:py-2 file:text-marca-primario`} />
              <span className="mt-1 block text-sm text-texto-secundario">La imagen se convierte a WebP y se comprime a menos de 600 KB antes de enviarse.</span>
            </label>
          </div>
        </fieldset>

        <div className="flex flex-col items-start gap-3 border-t border-borde-suave pt-4 sm:flex-row sm:items-center">
          <button type="submit" className={`${BOTON_PRIMARIO} programa-primario`} aria-busy={estado === 'loading'}>
            {estado === 'loading' ? 'Guardando…' : programa ? 'Guardar cambios' : 'Registrar Programa'}
          </button>
          {mensaje && <p role={estado === 'error' ? 'alert' : 'status'} className={estado === 'success' ? MENSAJE_OK : MENSAJE_ERROR}>{mensaje}</p>}
        </div>
      </fieldset>
    </form>
  );
}
