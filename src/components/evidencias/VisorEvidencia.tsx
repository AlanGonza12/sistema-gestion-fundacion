import { useEffect, useState } from 'react';
import { actions } from './_acciones';
import Aviso from '@/components/ui/Aviso';
import Boton from '@/components/ui/Boton';
import type { TipoArchivo } from '@/modules/evidencias/queries';

/**
 * Vista previa y marca de publicable de una evidencia (RF84, RF97 · RNF39).
 * S3-T10.
 *
 * El archivo se pide a proposito con «Ver archivo»: la firma pasa por
 * `preparar_acceso_evidencia()` (0043), que deja el acceso en la auditoria,
 * y la URL vence a los cinco minutos. Por eso no se carga al abrir la pagina.
 */
type Props = {
  evidenciaId: string;
  tipoArchivo: TipoArchivo;
  nombreArchivo: string;
  /** Se reenvia sin cambios: la Action de actualizacion la exige. */
  descripcion: string;
  publicable: boolean;
  version: number;
  tieneConsentimiento: boolean;
  /** Quien puede escribir en el pais del registro. */
  puedeEditar: boolean;
};

export default function VisorEvidencia({
  evidenciaId,
  tipoArchivo,
  nombreArchivo,
  descripcion,
  publicable: publicableInicial,
  version: versionInicial,
  tieneConsentimiento,
  puedeEditar,
}: Props) {
  const [listo, setListo] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [publicable, setPublicable] = useState(publicableInicial);
  const [version, setVersion] = useState(versionInicial);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');

  useEffect(() => setListo(true), []);

  async function verArchivo() {
    setError('');
    setCargando(true);
    try {
      const respuesta = await fetch('/api/storage/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ operacion: 'descarga', evidenciaId }),
      });
      if (!respuesta.ok) throw new Error();
      const { signedUrl } = (await respuesta.json()) as { signedUrl: string };
      setUrl(signedUrl);
    } catch {
      setError('No se pudo abrir el archivo. Puede que ya no tenga acceso a él.');
    } finally {
      setCargando(false);
    }
  }

  async function cambiarPublicable() {
    const nuevo = !publicable;
    if (nuevo && !window.confirm('La evidencia podrá mostrarse en el sitio público de la Fundación. ¿Continuar?')) return;

    setAviso('');
    setGuardando(true);
    const datos = new FormData();
    datos.set('id', evidenciaId);
    datos.set('version', String(version));
    datos.set('publicable', String(nuevo));
    datos.set('descripcion', descripcion);
    const { data, error: errorAccion } = await actions.evidencias.actualizar(datos);
    setGuardando(false);

    if (errorAccion) {
      setAviso(errorAccion.message || 'No se pudo cambiar la marca.');
      return;
    }
    setPublicable(nuevo);
    if (data && 'version' in data && typeof data.version === 'number') setVersion(data.version);
    setAviso(nuevo ? 'La evidencia quedó marcada como publicable.' : 'La evidencia dejó de ser publicable.');
  }

  return (
    <div className="space-y-4">
      {puedeEditar && (
        <div className="flex flex-col gap-3 rounded-md bg-fondo p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-texto">{publicable ? 'Publicable' : 'Uso interno'}</p>
            <p className="text-sm text-texto-secundario">
              {tieneConsentimiento
                ? 'Solo lo publicable puede salir al sitio público.'
                : 'Para publicarla primero hay que declarar el consentimiento.'}
            </p>
          </div>
          <Boton
            type="button"
            variante="secundario" className="archivos-secundario"
            onClick={cambiarPublicable}
            disabled={!listo || guardando || (!publicable && !tieneConsentimiento)}
            cargando={guardando}
          >
            {publicable ? 'Dejar de publicar' : 'Marcar como publicable'}
          </Boton>
        </div>
      )}
      {aviso && <Aviso tipo="info" mensaje={aviso} />}

      {!url && (
        <Boton className="archivos-primario" type="button" onClick={verArchivo} disabled={!listo || cargando} cargando={cargando}>
          Ver archivo
        </Boton>
      )}
      {error && <Aviso tipo="error" mensaje={error} />}

      {url && (
        <figure className="space-y-2">
          {tipoArchivo === 'imagen' && <img src={url} alt={nombreArchivo} className="max-h-[70vh] w-full rounded-md object-contain" />}
          {tipoArchivo === 'video' && <video src={url} controls className="max-h-[70vh] w-full rounded-md" />}
          {tipoArchivo === 'pdf' && (
            <object data={url} type="application/pdf" className="h-[70vh] w-full rounded-md border border-borde">
              <a href={url} target="_blank" rel="noopener noreferrer">Abrir el PDF</a>
            </object>
          )}
          <figcaption className="text-sm text-texto-secundario">
            El enlace vence en cinco minutos.{' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-marca-primario underline">
              Abrir en otra pestaña
            </a>
          </figcaption>
        </figure>
      )}
    </div>
  );
}
