import { useEffect, useRef, useState } from 'react';
import { actions, isInputError } from './_acciones';
import AreaTexto from '@/components/ui/AreaTexto';
import Aviso from '@/components/ui/Aviso';
import BarraAvance from '@/components/ui/BarraAvance';
import Boton from '@/components/ui/Boton';
import { supabaseBrowser } from '@/lib/supabase/client';
import {
  crearSesionCargaEvidencia,
  ErrorCargaEvidencia,
  type ProgresoCargaEvidencia,
  type SesionCargaEvidencia,
} from '@/modules/evidencias/upload';
import type { OrigenEvidencia } from '@/modules/evidencias/queries';

/**
 * Carga de una evidencia (RF46, RF83, RF98 · RNF19, RNF21, RNF36). S3-T12.
 *
 * El archivo no pasa por el servidor: `crearSesionCargaEvidencia()` (Pablo,
 * S3-T08) lo comprime en el dispositivo y lo sube con URL firmada; recien con
 * la integridad verificada en Storage se registra la evidencia con la Action
 * de Zamora (S3-T04), que crea la evidencia y su consentimiento en una sola
 * transaccion (0040). Si el registro falla, el objeto subido se limpia para
 * no dejar archivos sin evidencia (RNF21).
 *
 * El consentimiento (RF83) se exige cuando el material muestra personas o
 * se marcara como publicable; con menores, el de madre, padre o tutor.
 */
type Props = {
  origenTipo: OrigenEvidencia;
  origenId: string;
  /** Donde volver al terminar: el detalle del origen. */
  volverA: string;
  /** Si la cuenta puede marcar la evidencia como publicable (RF84). */
  puedePublicar: boolean;
};

const ACEPTADOS = 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,application/pdf';

const ETAPAS: Record<ProgresoCargaEvidencia['etapa'], string> = {
  procesando: 'Comprimiendo en el dispositivo',
  limpiando: 'Limpiando un intento anterior',
  firmando: 'Preparando la subida',
  subiendo: 'Subiendo el archivo',
  verificando: 'Verificando el archivo',
  reintentando: 'Reintentando',
  completado: 'Archivo subido',
};

type Estado = 'editando' | 'subiendo' | 'registrando' | 'error';

/** Quita un objeto subido que no llego a registrarse (RNF21). */
async function limpiarObjeto(ruta: string) {
  try {
    await fetch('/api/storage/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ operacion: 'limpiar', ruta }),
    });
  } catch {
    // Si tambien falla, el objeto queda sin evidencia: Storage no lo sirve
    // (0036) y se puede limpiar despues.
  }
}

