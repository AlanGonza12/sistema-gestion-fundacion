import { useState } from 'react';
import { actions } from 'astro:actions';
import type { Pais } from '@/modules/paises/schemas';

interface Props {
  pais: Pais;
}

/** Activar o desactivar un pais (RF04, RNF26): nunca se borra. */
export default function BotonCambiarEstadoPais({ pais }: Props) {
  const [cargando, setCargando] = useState(false);
  const [activo, setActivo] = useState(pais.activo);

  async function toggleEstado() {
    const verbo = activo ? 'desactivar' : 'activar';
    if (!confirm(`¿Desea ${verbo} el país ${pais.nombre}?`)) return;

    setCargando(true);

    // Con accept: 'form', Astro interpreta un booleano como presencia del
    // campo: presente es true, ausente es false.
    const formData = new FormData();
    formData.append('id', pais.id);
    if (!activo) formData.append('activo', 'on');

    const { error } = await actions.paises.cambiarEstado(formData);
    setCargando(false);

    if (error) {
      alert(error.message);
      return;
    }

    setActivo(!activo);
  }

  return (
    <button
      type="button"
      onClick={toggleEstado}
      disabled={cargando}
      className="admin-tabla-estado touch-target inline-flex items-center justify-center disabled:opacity-50"
      title={activo ? 'Desactivar' : 'Activar'}
    >
      <span className={`admin-tabla-pill ${activo ? 'bg-urgencia-verde-fondo text-urgencia-verde' : 'bg-urgencia-rojo-fondo text-urgencia-rojo'}`}>
        {cargando ? '…' : activo ? 'Activo' : 'Inactivo'}
      </span>
    </button>
  );
}
