import { useState } from 'react';
import { actions, isInputError } from 'astro:actions';
import AreaTexto from '@/components/ui/AreaTexto';
import Aviso from '@/components/ui/Aviso';
import Boton from '@/components/ui/Boton';
import Campo from '@/components/ui/Campo';
import Selector from '@/components/ui/Selector';
import { LIMITES_TEXTO, TIPOS_ORGANIZACION } from '@/lib/constants';
import { organizacionSchema } from '@/modules/organizaciones/schemas';
import {
  ETIQUETA_TIPO_ORGANIZACION,
  ETIQUETA_TIPO_TELEFONO,
  ETIQUETA_TITULAR,
  opcionesDe,
} from '@/modules/organizaciones/presentacion';

/** Valores de una Organizacion existente, tal como vienen de la base. */
export interface OrganizacionExistente {
  id: string;
  /** Version leida; viaja al guardar para detectar ediciones ajenas (RNF22). */
  version: number;
  nombre: string;
  representante: string;
  telefono: { numero?: string; tipo?: string; titular?: string };
  correo: { posee?: boolean; direccion?: string; titular?: string };
  redesSociales: { posee?: boolean; enlaces?: string[] };
  region: string;
  comuna: string;
  direccion: string;
  tipo: string;
  tipoOtro: string | null;
  publicoObjetivo: string;
  beneficiariosAtendidos: number;
  descripcion: string;
  objetivosAcordados: string | null;
}

interface Props {
  /** Pais de la Organizacion; la pagina ya verifico que se puede escribir en el. */
  paisId: string;
  /** Si viene, el formulario edita esa Organizacion (RF23, RF25, RF75). */
  organizacion?: OrganizacionExistente;
}

type Errores = Record<string, string>;

const OPCIONES_TIPO = opcionesDe(ETIQUETA_TIPO_ORGANIZACION);
const OPCIONES_TIPO_TELEFONO = opcionesDe(ETIQUETA_TIPO_TELEFONO);
const OPCIONES_TITULAR = opcionesDe(ETIQUETA_TITULAR);

/**
 * Inscripcion de una Organizacion (HU09, RF22-RF25, RF75).
 *
 * Valida con el mismo esquema Zod que la Action antes de enviar, para mostrar
 * cada error junto a su campo; el servidor vuelve a validar igual. Los
 * controles son los del sistema de diseno: etiqueta asociada, 48 px (RNF11)
 * y una sola columna bajo 768 px (RNF9).
 */