export default function FormularioEvidencia({ origenTipo, origenId, volverA, puedePublicar }: Props) {
  const [listo, setListo] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [incluyePersonas, setIncluyePersonas] = useState(false);
  const [incluyeMenores, setIncluyeMenores] = useState(false);
  const [publicable, setPublicable] = useState(false);
  const [estado, setEstado] = useState<Estado>('editando');
  const [progreso, setProgreso] = useState<ProgresoCargaEvidencia | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState('');
  const sesion = useRef<SesionCargaEvidencia | null>(null);

  // El formulario solo se habilita hidratado: antes, enviar recargaria la pagina.
  useEffect(() => setListo(true), []);

  const requiereConsentimiento = incluyePersonas || publicable;
  const ocupado = estado === 'subiendo' || estado === 'registrando';

  async function enviar(evento: React.SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const descripcion = String(datos.get('descripcion') ?? '').trim();
    const declaracion = String(datos.get('declaracionConsentimiento') ?? '').trim();

    const nuevos: Record<string, string> = {};
    if (!archivo) nuevos.archivo = 'Seleccione el archivo de la evidencia.';
    if (!descripcion) nuevos.descripcion = 'Describa brevemente la evidencia.';
    if (requiereConsentimiento && !declaracion) {
      nuevos.declaracionConsentimiento = 'Declare el consentimiento de las personas que aparecen.';
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0 || !archivo) return;

    setMensaje('');
    setEstado('subiendo');
    setProgreso(null);

    // Se reutiliza la sesion al reintentar: conserva el archivo ya
    // comprimido y el mismo identificador, sin duplicar objetos (RNF21).
    let resultado;
    try {
      // Dentro del try: si el dispositivo no permite crear la sesion, se
      // informa en vez de quedar en «Preparando» sin respuesta.
      if (!sesion.current) {
        sesion.current = crearSesionCargaEvidencia(
          supabaseBrowser,
          { origenTipo, origenId, archivo },
          { onProgress: setProgreso },
        );
      }
      resultado = estado === 'error' ? await sesion.current.reintentar() : await sesion.current.subir();
    } catch (error) {
      setEstado('error');
      if (error instanceof ErrorCargaEvidencia && error.codigo === 'CANCELADO') {
        sesion.current = null;
        setEstado('editando');
        setMensaje('Carga cancelada. No se guardó nada.');
        return;
      }
      setMensaje(
        error instanceof ErrorCargaEvidencia && error.reintentable
          ? 'Se interrumpió la carga. Puede reintentar sin volver a elegir el archivo.'
          : error instanceof Error
            ? error.message
            : 'No se pudo subir el archivo.',
      );
      return;
    }

    setEstado('registrando');
    const registro = new FormData();
    registro.set('origenTipo', origenTipo);
    registro.set('origenId', origenId);
    registro.set('descripcion', descripcion);
    registro.set('nombreArchivo', resultado.nombreOriginal);
    registro.set('rutaStorage', resultado.ruta);
    registro.set('mimeType', resultado.mimeFinal);
    registro.set('tamanoBytes', String(resultado.tamanoFinal));
    registro.set('publicable', String(publicable));
    registro.set('incluyePersonas', String(incluyePersonas));
    registro.set('declaracionConsentimiento', requiereConsentimiento ? declaracion : '');
    registro.set('incluyeMenores', String(incluyePersonas && incluyeMenores));

    const { error } = await actions.evidencias.crear(registro);
    if (error) {
      await limpiarObjeto(resultado.ruta);
      sesion.current = null;
      setEstado('editando');
      if (isInputError(error)) {
        setErrores(Object.fromEntries(Object.entries(error.fields).map(([campo, msj]) => [campo, msj?.[0] ?? ''])));
      }
      setMensaje(error.message || 'No se pudo registrar la evidencia.');
      return;
    }

    window.location.href = volverA;
  }

  function cancelar() {
    sesion.current?.cancelar();
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5" aria-busy={ocupado}>
      {mensaje && <Aviso tipo={estado === 'error' ? 'error' : 'info'} mensaje={mensaje} />}

      <fieldset disabled={!listo || ocupado} className="space-y-5">
        <div className="flex flex-col gap-1">
          <label htmlFor="archivo-evidencia" className="text-sm font-semibold text-texto">
            Archivo <span aria-hidden="true" className="text-urgencia-rojo">*</span>
          </label>
          <input
            id="archivo-evidencia"
            name="archivo"
            type="file"
            accept={ACEPTADOS}
            aria-describedby="ayuda-archivo"
            aria-invalid={!!errores.archivo}
            onChange={(e) => {
              setArchivo(e.target.files?.[0] ?? null);
              sesion.current = null;
            }}
            className="touch-target w-full rounded-md border border-borde bg-superficie px-3 py-2 text-base text-texto file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-fondo file:px-3 file:font-semibold"
          />
          <p id="ayuda-archivo" className="text-sm text-texto-secundario">
            Imagen o PDF de hasta 10 MB, o video de hasta 50 MB. Las imágenes y videos se comprimen en este dispositivo antes de subir.
          </p>
          {errores.archivo && <p role="alert" className="text-sm font-medium text-urgencia-rojo">{errores.archivo}</p>}
        </div>

        <AreaTexto label="Descripción" name="descripcion" required maxLength={2000} rows={3} error={errores.descripcion} />

        <fieldset className="archivos-grupo space-y-3">
          <legend className="px-1 font-semibold text-texto">Personas y consentimiento</legend>
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" className="size-5" checked={incluyePersonas} onChange={(e) => setIncluyePersonas(e.target.checked)} />
            <span>El material muestra personas que se pueden identificar</span>
          </label>
          {incluyePersonas && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-5" checked={incluyeMenores} onChange={(e) => setIncluyeMenores(e.target.checked)} />
              <span>Aparecen menores de edad</span>
            </label>
          )}
          {puedePublicar && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-5" checked={publicable} onChange={(e) => setPublicable(e.target.checked)} />
              <span>Puede mostrarse en el sitio público de la Fundación</span>
            </label>
          )}
          {requiereConsentimiento && (
            <AreaTexto
              label={
                incluyeMenores
                  ? 'Declaración del consentimiento de madre, padre o tutor legal'
                  : 'Declaración de consentimiento'
              }
              name="declaracionConsentimiento"
              required
              maxLength={2000}
              rows={3}
              placeholder={
                incluyeMenores
                  ? 'Ej.: Cuento con la autorización de madre, padre o tutor legal de cada menor que aparece.'
                  : 'Ej.: Cuento con el consentimiento de las personas que aparecen.'
              }
              error={errores.declaracionConsentimiento}
            />
          )}
        </fieldset>
      </fieldset>

      {ocupado && (
        <div className="space-y-2" aria-live="polite">
          <BarraAvance porcentaje={progreso?.porcentaje ?? 0} aria-label="Avance de la carga del archivo" />
          <p className="text-sm text-texto-secundario">
            {estado === 'registrando' ? 'Registrando la evidencia' : progreso ? ETAPAS[progreso.etapa] : 'Preparando'}
            {progreso && progreso.intento > 1 ? ` (intento ${progreso.intento})` : ''}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        {estado === 'subiendo' && (
          <Boton type="button" variante="secundario" className="archivos-secundario" onClick={cancelar}>
            Cancelar carga
          </Boton>
        )}
        <Boton className="archivos-primario" type="submit" disabled={!listo || ocupado} cargando={ocupado}>
          {estado === 'error' ? 'Reintentar carga' : 'Subir evidencia'}
        </Boton>
      </div>
    </form>
  );
}
