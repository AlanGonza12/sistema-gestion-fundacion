import { it, expect, vi } from 'vitest';
vi.mock('./session', () => ({ cerrarSesion: vi.fn() }));
vi.mock('./seguridad', () => ({ registrarLogout: vi.fn() }));
import { cerrarSesion } from './session';
import { registrarLogout } from './seguridad';
import { GET } from '@/pages/logout';
it('logout retira todas las cookies de Auth aunque fallen servicio y auditoría', async () => {
  vi.mocked(cerrarSesion).mockRejectedValue(new Error('Servicio no disponible'));
  vi.mocked(registrarLogout).mockRejectedValue(new Error('Auditoría no disponible'));
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  const cookies={delete:vi.fn()};
  try {
    const r=await GET({locals:{supabase:{},user:{id:'id',email:'ficticio@example.test'}},cookies,
      request:new Request('http://localhost/logout',{headers:{cookie:'sb-local-auth-token.0=a; sb-local-auth-token.1=b; preferencia=CL'}}),
      redirect:(url:string)=>new Response(null,{status:302,headers:{Location:url}})} as never);
    expect(r.headers.get('Location')).toBe('/login');
    expect(cookies.delete.mock.calls).toEqual([['sb-local-auth-token.0',{path:'/'}],['sb-local-auth-token.1',{path:'/'}]]);
  } finally {log.mockRestore();}
});
