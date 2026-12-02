/**
 * Pruebas de invitados/persistencia.ts (RF09, RF10, RF69).
 *
 * Se simula solo el cliente Supabase (frontera externa).
 * Se verifica comportamiento observable: errores correctos,
 * datos persitidos, respuestas válidas o inválidas.
 */
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  crearRepositorioInvitados,
  resultadoRpcInvitados,
} from './persistencia';
import { ErrorInvitados, errorPersistenciaInvitados } from './errores';

/* ------------------------------------------------------------------ */
/* errorPersistenciaInvitados (codes → errores de usuario)            */
/* ------------------------------------------------------------------ */

describe('errorPersistenciaInvitados', () => {
  it('código 42501 → 403 (acceso denegado)', () => {
    const err = errorPersistenciaInvitados({ code: '42501' });
    expect(err.status).toBe(403);
    expect(err).toBeInstanceOf(ErrorInvitados);
  });

  it('código 40001 → 409 (conflicto de concurrencia)', () => {
    expect(errorPersistenciaInvitados({ code: '40001' }).status).toBe(409);
  });

  it('código 23505 → 409 (duplicado)', () => {
    expect(errorPersistenciaInvitados({ code: '23505' }).status).toBe(409);
  });

  it('código 23514 → 400 (restricción de check)', () => {
    expect(errorPersistenciaInvitados({ code: '23514' }).status).toBe(400);
  });

  it('código desconocido → 503 (servicio no disponible, fail-safe)', () => {
    // Nunca debe conceder acceso por defecto
    expect(errorPersistenciaInvitados({ code: 'OTRO' }).status).toBe(503);
    expect(errorPersistenciaInvitados({}).status).toBe(503);
  });
});

/* ------------------------------------------------------------------ */
/* resultadoRpcInvitados                                              */
/* ------------------------------------------------------------------ */

