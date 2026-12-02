import { describe, expect, it } from 'vitest';
import { cabecerasInvitados, exigirAdministradorInvitados, exigirOrigenInvitados, presentarErrorInvitados } from './http';
import { errorPersistenciaInvitados } from './errores';
import { enlaceInvitado } from './secretos';

describe('frontera HTTP y secretos de Invitados', () => {
  it('rechaza POST de otro origen y peticiones sin origen', () => {
    for (const origin of ['https://ajeno.test', 'null', null]) {
      const request = new Request('https://fge.test/invitado', { method: 'POST', headers: origin ? { origin } : {} });
      expect(() => exigirOrigenInvitados({ request, url: new URL(request.url) })).toThrow('autorizada');
    }
    const request = new Request('https://fge.test/invitado', { method: 'POST', headers: { origin: 'https://fge.test' } });
    expect(() => exigirOrigenInvitados({ request, url: new URL(request.url) })).not.toThrow();
  });
  it('la gestión exige identidad y rol de administrador resueltos por el servidor', () => {
    for (const rol of ['invitado', 'coordinador', null]) {
      expect(() => exigirAdministradorInvitados({ user: { id: 'id' }, rol } as App.Locals)).toThrow();
    }
    expect(() => exigirAdministradorInvitados({ user: null, rol: 'administrador' } as App.Locals)).toThrow();
  });
  it('no transmite errores SQL ni mensajes del proveedor al visitante', () => {
    expect(presentarErrorInvitados(new Error('clave-secreta'))).toEqual({ mensaje: 'No se pudo completar la operación. Intenta más tarde.', status: 503 });
    expect(errorPersistenciaInvitados({ code: '42501' }).status).toBe(403);
    expect(errorPersistenciaInvitados({ code: '40001' }).status).toBe(409);
  });
  it('el enlace transporta el secreto solo en fragmento y fija su destino', () => {
    const url = new URL(enlaceInvitado('https://fge.test/otra?privado=1', 'a'.repeat(64)));
    expect(url.pathname).toBe('/invitado/entrar'); expect(url.search).toBe('');
    expect(url.hash).toContain('token=');
    expect(() => enlaceInvitado('javascript:alert(1)', 'a'.repeat(64))).toThrow();
  });
  it('las respuestas de sesión y administración excluyen caché, referer e indexación', () => {
    const headers = new Headers(); cabecerasInvitados(headers);
    for (const name of ['Cache-Control', 'CDN-Cache-Control', 'Vercel-CDN-Cache-Control']) expect(headers.get(name)).toBe('no-store');
    expect(headers.get('Referrer-Policy')).toBe('same-origin');
    expect(headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
  });
});
