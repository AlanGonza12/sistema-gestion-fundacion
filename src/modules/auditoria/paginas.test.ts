import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { transform } from '@astrojs/compiler-rs';
import ts from 'typescript';
import { experimental_AstroContainer } from 'astro/container';
import * as runtime from 'astro/compiler-runtime';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { JSDOM } from 'jsdom';
import * as consultasAuditoria from './queries';
import * as schemasAuditoria from './schemas';
import * as consultasPrivacidad from '../privacidad/queries';
import * as permisos from '../auth/permisos';
import * as constantes from '@/lib/constants';
import { clientePrueba } from '../donaciones/_cliente-prueba';

// Compila y renderiza las páginas reales. Solo se sustituye el layout y los
// destinos de Actions; las guardas, consultas y HTML se ejecutan sin BD/red.
function compilar(source: string, filename: string, imports: Record<string, unknown> = {}) {
  // Las mismas opciones de runtime que usa Astro 7 al compilar páginas.
  const code = transform(source, { filename, internalURL: 'astro/compiler-runtime', resultScopedSlot: true, resolvePath: (specifier) => specifier }).code;
  const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} as { default: AstroComponentFactory } };
  new Function('exports', 'require', js)(module.exports, (id: string) => {
    if (id === 'astro/compiler-runtime') return runtime;
    if (id in imports) return imports[id];
    throw new Error(`Import de prueba no previsto: ${id}`);
  });
  return module.exports.default;
}
const layout = { __esModule: true, default: compilar('<main><slot /></main>', 'layout-prueba.astro') };
const actions = { privacidad: { crear: '?_action=privacidad.crear', resolver: '?_action=privacidad.resolver' } };
const imports = {
  '@/styles/administracion.css': {},
  '@/layouts/AdminLayout.astro': layout,
  '@/layouts/AppLayout.astro': layout,
  '@/modules/auditoria/queries': consultasAuditoria,
  '@/modules/auditoria/schemas': schemasAuditoria,
  '@/modules/privacidad/queries': consultasPrivacidad,
  '@/modules/auth/permisos': permisos,
  '@/lib/constants': constantes,
  'astro:actions': { actions },
};
const auditoria = compilar(readFileSync(new URL('../../pages/admin/auditoria/index.astro', import.meta.url), 'utf8'), 'auditoria.astro', imports);
const privacidad = compilar(readFileSync(new URL('../../pages/app/privacidad/index.astro', import.meta.url), 'utf8'), 'privacidad.astro', imports);
const id = '11111111-1111-4111-8111-111111111111';
const paisId = '22222222-2222-4222-8222-222222222222';
const solicitud = { id, tipo: 'eliminacion', solicitante: 'Persona ficticia', datos_afectados: '<script>no ejecutar</script>', detalle: 'Detalle ficticio', pais_id: paisId, responsable_id: id, registrada_por: id, estado: 'en_revision', resolucion: 'Verificación pendiente', creado_en: '2026-10-26T10:00:00Z', actualizado_en: '2026-10-26T11:00:00Z', resuelto_en: null, version: 7 };

function locals(cliente: unknown, rol: App.Locals['rol'] = 'administrador', user: unknown = { id }) {
  return { supabase: cliente, rol, user, paises: [], paisId, paisActivoId: null } as App.Locals;
}
async function render(component: AstroComponentFactory, contexto: App.Locals, search = '') {
  const container = await experimental_AstroContainer.create();
  return container.renderToResponse(component, { request: new Request('https://fge.test/prueba' + search), locals: contexto });
}
function clientePrivacidad(filas = [solicitud], puedeEscribir = true) {
  const prueba = clientePrueba([
    { data: filas, error: null },
    { data: [{ id, nombre: 'Responsable visible' }], error: null },
    { data: [{ id: paisId, nombre: 'Chile', activo: true }], error: null },
  ]);
  const rpc = async () => ({ data: puedeEscribir, error: null });
  return { ...prueba, cliente: Object.assign(prueba.cliente, { rpc }) };
}

