import { describe, expect, it, vi } from 'vitest';
import type { Rol } from '@/lib/constants';
import { responderListadoVisible } from './visibilidad-http';
import type { CategoriaConContrato } from '@/modules/visibilidad/contratos';

const fila = { id: '11111111-1111-4111-8111-111111111111', tipoArchivo: 'imagen' };
const HEADER_CACHE = ['Cache-Control', 'CDN-Cache-Control', 'Vercel-CDN-Cache-Control'];

describe('respuesta directa de servidor (RF70/RF93)', () => {
  it.each([null, 'visitante', 'invitado', 'coordinador', 'administrador'] as const)(
    '%s: emite solo campos permitidos y cabeceras sin caché', async (rol) => {
      const consultar = vi.fn().mockResolvedValue([{ ...fila, autor: 'Persona privada',
        consentimiento: { menores: true }, ruta_storage: 'privada' }]);
      const response = await responderListadoVisible({ rol, categoria: 'multimedia_publicable', consultar });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ datos: [fila] });
      expect(consultar).toHaveBeenCalledOnce();
      for (const nombre of HEADER_CACHE) expect(response.headers.get(nombre)).toContain('no-store');
      expect(response.headers.get('Content-Type')).toContain('application/json');
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    },
  );

  it.each(['planes', '__proto__', 'constructor', 'datos_contacto'])(
    '%s: deniega la petición anónima antes de consultar', async (categoria) => {
      const consultar = vi.fn().mockResolvedValue([{ secreto: 'privado' }]);
      const response = await responderListadoVisible({ rol: null, categoria: categoria as CategoriaConContrato, consultar });
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: 'No autorizado' });
      expect(consultar).not.toHaveBeenCalled();
      for (const nombre of HEADER_CACHE) expect(response.headers.get(nombre)).toContain('no-store');
    },
  );

  it('un rol manipulado no obtiene siquiera información institucional', async () => {
    const consultar = vi.fn();
    const response = await responderListadoVisible({ rol: 'root' as Rol, categoria: 'institucional', consultar });
    expect(response.status).toBe(403);
    expect(consultar).not.toHaveBeenCalled();
  });

  it('un administrador no recibe passthrough de una categoría sin DTO', async () => {
    const consultar = vi.fn();
    const response = await responderListadoVisible({ rol: 'administrador', categoria: 'actas' as CategoriaConContrato, consultar });
    expect(response.status).toBe(500);
    expect(consultar).not.toHaveBeenCalled();
  });

  it('una fila inválida impide emitir el listado y no revela detalles de validación', async () => {
    const response = await responderListadoVisible({ rol: null, categoria: 'multimedia_publicable',
      consultar: async () => [fila, { id: 'correo-privado@ejemplo.test', tipoArchivo: 'imagen' }],
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'No se pudo preparar la respuesta' });
  });

  it('no propaga mensajes de la base ni los transforma en un listado vacío exitoso', async () => {
    const response = await responderListadoVisible({ rol: null, categoria: 'multimedia_publicable',
      consultar: async () => { throw new Error('SQL con correo secreto@ejemplo.test'); },
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'No se pudo consultar la información' });
  });

  it('no interpreta como HTML texto almacenado en contenido institucional', async () => {
    const response = await responderListadoVisible({ rol: null, categoria: 'institucional',
      consultar: async () => [{ nombre: 'FGE', descripcion: '<script>contenido</script>' }],
    });
    expect(response.headers.get('Content-Type')).toContain('application/json');
    expect(await response.json()).toEqual({ datos: [{ nombre: 'FGE', descripcion: '<script>contenido</script>' }] });
  });
});