describe('resultadoRpcInvitados', () => {
  it('lanza ErrorInvitados cuando la RPC devuelve error', async () => {
    const rpc = Promise.resolve({ data: null, error: { code: '42501' } });
    await expect(resultadoRpcInvitados(rpc, z.literal(true))).rejects.toBeInstanceOf(ErrorInvitados);
  });

  it('lanza ErrorInvitados 503 cuando el dato no cumple el schema', async () => {
    const rpc = Promise.resolve({ data: 'datos-raros', error: null });
    const err = await resultadoRpcInvitados(rpc, z.literal(true)).catch((e) => e);
    expect(err).toBeInstanceOf(ErrorInvitados);
    expect((err as ErrorInvitados).status).toBe(503);
  });

  it('devuelve el dato validado cuando la RPC tiene éxito', async () => {
    const rpc = Promise.resolve({ data: true, error: null });
    const res = await resultadoRpcInvitados(rpc, z.literal(true));
    expect(res).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* crearRepositorioInvitados                                          */
/* ------------------------------------------------------------------ */

function mkRpcCliente(respuestas: Record<string, { data: unknown; error: unknown }> = {}) {
  return {
    rpc: vi.fn((nombre: string) => Promise.resolve(respuestas[nombre] ?? { data: true, error: null })),
  } as any;
}

const emisionMock = {
  accesoId: 'a0000000-0000-4000-8000-000000000001',
  emisionId: 'e0000000-0000-4000-8000-000000000001',
  solicitudId: 'c0000000-0000-4000-8000-000000000001',
  nombre: 'Ana Perez',
  correo: 'ana@ejemplo.test',
};

describe('crearRepositorioInvitados', () => {
  it('solicitar llama solicitar_acceso_invitado con los parámetros correctos', async () => {
    const cliente = mkRpcCliente({ solicitar_acceso_invitado: { data: true, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    await repo.solicitar({ nombre: 'Ana', correo: 'ana@ejemplo.test', institucion: null, motivo: null });
    expect(cliente.rpc).toHaveBeenCalledWith('solicitar_acceso_invitado', expect.objectContaining({
      p_nombre: 'Ana',
      p_correo: 'ana@ejemplo.test',
    }));
  });

  it('solicitar lanza ErrorInvitados cuando la RPC falla', async () => {
    const cliente = mkRpcCliente({ solicitar_acceso_invitado: { data: null, error: { code: '42501' } } });
    const repo = crearRepositorioInvitados(cliente);
    await expect(repo.solicitar({ nombre: 'Ana', correo: 'ana@e.test', institucion: null, motivo: null })).rejects.toBeInstanceOf(ErrorInvitados);
  });

  it('decidir llama decidir_solicitud_invitado y devuelve la emisión validada', async () => {
    const cliente = mkRpcCliente({ decidir_solicitud_invitado: { data: emisionMock, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    const resultado = await repo.decidir(
      { solicitudId: 'c0000000-0000-4000-8000-000000000001', decision: 'aprobar' },
      { tokenHash: 'abc', emisionId: 'e0000000-0000-4000-8000-000000000001' }
    );
    expect(resultado).toMatchObject({ nombre: 'Ana Perez', correo: 'ana@ejemplo.test' });
    expect(cliente.rpc).toHaveBeenCalledWith('decidir_solicitud_invitado', expect.objectContaining({
      p_decision: 'aprobar',
    }));
  });

  it('decidir devuelve null cuando la RPC devuelve null (decisión rechazada)', async () => {
    const cliente = mkRpcCliente({ decidir_solicitud_invitado: { data: null, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    const resultado = await repo.decidir(
      { solicitudId: 'c0000000-0000-4000-8000-000000000001', decision: 'rechazar' },
      { tokenHash: 'abc', emisionId: 'e0000000-0000-4000-8000-000000000001' }
    );
    expect(resultado).toBeNull();
  });

  it('decidir lanza ErrorInvitados 503 si la respuesta no cumple el schema de emisión', async () => {
    // Respuesta estructuralmente inválida (falta accesoId)
    const cliente = mkRpcCliente({ decidir_solicitud_invitado: { data: { nombre: 'incompleto' }, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    const err = await repo.decidir(
      { solicitudId: 'c0000000-0000-4000-8000-000000000001', decision: 'aprobar' },
      { tokenHash: 'abc', emisionId: 'e0000000-0000-4000-8000-000000000001' }
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ErrorInvitados);
    expect((err as ErrorInvitados).status).toBe(503);
  });

  it('reemitir llama reemitir_acceso_invitado y valida la emisión retornada', async () => {
    const cliente = mkRpcCliente({ reemitir_acceso_invitado: { data: emisionMock, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    const resultado = await repo.reemitir(
      'c0000000-0000-4000-8000-000000000001',
      { tokenHash: 'xyz', emisionId: 'e0000000-0000-4000-8000-000000000001' }
    );
    expect(resultado.correo).toBe('ana@ejemplo.test');
  });

  it('confirmarEnvio pasa todos los parámetros a confirmar_envio_invitado', async () => {
    const cliente = mkRpcCliente({ confirmar_envio_invitado: { data: true, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    await repo.confirmarEnvio({
      accesoId: 'a0000000-0000-4000-8000-000000000001',
      emisionId: 'e0000000-0000-4000-8000-000000000001',
      enviado: true,
      proveedorId: 'msg-123',
    });
    expect(cliente.rpc).toHaveBeenCalledWith('confirmar_envio_invitado', expect.objectContaining({
      p_enviado: true,
      p_proveedor_id: 'msg-123',
    }));
  });

  it('confirmarEnvio pasa proveedorId como undefined cuando es null', async () => {
    const cliente = mkRpcCliente({ confirmar_envio_invitado: { data: true, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    await repo.confirmarEnvio({
      accesoId: 'a0000000-0000-4000-8000-000000000001',
      emisionId: 'e0000000-0000-4000-8000-000000000001',
      enviado: false,
      proveedorId: null,
    });
    expect(cliente.rpc).toHaveBeenCalledWith('confirmar_envio_invitado', expect.objectContaining({
      p_enviado: false,
      p_proveedor_id: undefined,
    }));
  });

  it('revocar llama revocar_acceso_invitado con el id correcto', async () => {
    const cliente = mkRpcCliente({ revocar_acceso_invitado: { data: true, error: null } });
    const repo = crearRepositorioInvitados(cliente);
    await repo.revocar('c0000000-0000-4000-8000-000000000001');
    expect(cliente.rpc).toHaveBeenCalledWith('revocar_acceso_invitado', {
      p_solicitud_id: 'c0000000-0000-4000-8000-000000000001',
    });
  });

  it('revocar lanza ErrorInvitados cuando la RPC devuelve error 42501', async () => {
    const cliente = mkRpcCliente({ revocar_acceso_invitado: { data: null, error: { code: '42501' } } });
    const repo = crearRepositorioInvitados(cliente);
    const err = await repo.revocar('c0000000-0000-4000-8000-000000000001').catch((e) => e);
    expect(err).toBeInstanceOf(ErrorInvitados);
    expect((err as ErrorInvitados).status).toBe(403);
  });
});
