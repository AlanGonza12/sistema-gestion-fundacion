import { useEffect, useRef, useState } from 'react';
import { actions } from 'astro:actions';
import Campo from '@/components/ui/Campo';
import Selector from '@/components/ui/Selector';
import { BOTON_PRIMARIO, INPUT, MENSAJE_ERROR, MENSAJE_OK, type EstadoEnvio } from '@/components/ui/estilos';
import { TIPOS_ORGANIZACION } from '@/lib/constants';

// 1. Importamos las herramientas de autoguardado (Responsabilidad Pareja 2)
import { useAutoguardado } from '@/lib/autoguardado';

interface Props {
  organizacionId: string;
  usuarioId: string; // ← Necesitamos saber quién edita para guardar su borrador personal
  tipoOrganizacion: string;
  diagnosticoActual: any | null; 
  puedeEditar: boolean;
}

/** Texto del indicador de autoguardado (RNF20): el estado interno no se muestra tal cual. */
const TEXTO_AUTOGUARDADO = {
  guardado: 'Borrador al día en este dispositivo',
  pendiente: 'Cambios sin respaldar todavía',
  'sin-conexion': 'Sin conexión: lo escrito se respalda en este dispositivo',
  sincronizando: 'Conexión recuperada',
} as const;

const OPCIONES_PERIODICIDAD = [
  { valor: 'diaria', etiqueta: 'Diaria' },
  { valor: 'semanal', etiqueta: 'Semanal' },
  { valor: 'mensual', etiqueta: 'Mensual' },
];

function AreaTextoContador({ label, name, maxLength, defaultValue, value, onChange, required }: any) {
  // Ahora permite componentes controlados para soportar el autoguardado
  const esControlado = value !== undefined;
  const contenidoActual = esControlado ? value : (defaultValue || '');
  const [count, setCount] = useState(contenidoActual.length);

  const manejarCambio = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setCount(e.target.value.length);
    if (onChange) onChange(e);
  };

  return (
    <label className="flex flex-col gap-1 w-full">
      <span className="text-sm font-semibold text-texto">{label} {required && '*'}</span>
      <textarea
        name={name}
        maxLength={maxLength}
        value={esControlado ? value : undefined}
        defaultValue={!esControlado ? defaultValue : undefined}
        required={required}
        onChange={manejarCambio}
        className={`${INPUT} min-h-[48px]`}
        rows={2}
      />
      <span className={`text-xs self-end font-medium ${count >= maxLength ? 'text-urgencia-rojo' : 'text-texto-secundario'}`}>
        {count} / {maxLength}
      </span>
    </label>
  )
}

