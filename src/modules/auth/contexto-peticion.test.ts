import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { consultarContextoSesion } from './contexto-peticion';
import { GET } from '@/pages/api/sesion';
import { listarPaisesConsultables } from '@/modules/paises/contexto';
vi.mock('@/modules/paises/contexto', () => ({ listarPaisesConsultables: vi.fn() }));
const paises = [{ id: 'cl', codigo: 'CL', nombre: 'Chile', zonaHoraria: 'America/Santiago', esPrincipal: true, puedeEscribir: true }];
function cliente() {
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session: { user: { app_metadata: { rol: 'administrador' } } } }, error: null }),
    getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'usuario-verificado' } }, error: null }),
  };
  const rpc = vi.fn().mockResolvedValue({ data: { rol: 'coordinador', pais_id: 'cl', activo: true }, error: null });
  vi.mocked(listarPaisesConsultables).mockResolvedValue(paises);
  return { auth, rpc, client: { auth, rpc } as unknown as SupabaseClient<Database> };
}
afterEach(() => vi.clearAllMocks());
describe('contexto concurrente de petición', () => {
  it.each([{name:'AuthRetryableFetchError'}, {status:503}, {status:0}])('distingue caída temporal de Auth de una identidad rechazada: %j', async error => {
    const c=cliente(); c.auth.getUser.mockResolvedValue({data:{user:null},error});
    expect(await consultarContextoSesion(c.client)).toMatchObject({user:null,noDisponible:true});
  });
  it('marca el fallo temporal al renovar la sesión sin conceder acceso', async () => {
    const c=cliente();c.auth.getSession.mockResolvedValue({data:{session:null},error:{status:503}});
    expect(await consultarContextoSesion(c.client)).toMatchObject({user:null,noDisponible:true});
  });
  it('marca el fallo al comprobar permisos como no disponible', async () => {
    const c=cliente();c.rpc.mockResolvedValue({data:null,error:{message:'Red no disponible'}});
    expect(await consultarContextoSesion(c.client)).toMatchObject({perfil:null,noDisponible:true});
  });
  it.each([
    {locals:{user:null,rol:null,sesionNoDisponible:true},status:503},
    {locals:{user:null,rol:null,sesionNoDisponible:false},status:401},
    {locals:{user:{id:'ficticio'},rol:'administrador'},status:204},
  ])('el endpoint informa $status sin exponer datos de identidad', async ({locals,status}) => {
    const r=await GET({locals} as never);expect(r.status).toBe(status);expect(await r.text()).toBe('');
  });
  it('inicia perfil y países mientras getUser sigue pendiente y usa solo el rol verificado en BD', async () => {
    const c = cliente();
    let resolver!: (value: unknown) => void;
    c.auth.getUser.mockReturnValue(new Promise(resolve => { resolver = resolve; }));
    const pendiente = consultarContextoSesion(c.client);
    await vi.waitFor(() => expect(c.rpc).toHaveBeenCalledWith('perfil_actual'));
    expect(listarPaisesConsultables).toHaveBeenCalledWith(c.client);
    resolver({ data: { user: { id: 'usuario-verificado' } }, error: null });
    expect((await pendiente).perfil?.rol).toBe('coordinador');
  });
  it('no consulta datos de contexto sin sesión', async () => {
    const c = cliente();
    c.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect((await consultarContextoSesion(c.client)).user).toBeNull();
    expect(c.rpc).not.toHaveBeenCalled();
    expect(c.auth.getUser).not.toHaveBeenCalled();
  });
  it('no acepta perfil ni países si getUser rechaza la identidad', async () => {
    const c = cliente();
    c.auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'JWT inválido' } });
    expect(await consultarContextoSesion(c.client)).toEqual({ user: null, perfil: null, paises: [] });
  });
  it.each([
    { data: null, error: null },
    { data: { activo: false, rol: 'administrador' }, error: null },
    { data: { activo: true, rol: 'administrador' }, error: { message: 'Error SQL' } },
  ])('deniega perfil ausente, inactivo o fallido sin respaldo de claims: %j', async respuesta => {
    const c = cliente();
    c.rpc.mockResolvedValue(respuesta);
    const resultado = await consultarContextoSesion(c.client);
    expect(resultado.perfil).toBeNull();
    expect(resultado.paises).toEqual([]);
  });
  it('no cachea permisos entre peticiones con el mismo cliente', async () => {
    const c = cliente();
    expect((await consultarContextoSesion(c.client)).perfil).not.toBeNull();
    c.rpc.mockResolvedValue({ data: null, error: null });
    expect((await consultarContextoSesion(c.client)).perfil).toBeNull();
    expect(c.rpc).toHaveBeenCalledTimes(2);
  });
});
