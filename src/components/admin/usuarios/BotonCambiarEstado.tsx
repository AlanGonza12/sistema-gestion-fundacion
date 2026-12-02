import { useState } from 'react';
import { actions } from 'astro:actions';
import { ROLES } from '@/lib/constants';
import type { Usuario } from '@/modules/usuarios/schemas';

interface Props {
  usuario: Usuario;
}

/**
 * Activar o desactivar una cuenta (RF03, RNF26). La cuenta de Administrador
 * no se toca desde aqui (RF68); la base ademas impide dejar el sistema sin
 * ninguna activa (migracion 0018).
 */
export default function BotonCambiarEstado({ usuario }: Props) {
  const [cargando, setCargando] = useState(false);
  const [activo, setActivo] = useState(usuario.activo);

  if (usuario.rol === ROLES.ADMINISTRADOR) {
    return (
      <span className="admin-tabla-pill bg-slate-100 text-slate-600">
        Administrador
      </span>
    );
  }

  async function toggleEstado() {
    const verbo = activo ? 'desactivar' : 'activar';
    if (!confirm(`¿Desea ${verbo} la cuenta de ${usuario.nombre}?`)) return;

    setCargando(true);

    // Con accept: 'form', Astro interpreta un booleano como presencia del
    // campo: presente es true, ausente es false.
    const formData = new FormData();
    formData.append('id', usuario.id);
    if (!activo) formData.append('activo', 'on');

    const { error } = await actions.usuarios.cambiarEstado(formData);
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
        {cargando ? '…' : activo ? 'Activa' : 'Inactiva'}
      </span>
    </button>
  );
}