describe('guardas y render SSR de auditoría y RF99', () => {
  it.each([['administrador', null, '/login'], ['coordinador', { id }, '/app'], ['invitado', { id }, '/app'], [null, { id }, '/app']] as const)('auditoría deniega %s antes de consultar', async (rol, user, destino) => {
    const { cliente, llamadas } = clientePrueba([]);
    const response = await render(auditoria, locals(cliente, rol, user));
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(destino);
    expect(llamadas).toEqual([]);
  });

  it('auditoría muestra IDs históricos y países inactivos sin depender del selector actual', async () => {
    const { cliente } = clientePrueba([
      { data: [{ id, usuario_id: id, pais_id: paisId, rol: 'coordinador', operacion: 'UPDATE', tabla: 'organizaciones', registro_id: id, datos_anteriores: null, datos_nuevos: { nombre: 'Registro histórico' }, ip: null, creado_en: '2026-10-26T11:00:00Z' }], error: null, count: 1 },
      { data: [], error: null }, // sugerencias de usuarios
      { data: [{ id: paisId, nombre: 'País desactivado', codigo: 'CL' }], error: null }, // sugerencias de países
      { data: [], error: null }, // nombre de usuario ya no disponible
      { data: [{ id: paisId, nombre: 'País desactivado', codigo: 'CL' }], error: null },
    ]);
    const response = await render(auditoria, locals(cliente), `?usuarioId=${id}&paisId=${paisId}`);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('Usuario ' + id);
    expect(html).toContain('País desactivado');
    expect(html).toContain('Registro histórico');
    expect(html).toContain('href="/app/privacidad"');
    expect(new JSDOM(html).window.document.querySelector('input[name="usuarioId"]')?.getAttribute('value')).toBe(id);
    expect(new JSDOM(html).window.document.querySelectorAll('form[method="POST"]')).toHaveLength(0);
  });

  it('auditoría devuelve 400 sin consultar para filtros inválidos y 503 para errores RLS/servicio', async () => {
    const invalido = clientePrueba([]);
    expect((await render(auditoria, locals(invalido.cliente), '?usuarioId=invalido')).status).toBe(400);
    expect(invalido.llamadas).toEqual([]);
    const fallido = clientePrueba([{ data: null, error: { code: '42501', message: 'detalle SQL interno' } }, { data: [], error: null }, { data: [], error: null }]);
    const response = await render(auditoria, locals(fallido.cliente));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('detalle SQL interno');
  });

  it.each([['administrador', null], ['invitado', { id }], ['visitante', { id }], [null, { id }]] as const)('RF99 deniega %s antes de leer datos personales', async (rol, user) => {
    const { cliente, llamadas } = clientePrueba([]);
    const response = await render(privacidad, locals(cliente, rol, user));
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(user ? '/app' : '/login?redirect=%2Fapp%2Fprivacidad');
    expect(llamadas).toEqual([]);
  });

  it.each(['administrador', 'coordinador'] as const)('RF99 permite %s con consultas de sesión y versión de servidor', async (rol) => {
    const { cliente, llamadas } = clientePrivacidad();
    const response = await render(privacidad, locals(cliente, rol));
    const html = await response.text();
    const dom = new JSDOM(html).window.document;
    expect(response.status).toBe(200);
    for (const cabecera of ['Cache-Control', 'CDN-Cache-Control', 'Vercel-CDN-Cache-Control']) expect(response.headers.get(cabecera)).toBe('no-store');
    expect(dom.querySelector('form[action="?_action=privacidad.crear"]')).not.toBeNull();
    const form = dom.querySelector('form[action="?_action=privacidad.resolver"]')!;
    expect(form.querySelector('input[name="version"]')?.getAttribute('value')).toBe('7');
    expect(form.querySelector('input[name="id"]')?.getAttribute('value')).toBe(id);
    expect(form.querySelector('textarea[name="resolucion"]')?.textContent).toBe('Verificación pendiente');
    expect(dom.querySelector('script')).toBeNull();
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('No borra ni modifica por sí solo');
    expect(llamadas).toContainEqual({ tabla: 'perfiles', metodo: 'eq', args: ['activo', true] });
    expect(llamadas.filter((l) => l.tabla === 'solicitudes_datos_personales' && l.metodo === 'eq')).toEqual([]);
    expect(llamadas.some((l) => ['insert', 'update', 'delete'].includes(l.metodo))).toBe(false);
  });

  it('RF99 muestra otro ámbito en consulta y no ofrece una escritura denegada por la BD', async () => {
    const { cliente } = clientePrivacidad([solicitud], false);
    const response = await render(privacidad, locals(cliente, 'coordinador'));
    const dom = new JSDOM(await response.text()).window.document;
    expect(response.status).toBe(200);
    expect(dom.querySelector('article')).not.toBeNull();
    expect(dom.querySelector('form[action="?_action=privacidad.resolver"]')).toBeNull();
    expect(dom.querySelector('fieldset[disabled]')).not.toBeNull();
  });

  it('RF99 conserva la solicitud sin responsable visible y obliga a elegir uno activo', async () => {
    const { cliente } = clientePrivacidad([{ ...solicitud, responsable_id: paisId }]);
    const response = await render(privacidad, locals(cliente));
    const html = await response.text();
    expect(html).toContain('ID ' + paisId);
    const dom = new JSDOM(html).window.document;
    const select = dom.querySelector('form[action="?_action=privacidad.resolver"] select[name="responsableId"]')!;
    expect(select.hasAttribute('required')).toBe(true);
    expect(select.querySelector(`option[value="${paisId}"]`)).toBeNull();
  });

  it('RF99 avisa del conflicto y muestra la versión actual sin reintentar la Action', async () => {
    const { cliente } = clientePrivacidad();
    const contexto = Object.assign(locals(cliente), { _actionPayload: { actionName: 'privacidad.resolver', actionResult: { type: 'error', status: 409, body: JSON.stringify({ type: 'AstroActionError', code: 'CONFLICT', message: 'detalle interno' }) } } });
    const response = await render(privacidad, contexto);
    const html = await response.text();
    expect(response.status).toBe(409);
    expect(html).toContain('Otra persona modificó esta solicitud');
    expect(html).toContain('value="7"');
    expect(html).not.toContain('detalle interno');
  });

  it('RF99 muestra un fallo de consulta como 503 sin datos internos', async () => {
    const { cliente } = clientePrueba([{ data: null, error: { message: 'detalle SQL interno' } }, { data: [], error: null }, { data: [], error: null }]);
    const response = await render(privacidad, locals(cliente));
    expect(response.status).toBe(503);
    const html = await response.text();
    expect(html).toContain('No se pudieron cargar');
    expect(html).not.toContain('detalle SQL interno');
  });
});
