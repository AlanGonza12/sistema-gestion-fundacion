import { describe, expect, it, vi, beforeEach } from 'vitest';
import { verificarArchivoRespaldo } from './storage';
vi.mock('./storage', () => ({ verificarArchivoRespaldo: vi.fn() }));
import { clientePrueba } from './_cliente-prueba';
import { asociarRespaldo } from './respaldos';

const id = '86000000-0000-4000-8000-000000000001';
const valor = { donacionId: id, evidenciaId: id, tipoRespaldo: 'comprobante' as const };
const donacion = { id, pais_id: 'pais', organizacion_id: 'org' };
const ruta = `pais/org/evidencias/${id}.pdf`;
const ok = (data: unknown) => ({ data, error: null });
beforeEach(() => { vi.mocked(verificarArchivoRespaldo).mockReset().mockResolvedValue(undefined); });

describe('asociación de respaldos privados', () => {
  it('usa ruta de metadatos y autor de sesión; no modifica Donación ni estado', async () => {
    const { cliente, llamadas } = clientePrueba([ok(donacion), ok({ ruta_storage: ruta }), ok({ id })]);
    expect(await asociarRespaldo(cliente, { ...valor, rutaStorage: 'ruta-ajena', subidoPor: 'otro' } as never, 'sesion')).toEqual({ id });
    expect(llamadas.find((l) => l.metodo === 'insert')?.args[0]).toEqual({ donacion_id: id, tipo_respaldo: 'comprobante', ruta_storage: ruta, subido_por: 'sesion' });
    expect(llamadas).toContainEqual({ tabla: 'evidencias', metodo: 'eq', args: ['origen_id', id] });
    expect(llamadas).toContainEqual({ tabla: 'evidencias', metodo: 'eq', args: ['publicable', false] });
    expect(llamadas.some((l) => l.metodo === 'update')).toBe(false);
  });
  it('una evidencia ausente, pública, ajena o sin confirmar no genera un respaldo', async () => {
    const { cliente, llamadas } = clientePrueba([ok(donacion), ok(null)]);
    await expect(asociarRespaldo(cliente, valor, 'u')).rejects.toThrow('privada');
    expect(llamadas.some((l) => l.metodo === 'insert' || l.metodo === 'update')).toBe(false);
  });
  it.each(['otro/org/evidencias/archivo.pdf', `pais/org/evidencias/../${id}.pdf`, 'https://publico/archivo.pdf', 'pais/org/evidencias/archivo.pdf'])('rechaza ruta ajena al contrato: %s', async (ruta_storage) => {
    const { cliente, llamadas } = clientePrueba([ok(donacion), ok({ ruta_storage })]);
    await expect(asociarRespaldo(cliente, valor, 'u')).rejects.toThrow('contrato');
    expect(llamadas.some((l) => l.metodo === 'insert')).toBe(false);
  });
  it('rechaza Donación no visible y entrada manipulada', async () => {
    await expect(asociarRespaldo(clientePrueba([ok(null)]).cliente, valor, 'u')).rejects.toThrow('acceso');
    await expect(asociarRespaldo(clientePrueba([]).cliente, { ...valor, tipoRespaldo: 'enlace' } as never, 'u')).rejects.toThrow();
  });
  it('una asociación denegada no altera el registro principal', async () => {
    const { cliente, llamadas } = clientePrueba([ok(donacion), ok({ ruta_storage: ruta }), { data: null, error: { code: '42501' } }]);
    await expect(asociarRespaldo(cliente, valor, 'u')).rejects.toThrow('permiso');
    expect(llamadas.some((l) => l.metodo === 'update')).toBe(false);
  });
  it('carga incompleta o fallo de Storage impide asociar sin tocar la Donación', async () => {
    vi.mocked(verificarArchivoRespaldo).mockRejectedValue(new Error('Carga incompleta'));
    const { cliente, llamadas } = clientePrueba([ok(donacion), ok({ ruta_storage: ruta, tamano_bytes: 100, mime_type: 'application/pdf' })]);
    await expect(asociarRespaldo(cliente, valor, 'u')).rejects.toThrow('incompleta');
    expect(verificarArchivoRespaldo).toHaveBeenCalledWith(cliente, ruta, { tamanoBytes: 100, mimeType: 'application/pdf' });
    expect(llamadas.some((l) => l.metodo === 'insert' || l.metodo === 'update')).toBe(false);
  });
});
