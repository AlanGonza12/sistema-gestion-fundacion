import { describe, expect, it } from 'vitest';
import { altaCoordinadorSchema, cambiarEstadoUsuarioSchema } from './schemas';

const usuario = {
  correo: 'coord@fge.test',
  nombre: 'Coordinadora Chile',
  password: 'prueba2026',
  paisId: '00000000-0000-4000-8000-000000000001',
};

describe('usuarios', () => {
  it('exige pais principal al crear un Coordinador', () => {
    expect(altaCoordinadorSchema.safeParse(usuario).success).toBe(true);
    expect(altaCoordinadorSchema.safeParse({ ...usuario, paisId: '' }).success).toBe(false);
  });

  it('convierte explicitamente el estado recibido por formulario', () => {
    const id = '10000000-0000-4000-8000-000000000001';
    expect(cambiarEstadoUsuarioSchema.parse({ id, activo: 'false' }).activo).toBe(false);
    expect(cambiarEstadoUsuarioSchema.parse({ id, activo: 'true' }).activo).toBe(true);
  });
});