export default function FormularioOrganizacion({ paisId, organizacion: org }: Props) {
  const [tipo, setTipo] = useState<string>(org?.tipo ?? '');
  const [poseeCorreo, setPoseeCorreo] = useState(org?.correo.posee === true);
  const [poseeRedes, setPoseeRedes] = useState(org?.redesSociales.posee === true);
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const error = (ruta: string) =>
    errores[ruta] ?? Object.entries(errores).find(([clave]) => clave.startsWith(`${ruta}.`))?.[1];

  async function guardar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorGeneral(null);

    const formulario = event.currentTarget;
    const form = new FormData(formulario);
    const texto = (nombre: string) => String(form.get(nombre) ?? '').trim();
    const beneficiarios = texto('beneficiariosAtendidos');

    const candidato = {
      nombre: texto('nombre'),
      representante: texto('representante'),
      telefono: {
        numero: texto('telefono.numero'),
        tipo: texto('telefono.tipo'),
        titular: texto('telefono.titular'),
      },
      correo: poseeCorreo
        ? { posee: true, direccion: texto('correo.direccion'), titular: texto('correo.titular') }
        : { posee: false },
      redesSociales: poseeRedes
        ? { posee: true, enlaces: texto('redesSociales.enlace') ? [texto('redesSociales.enlace')] : [] }
        : { posee: false },
      paisId,
      region: texto('region'),
      comuna: texto('comuna'),
      direccion: texto('direccion'),
      tipo,
      tipoOtro: tipo === TIPOS_ORGANIZACION.OTRA ? texto('tipoOtro') : undefined,
      publicoObjetivo: texto('publicoObjetivo'),
      // Vacio o no numerico llega como NaN y el esquema lo rechaza con su
      // mensaje, en vez de guardarse en silencio como 0 (RNF28).
      beneficiariosAtendidos: beneficiarios === '' ? Number.NaN : Number(beneficiarios),
      descripcion: texto('descripcion'),
      objetivosAcordados: texto('objetivosAcordados') || undefined,
    };

    const resultado = organizacionSchema.safeParse(candidato);
    if (!resultado.success) {
      setErrores(
        Object.fromEntries(resultado.error.issues.map((i) => [i.path.join('.'), i.message]))
      );
      requestAnimationFrame(() => formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setErrores({});
    setEnviando(true);
    // Al editar no viajan pais ni estado: tienen sus propias operaciones.
    const { data, error: errorAccion } = org
      ? await actions.organizaciones.actualizar({ ...resultado.data, id: org.id, version: org.version, paisId: undefined, estado: undefined })
      : await actions.organizaciones.crear(resultado.data);
    setEnviando(false);

    if (errorAccion) {
      if (isInputError(errorAccion)) {
        setErrores(
          Object.fromEntries(Object.entries(errorAccion.fields).map(([k, v]) => [k, v?.[0] ?? '']))
        );
      }
      setErrorGeneral(errorAccion.message || 'No se pudo guardar. Revise los datos e intente nuevamente.');
      return;
    }

    const destino = org?.id ?? (data && 'id' in data ? data.id : null);
    window.location.href = destino ? `/app/organizaciones/${destino}` : '/app/organizaciones';
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-6">
      {errorGeneral && <Aviso tipo="error" mensaje={errorGeneral} />}

      <fieldset className="org-grupo grid gap-4 md:grid-cols-3">
        <legend>Identificación</legend>
        <Campo label="Nombre de la Organización" name="nombre" defaultValue={org?.nombre} required maxLength={200} error={error('nombre')} />
        <Campo
          label="Representante, dirigente o líder"
          name="representante" defaultValue={org?.representante}
          required
          maxLength={150}
          error={error('representante')}
        />
        <Selector
          label="Tipo de Organización"
          name="tipo"
          required
          opciones={OPCIONES_TIPO}
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          error={error('tipo')}
        />
        {tipo === TIPOS_ORGANIZACION.OTRA && (
          <div className="md:col-start-3">
            <Campo
              label="Especifique el tipo"
              name="tipoOtro" defaultValue={org?.tipoOtro ?? undefined}
              required
              maxLength={LIMITES_TEXTO.TIPO_ORGANIZACION_OTRA}
              ayuda={`Máximo ${LIMITES_TEXTO.TIPO_ORGANIZACION_OTRA} caracteres.`}
              error={error('tipoOtro')}
            />
          </div>
        )}
      </fieldset>

      <fieldset className="org-grupo space-y-4">
        <legend>Contacto y redes</legend>
        <div className="grid gap-4 md:grid-cols-3">
          <Campo label="Teléfono (Número)" name="telefono.numero" defaultValue={org?.telefono.numero} type="tel" required maxLength={30} error={error('telefono.numero')} />
          <Selector label="Tipo de línea" name="telefono.tipo" defaultValue={org?.telefono.tipo} required opciones={OPCIONES_TIPO_TELEFONO} error={error('telefono.tipo')} />
          <Selector label="Titular del teléfono" name="telefono.titular" defaultValue={org?.telefono.titular} required opciones={OPCIONES_TITULAR} error={error('telefono.titular')} />
        </div>
        
        <div className="grid gap-4 md:grid-cols-2 items-start border-t border-borde-suave pt-2">
          <div className="space-y-4">
            <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm text-texto">
              <input type="checkbox" className="size-5 accent-marca-primario" checked={poseeCorreo} onChange={(e) => setPoseeCorreo(e.target.checked)} />
              Tiene correo electrónico
            </label>
            {poseeCorreo && (
              <div className="space-y-4">
                <Campo label="Dirección de correo" name="correo.direccion" defaultValue={org?.correo.direccion} type="email" required error={error('correo.direccion')} />
                <Selector label="Titular del correo" name="correo.titular" defaultValue={org?.correo.titular} required opciones={OPCIONES_TITULAR} error={error('correo.titular')} />
              </div>
            )}
          </div>

          <div className="space-y-4">
            <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm text-texto">
              <input type="checkbox" className="size-5 accent-marca-primario" checked={poseeRedes} onChange={(e) => setPoseeRedes(e.target.checked)} />
              Tiene redes sociales
            </label>
            {poseeRedes && (
               <Campo label="Enlace principal" name="redesSociales.enlace" defaultValue={org?.redesSociales.enlaces?.[0]} type="url" placeholder="https://" required error={error('redesSociales')} />
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="org-grupo grid gap-4 md:grid-cols-3">
        <legend>Ubicación</legend>
        <Campo label="Región o departamento" name="region" defaultValue={org?.region} required maxLength={150} error={error('region')} />
        <Campo label="Comuna, municipio o ciudad" name="comuna" defaultValue={org?.comuna} required maxLength={150} error={error('comuna')} />
        <Campo label="Dirección" name="direccion" defaultValue={org?.direccion} required maxLength={300} error={error('direccion')} />
      </fieldset>

      <fieldset className="org-grupo grid gap-4 md:grid-cols-2">
        <legend>Alcance y acompañamiento</legend>
        <Campo label="Público objetivo" name="publicoObjetivo" defaultValue={org?.publicoObjetivo} required maxLength={300} error={error('publicoObjetivo')} />
        <Campo 
          label="Beneficiarios atendidos" 
          name="beneficiariosAtendidos" 
          defaultValue={org?.beneficiariosAtendidos} 
          type="number" 
          inputMode="numeric" 
          min={0} 
          step={1} 
          required 
          error={error('beneficiariosAtendidos')} 
          onKeyDown={(e) => {
            if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
              e.preventDefault();
            }
          }}
        />
        <AreaTexto label="Descripción general" name="descripcion" defaultValue={org?.descripcion} required maxLength={2000} rows={3} error={error('descripcion')} />
        <AreaTexto label="Objetivos acordados" name="objetivosAcordados" defaultValue={org?.objetivosAcordados ?? undefined} maxLength={2000} rows={3} error={error('objetivosAcordados')} />
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-borde-suave pt-6 md:flex-row md:justify-between">
        <a
          href={org ? `/app/organizaciones/${org.id}` : '/app/organizaciones'}
          className="touch-target inline-flex items-center justify-center rounded-md border border-borde px-4 font-semibold text-texto"
        >
          Cancelar
        </a>
        <Boton type="submit" cargando={enviando}>
          {org ? 'Guardar cambios' : 'Inscribir Organización'}
        </Boton>
      </div>
    </form>
  );
}