export default function FormularioDiagnostico({ organizacionId, usuarioId, tipoOrganizacion, diagnosticoActual, puedeEditar }: Props) {
  const [estadoEnvio, setEstadoEnvio] = useState<EstadoEnvio>('idle');
  const [mensaje, setMensaje] = useState('');
  const [listo, setListo] = useState(false);

  // Estados controlados para todos los campos para poder restaurarlos desde el borrador
  const [mision, setMision] = useState(diagnosticoActual?.mision ?? '');
  const [vision, setVision] = useState(diagnosticoActual?.vision ?? '');
  const [espacioFisico, setEspacioFisico] = useState<string | null>(
    diagnosticoActual?.espacio_fisico === true ? 'si' :
    diagnosticoActual?.espacio_fisico === false ? 'no' : null
  );
  const [infraestructura, setInfraestructura] = useState(diagnosticoActual?.infraestructura ?? '');
  const [espaciosDisponibles, setEspaciosDisponibles] = useState(diagnosticoActual?.espacios_disponibles ?? '');
  const [recursosExistentes, setRecursosExistentes] = useState(diagnosticoActual?.recursos_existentes ?? '');
  const [danosDetectados, setDanosDetectados] = useState(diagnosticoActual?.danos_detectados ?? '');
  const [necesidadesPrioritarias, setNecesidadesPrioritarias] = useState(diagnosticoActual?.necesidades_prioritarias ?? '');
  const [observaciones, setObservaciones] = useState(diagnosticoActual?.observaciones ?? '');
  const [raciones, setRaciones] = useState(diagnosticoActual?.raciones?.toString() || '');
  const [periodicidad, setPeriodicidad] = useState(diagnosticoActual?.periodicidad ?? '');

  // 2. Conectamos el Autoguardado (RNF20)
  const valoresActuales = {
    mision, vision, espacioFisico, infraestructura, espaciosDisponibles, 
    recursosExistentes, danosDetectados, necesidadesPrioritarias, 
    observaciones, raciones, periodicidad
  };

  const { estado: estadoAutoguardado, borrador, restaurar, descartar } = useAutoguardado({
    formulario: 'diagnostico',
    registroId: organizacionId,
    usuarioId,
    valores: valoresActuales,
    excluir: [] // No hay adjuntos ni campos legales que ocultar aquí
  });

  // Restaurar borrador inicial si existe (solo una vez). El hook lo entrega
  // despues del montaje, por eso se marca con una ref y no con `listo`.
  const restaurado = useRef(false);
  useEffect(() => {
    if (borrador && !restaurado.current) {
      restaurado.current = true;
       const recuperado = restaurar();
       if (recuperado) {
          if (recuperado.mision !== undefined) setMision(recuperado.mision as string);
          if (recuperado.vision !== undefined) setVision(recuperado.vision as string);
          if (recuperado.espacioFisico !== undefined) setEspacioFisico(recuperado.espacioFisico as string);
          if (recuperado.infraestructura !== undefined) setInfraestructura(recuperado.infraestructura as string);
          if (recuperado.espaciosDisponibles !== undefined) setEspaciosDisponibles(recuperado.espaciosDisponibles as string);
          if (recuperado.recursosExistentes !== undefined) setRecursosExistentes(recuperado.recursosExistentes as string);
          if (recuperado.danosDetectados !== undefined) setDanosDetectados(recuperado.danosDetectados as string);
          if (recuperado.necesidadesPrioritarias !== undefined) setNecesidadesPrioritarias(recuperado.necesidadesPrioritarias as string);
          if (recuperado.observaciones !== undefined) setObservaciones(recuperado.observaciones as string);
          if (recuperado.raciones !== undefined) setRaciones(recuperado.raciones as string);
          if (recuperado.periodicidad !== undefined) setPeriodicidad(recuperado.periodicidad as string);
       }
    }
    setListo(true);
  }, [borrador, restaurar]);

  const esComedor = tipoOrganizacion === TIPOS_ORGANIZACION.COMEDOR_MERENDERO;
  const requierePeriodicidad = Number(raciones) > 0;

  async function guardar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEstadoEnvio('loading');
    setMensaje('');

    const form = event.currentTarget;
    const formData = new FormData(form);
    
    formData.set('espacioFisico', espacioFisico === 'si' ? 'true' : 'false');
    formData.set('organizacionId', organizacionId);

    if (!esComedor) {
      formData.delete('raciones');
      formData.delete('periodicidad');
    } else {
      if (!formData.get('raciones')) {
        formData.delete('raciones');
      } else {
        formData.set('raciones', Number(formData.get('raciones')).toString());
      }
      if (!formData.get('periodicidad')) formData.delete('periodicidad');
    }

    const obj: any = Object.fromEntries(formData.entries());
    obj.espacioFisico = obj.espacioFisico === 'true';
    if (obj.raciones) obj.raciones = Number(obj.raciones);

    const { error } = await actions.diagnosticos.guardar(obj);

    if (error) {
      setEstadoEnvio('error');
      setMensaje(error.message || 'No se pudo guardar el diagnóstico.');
    } else {
      setEstadoEnvio('success');
      setMensaje('Diagnóstico guardado correctamente en el servidor.');
      descartar(); // Limpiamos el almacenamiento local porque ya está seguro en BD
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <fieldset disabled={!listo || !puedeEditar || estadoEnvio === 'loading'} className="space-y-4">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          
          {diagnosticoActual && diagnosticoActual.actualizado_por_perfil && (
             <div className="md:col-span-2 bg-fondo p-4 rounded-md border border-borde text-sm">
                <p className="font-semibold text-texto mb-1">Última actualización de este diagnóstico</p>
                <p className="text-texto">
                  Modificado el: <span className="font-medium">{new Date(diagnosticoActual.actualizado_en).toLocaleString('es')}</span> 
                  {' '}por <span className="font-medium">{diagnosticoActual.actualizado_por_perfil.nombre}</span>
                </p>
             </div>
          )}

          <div className="md:col-span-2 pb-1 border-b border-borde mt-2">
            <h3 className="text-base font-semibold text-texto">Identidad Institucional</h3>
          </div>

          <AreaTextoContador 
            label="Misión" 
            name="mision" 
            maxLength={500} 
            value={mision}
            onChange={(e: any) => setMision(e.target.value)}
          />
          <AreaTextoContador 
            label="Visión" 
            name="vision" 
            maxLength={500} 
            value={vision}
            onChange={(e: any) => setVision(e.target.value)}
          />

          <div className="md:col-span-2 pb-1 border-b border-borde mt-2">
            <h3 className="text-base font-semibold text-texto">Infraestructura y Recursos</h3>
          </div>

          <div className="flex flex-col gap-1 w-full">
             <span className="text-sm font-semibold text-texto">Existencia de espacio físico *</span>
             <div className="flex gap-6 mt-1">
               <label className="touch-target flex items-center gap-2 cursor-pointer">
                 <input 
                   type="radio" 
                   name="espacioFisicoStr" 
                   value="si" 
                   required 
                   checked={espacioFisico === 'si'}
                   onChange={() => setEspacioFisico('si')}
                   className="size-5 accent-marca-primario" 
                 />
                 <span className="text-base text-texto font-medium">Sí</span>
               </label>
               <label className="touch-target flex items-center gap-2 cursor-pointer">
                 <input 
                   type="radio" 
                   name="espacioFisicoStr" 
                   value="no" 
                   required 
                   checked={espacioFisico === 'no'}
                   onChange={() => setEspacioFisico('no')}
                   className="size-5 accent-marca-primario" 
                 />
                 <span className="text-base text-texto font-medium">No</span>
               </label>
             </div>
          </div>
          
          <AreaTextoContador 
            label="Características de la infraestructura" 
            name="infraestructura" 
            maxLength={500} 
            value={infraestructura}
            onChange={(e: any) => setInfraestructura(e.target.value)}
          />
          
          <AreaTextoContador 
            label="Espacios disponibles" 
            name="espaciosDisponibles" 
            maxLength={500} 
            value={espaciosDisponibles}
            onChange={(e: any) => setEspaciosDisponibles(e.target.value)}
          />
          
          <AreaTextoContador 
            label="Recursos existentes" 
            name="recursosExistentes" 
            maxLength={500} 
            value={recursosExistentes}
            onChange={(e: any) => setRecursosExistentes(e.target.value)}
          />

          <div className="md:col-span-2 pb-1 border-b border-borde mt-2">
            <h3 className="text-base font-semibold text-texto">Situación Actual</h3>
          </div>

          <AreaTextoContador 
            label="Daños detectados" 
            name="danosDetectados" 
            maxLength={500} 
            value={danosDetectados}
            onChange={(e: any) => setDanosDetectados(e.target.value)}
          />
          
          <AreaTextoContador 
            label="Necesidades prioritarias" 
            name="necesidadesPrioritarias" 
            maxLength={500} 
            value={necesidadesPrioritarias}
            onChange={(e: any) => setNecesidadesPrioritarias(e.target.value)}
          />

          <div className="md:col-span-2">
            <AreaTextoContador 
              label="Observaciones Generales" 
              name="observaciones" 
              maxLength={1000} 
              value={observaciones}
              onChange={(e: any) => setObservaciones(e.target.value)}
            />
          </div>

          {esComedor && (
            <>
          <div className="md:col-span-2 mt-2 pb-1 border-b border-borde">
            <h3 className="text-base font-semibold text-texto">Alimentación</h3>
          </div>

              <Campo 
                label="Raciones (Cantidad)" 
                name="raciones" 
                type="number" 
                min={1} 
                step={1} 
                value={raciones}
                onChange={(e) => setRaciones(e.target.value)}
                onKeyDown={(e) => { if (['e', 'E', '+', '-', '.', ','].includes(e.key)) e.preventDefault(); }} 
                placeholder="Deje vacío si no aplica." 
                className="min-h-[48px]"
              />
              
              <Selector 
                label="Periodicidad de las raciones" 
                name="periodicidad" 
                value={periodicidad}
                onChange={(e) => setPeriodicidad(e.target.value)}
                opciones={OPCIONES_PERIODICIDAD} 
                placeholder="Seleccione (si aplica)..." 
                required={requierePeriodicidad}
                className="min-h-[48px]"
              />
            </>
          )}

        </div>
      </fieldset>

      {/* 3. Panel Fijo Inferior: Botón de guardado e Indicador Autoguardado (Aporte Pareja 2) */}
      {puedeEditar && (
        <div className="border-t border-borde-suave bg-superficie pt-4 md:mt-8">
          <div className="mx-auto flex max-w-4xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
            
            <div className="flex items-center gap-3 text-sm text-texto-secundario">
              <span aria-live="polite">
                {TEXTO_AUTOGUARDADO[estadoAutoguardado]}
                {borrador && ` · Último borrador ${new Date(borrador.guardadoEn).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`}
              </span>
              {borrador && (
                <button type="button" onClick={descartar} className="touch-target underline">
                  Descartar borrador
                </button>
              )}
            </div>

            <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-end">
              <button type="submit" disabled={!listo || estadoEnvio === 'loading'} className={`${BOTON_PRIMARIO} w-full min-h-[48px] sm:w-auto`}>
                {estadoEnvio === 'loading' ? 'Guardando...' : 'Guardar Diagnóstico'}
              </button>
              
              {estadoEnvio === 'error' && <p role="alert" className={`${MENSAJE_ERROR} text-center`}>{mensaje}</p>}
              {estadoEnvio === 'success' && <p role="alert" className={`${MENSAJE_OK} text-center`}>{mensaje}</p>}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
