import EstadoVacio from '@/components/ui/EstadoVacio';
import Etiqueta from '@/components/ui/Etiqueta';
import type { EvidenciaResumen, TipoArchivo } from '@/modules/evidencias/queries';

/**
 * Galeria de evidencias de un registro (RF47, RF84). S3-T10.
 *
 * Muestra los metadatos, no los archivos: abrir un archivo con datos
 * personales queda auditado (RF97) y un listado no debe generar esos
 * registros, asi que la vista previa vive en el detalle y se pide a
 * proposito. El tipo se indica con texto, no solo con un icono (RNF13).
 */
type Props = {
  evidencias: EvidenciaResumen[];
  /** Zona del pais del registro, para mostrar la fecha local. */
  zonaHoraria: string;
};

const TIPO: Record<TipoArchivo, { texto: string; path: string }> = {
  imagen: { texto: 'Imagen', path: 'M4 3h16v18H4z M8 8h.01 M4 16l5-5 4 4 3-3 4 4' },
  video: { texto: 'Video', path: 'M3 5h13v14H3z M16 10l5-3v10l-5-3' },
  pdf: { texto: 'PDF', path: 'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h6' },
  otro: { texto: 'Archivo', path: 'M5 3h9l5 5v13H5z M14 3v6h5' },
};

export function tamanoLegible(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export default function GaleriaEvidencias({ evidencias, zonaHoraria }: Props) {
  if (evidencias.length === 0) {
    return <EstadoVacio mensaje="Este registro todavía no tiene evidencias." />;
  }

  const fecha = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeZone: zonaHoraria });

  return (
    <ul aria-label="Evidencias" className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {evidencias.map((evidencia) => {
        const tipo = TIPO[evidencia.tipoArchivo];
        return (
          <li key={evidencia.id} className="archivos-superficie flex min-w-0 flex-col p-4 md:p-5">
            <div className="flex items-center gap-3">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" className="size-6 shrink-0 text-marca-primario">
                <path d={tipo.path} />
              </svg>
              <div className="min-w-0">
                <p className="text-sm font-bold text-marca-secundario">
                  {tipo.texto} · {tamanoLegible(evidencia.tamanoBytes)}
                </p>
                <p className="break-words text-sm text-texto-secundario" title={evidencia.nombreArchivo}>
                  {evidencia.nombreArchivo}
                </p>
              </div>
            </div>

            <p className="mt-3 line-clamp-3 text-texto">{evidencia.descripcion}</p>

            <p className="mt-2 text-sm text-texto-secundario">
              {fecha.format(new Date(evidencia.creadoEn))}
              {evidencia.autor && <> · {evidencia.autor}</>}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {evidencia.publicable ? (
                <Etiqueta texto="Publicable" variante="verde" />
              ) : (
                <Etiqueta texto="Uso interno" variante="neutro" />
              )}
              {evidencia.consentimiento && (
                <Etiqueta
                  texto={evidencia.consentimiento.incluyeMenores ? 'Consentimiento con menores' : 'Con consentimiento'}
                  variante="primario"
                />
              )}
            </div>

            <a
              href={`/app/evidencias/${evidencia.id}`}
              aria-label={`Ver detalle de ${evidencia.descripcion}`}
              className="archivos-secundario mt-4"
            >
              Ver detalle
            </a>
          </li>
        );
      })}
    </ul>
  );
}
