import { useEffect, useState } from 'react';
import { actions } from 'astro:actions';
import Etiqueta from '@/components/ui/Etiqueta';
import type { ProgramaConLineas } from '@/modules/programas/queries';

export default function BotonEstadoPrograma({ programa }: { programa: ProgramaConLineas }) {
  const [cargando, setCargando] = useState(false);
  const [estado, setEstado] = useState(programa.estado);
  const [listo, setListo] = useState(false);
  useEffect(() => setListo(true), []);

  async function cambiar() {
    const siguiente = estado === 'activo' ? 'cerrado' : 'activo';
    const mensaje = siguiente === 'cerrado'
      ? 'El Programa dejará de estar disponible para nuevos planes. Su historial se conservará.'
      : 'El Programa volverá a estar disponible para nuevas vinculaciones y planes.';
    if (!confirm(`${mensaje}\n\n¿Desea continuar?`)) return;

    setCargando(true);
    const datos = new FormData();
    datos.set('id', programa.id);
    datos.set('estado', siguiente);
    const { error } = await actions.programas.cambiarEstado(datos);
    setCargando(false);
    if (error) return alert(error.message);
    setEstado(siguiente);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <span role="status">
        <Etiqueta texto={estado === 'activo' ? 'Activo' : 'Cerrado'} variante={estado === 'activo' ? 'verde' : 'neutro'} />
      </span>
      <button
        type="button"
        onClick={cambiar}
        disabled={!listo || cargando}
        aria-busy={cargando}
        className="touch-target rounded-md px-2 text-sm font-bold text-marca-primario hover:underline disabled:opacity-60"
      >
        {cargando ? 'Guardando…' : estado === 'activo' ? 'Cerrar programa' : 'Reabrir programa'}
      </button>
    </div>
  );
}
