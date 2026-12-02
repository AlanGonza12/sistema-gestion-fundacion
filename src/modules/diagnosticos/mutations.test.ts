import { describe, it, expect, vi } from 'vitest';
import { guardarDiagnostico } from './mutations';
import * as queries from './queries';
import * as orgQueries from '../organizaciones/queries';

describe('diagnosticos/mutations (RF27, RF76, RNF38)', () => {
  it('inserta nuevo diagnóstico resolviendo el país de la organización si no existe previo', async () => {
    vi.spyOn(queries, 'obtenerDiagnosticoActual').mockResolvedValue(null as any);
    vi.spyOn(orgQueries, 'obtenerFichaOrganizacion').mockResolvedValue({
      id: 'org-1',
      pais_id: 'pais-cl',
    } as any);

    const insertMock = vi.fn().mockResolvedValue({ error: null });
    const client = {
      from: vi.fn().mockReturnValue({
        insert: insertMock,
      }),
    } as any;

    await guardarDiagnostico(
      client,
      {
        organizacionId: 'org-1',
        espacioFisico: true,
        mision: 'Nuestra misión',
      },
      'usuario-1'
    );

    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        organizacion_id: 'org-1',
        pais_id: 'pais-cl',
        actualizado_por: 'usuario-1',
      })
    );
  });

  it('actualiza diagnóstico existente cuando ya existía previo', async () => {
    vi.spyOn(queries, 'obtenerDiagnosticoActual').mockResolvedValue({
      id: 'diag-existente',
      organizacion_id: 'org-1',
    } as any);

    const client = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: [{ id: 'diag-existente' }], error: null }),
          }),
        }),
      }),
    } as any;

    await expect(
      guardarDiagnostico(
        client,
        {
          organizacionId: 'org-1',
          espacioFisico: false,
        },
        'usuario-1'
      )
    ).resolves.not.toThrow();
  });

  it('lanza error de permisos si la base responde código 42501', async () => {
    vi.spyOn(queries, 'obtenerDiagnosticoActual').mockResolvedValue(null as any);
    vi.spyOn(orgQueries, 'obtenerFichaOrganizacion').mockResolvedValue({
      id: 'org-1',
      pais_id: 'pais-otro',
    } as any);

    const client = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockResolvedValue({ error: { code: '42501' } }),
      }),
    } as any;

    await expect(
      guardarDiagnostico(
        client,
        {
          organizacionId: 'org-1',
          espacioFisico: true,
        },
        'usuario-1'
      )
    ).rejects.toThrow('No tiene permiso para modificar diagnósticos de este país.');
  });
});
