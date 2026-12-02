import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

try { process.loadEnvFile('.env'); } catch { /* CI/runner también pueden inyectar las variables. */ }
const api = process.env.PUBLIC_SUPABASE_URL ?? '';
const key = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
const ciAislado = Boolean(process.env.CI) && process.env.E2E_AUTH === '1';
test.use({ actionTimeout: 15_000 });
test.describe('S6-T01: RF103 en interfaz y persistencia real', () => {
  test.skip(process.env.E2E_RF103 !== '1' && !ciAislado, 'Requiere un destino local descartable expresamente habilitado.');
  test.beforeAll(() => {
    const permitido = ['http://127.0.0.1:55421', 'http://127.0.0.1:55721'].includes(api) || (ciAislado && api === 'http://127.0.0.1:55321');
    if (!permitido) throw new Error('Usa el stack descartable 55421/55721 o el stack efímero de CI, nunca demo ni Cloud.');
  });
  type Fixture = { headers: Record<string,string>; programa: string; otro: string; lineas: string[]; plan: string; responsable: string; acciones: string[] };
  async function preparar(request: APIRequestContext): Promise<Fixture> {
    const login = await request.post(`${api}/functions/v1/auth-login`, {
      headers: { apikey: key }, data: { email: 'admin@fge.org', password: 'fge2026' },
    });
    expect(login.status(), 'La preparación RF103 requiere auth-login HTTP 200 en el stack aislado.').toBe(200);
    const headers = { apikey: key, Authorization: `Bearer ${(await login.json()).access_token}` };
    async function uno(tabla: string, filtro: string) {
      const r = await request.get(`${api}/rest/v1/${tabla}?select=*&${filtro}&limit=1`, { headers });
      expect(r.ok()).toBe(true); const rows = await r.json(); expect(rows).toHaveLength(1); return rows[0];
    }
    const pais = await uno('paises', 'codigo=eq.CL');
    const org = await uno('organizaciones', `pais_id=eq.${pais.id}&eliminado_en=is.null&estado=eq.activa`);
    const responsable = await uno('perfiles', `pais_id=eq.${pais.id}&rol=eq.coordinador&activo=eq.true`);
    async function crear(tabla: string, data: Record<string,unknown>) {
      const r = await request.post(`${api}/rest/v1/${tabla}`, { headers: { ...headers, Prefer: 'return=representation' }, data });
      expect(r.ok(), `No se pudo crear fixture ${tabla}: HTTP ${r.status()}`).toBe(true);
      return (await r.json())[0].id as string;
    }
    const sufijo = randomUUID();
    const programas: string[] = [];
    for (const nombre of ['Origen', 'Destino']) programas.push(await crear('programas', {
      nombre: `RF103 ${nombre} ${sufijo}`, objetivo_general: 'Objetivo ficticio', objetivos_especificos: 'Objetivos ficticios',
      descripcion: 'Fixture descartable S6-T01', resultados_esperados: 'Resultado ficticio',
    }));
    const lineas: string[] = [];
    for (let i = 0; i < 2; i++) lineas.push(await crear('lineas_accion', {
      programa_id: programas[0], nombre: `Línea ${i+1}`, resultado_esperado: 'Resultado ficticio', orden: i,
    }));
    const plan = await crear('planes', { organizacion_id: org.id, programa_id: programas[0], pais_id: pais.id,
      nombre: `Plan RF103 ${sufijo}`, situacion: 'Prueba controlada', objetivo_general: 'Objetivo ficticio',
      objetivos_especificos: 'Objetivos ficticios', resultado_esperado: 'Resultado ficticio', responsable_id: responsable.id,
      fecha_inicio: '2026-10-01', fecha_termino: '2026-12-31' });
    return { headers, programa: programas[0], otro: programas[1], lineas, plan, responsable: responsable.id, acciones: [] };
  }
  async function cambiar(request: APIRequestContext, f: Fixture, tabla: string, id: string, data: Record<string,unknown>) {
    const r = await request.patch(`${api}/rest/v1/${tabla}?id=eq.${id}`, { headers: f.headers, data });
    expect(r.ok()).toBe(true);
  }
  async function filas(request: APIRequestContext, f: Fixture, tabla: string, filtro: string) {
    const r = await request.get(`${api}/rest/v1/${tabla}?${filtro}`, { headers: f.headers });
    expect(r.ok()).toBe(true); return await r.json();
  }
  async function limpiar(request: APIRequestContext, f: Fixture) {
    // Borrado lógico únicamente de fixtures propios; conserva la auditoría inmutable.
    for (const id of f.acciones) await cambiar(request, f, 'acciones', id, { eliminado_en: new Date().toISOString(), linea_accion_id: null });
    await cambiar(request, f, 'planes', f.plan, { eliminado_en: new Date().toISOString() });
    for (const id of f.lineas) await cambiar(request, f, 'lineas_accion', id, { eliminado_en: new Date().toISOString() });
    for (const id of [f.programa, f.otro]) await cambiar(request, f, 'programas', id, { eliminado_en: new Date().toISOString() });
  }
  async function entrar(page: Page) {
    await page.goto('/login'); await page.getByLabel('Correo electrónico').fill('admin@fge.org');
    await page.getByLabel('Contraseña').fill('fge2026'); await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
  }
  async function editar(page: Page, f: Fixture, id: string, linea: string, nombre?: string) {
    await page.goto(`/app/planes/${f.plan}/acciones/${id}/editar`);
    await expect(page.getByRole('heading', { name: 'Editar Acción', exact: true })).toBeVisible();
    await page.locator('astro-island[component-url*="FormularioAccion"][ssr]').waitFor({ state: 'detached' });
    await page.getByRole('combobox', { name: 'Selector de línea de acción' }).selectOption(linea);
    if (nombre) await page.getByRole('textbox', { name: 'Nombre de la Acción', exact: true }).fill(nombre);
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/app/planes/${f.plan}#acciones$`));
  }
  test('NULL, añadir/cambiar/quitar, histórico archivado y auditoría real', async ({ page, request }) => {
    test.slow(); const f = await preparar(request);
    try {
      await entrar(page); await page.goto(`/app/planes/${f.plan}/acciones/nueva`);
      await page.locator('astro-island[component-url*="FormularioAccion"][ssr]').waitFor({ state: 'detached' });
      const nombre = `Acción RF103 ${randomUUID()}`;
      await page.getByRole('textbox', { name: 'Nombre de la Acción', exact: true }).fill(nombre);
      await page.getByRole('combobox', { name: 'Responsable', exact: true }).selectOption(f.responsable);
      await page.getByLabel('Fecha de inicio').fill('2026-10-01');
      await page.getByLabel('Fecha de término').fill('2026-12-01');
      await page.getByRole('combobox', { name: 'Estado inicial', exact: true }).selectOption('no_iniciada');
      await page.getByRole('button', { name: 'Crear Acción', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/app/planes/${f.plan}#acciones$`));
      const [accion] = await filas(request, f, 'acciones', `select=id,linea_accion_id&plan_id=eq.${f.plan}`);
      f.acciones.push(accion.id); expect(accion.linea_accion_id).toBeNull();
      await editar(page, f, accion.id, f.lineas[0]);
      await editar(page, f, accion.id, f.lineas[1]);
      await cambiar(request, f, 'lineas_accion', f.lineas[1], { eliminado_en: new Date().toISOString() });
      await editar(page, f, accion.id, f.lineas[1], 'Edición de antecedente histórico');
      expect((await filas(request, f, 'acciones', `select=linea_accion_id&id=eq.${accion.id}`))[0].linea_accion_id).toBe(f.lineas[1]);
      await editar(page, f, accion.id, '');
      const eventos = await filas(request, f, 'auditoria', `select=operacion,datos_anteriores,datos_nuevos&tabla=eq.acciones&registro_id=eq.${accion.id}&operacion=eq.UPDATE`);
      for (const [antes, despues] of [[null,f.lineas[0]],[f.lineas[0],f.lineas[1]],[f.lineas[1],null]]) {
        expect(eventos.some((e: { datos_anteriores: {linea_accion_id:string|null}; datos_nuevos:{linea_accion_id:string|null} }) =>
          e.datos_anteriores.linea_accion_id === antes && e.datos_nuevos.linea_accion_id === despues)).toBe(true);
      }
      await page.goto(`/app/planes/${f.plan}/acciones/nueva`);
      await expect(page.getByRole('combobox', { name: 'Selector de línea de acción' }).locator(`option[value="${f.lineas[1]}"]`)).toHaveCount(0);
    } finally { await limpiar(request, f); }
  });
  test('Programa incompatible: rechazo sin cambios parciales y corrección explícita', async ({ page, request }, info) => {
    test.slow(); const f = await preparar(request);
    try {
      const pais = (await filas(request, f, 'planes', `select=pais_id&id=eq.${f.plan}`))[0].pais_id;
      const r = await request.post(`${api}/rest/v1/acciones`, { headers: { ...f.headers, Prefer: 'return=representation' }, data: {
        plan_id:f.plan, pais_id:pais, responsable_id:f.responsable, nombre:'Acción con línea incompatible',
        fecha_inicio:'2026-10-01',fecha_termino:'2026-12-01',linea_accion_id:f.lineas[0], } });
      expect(r.ok()).toBe(true); const id = (await r.json())[0].id; f.acciones.push(id);
      await entrar(page); await page.goto(`/app/planes/${f.plan}`);
      await page.getByText('Cambiar Programa del Plan', { exact: true }).click();
      await page.getByLabel('Nuevo Programa').selectOption(f.otro);
      await page.getByRole('button', { name:'Guardar Programa', exact:true }).click();
      await expect(page.getByRole('alert').filter({hasText:'Quita esas referencias explícitamente'})).toBeVisible();
      expect((await filas(request,f,'planes',`select=programa_id&id=eq.${f.plan}`))[0].programa_id).toBe(f.programa);
      expect((await filas(request,f,'acciones',`select=linea_accion_id&id=eq.${id}`))[0].linea_accion_id).toBe(f.lineas[0]);
      await page.screenshot({path:info.outputPath('rechazo-programa.png'),fullPage:true});
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await editar(page, f, id, ''); await page.goto(`/app/planes/${f.plan}`);
      await page.getByText('Cambiar Programa del Plan', {exact:true}).click();
      await page.getByLabel('Nuevo Programa').selectOption(f.otro);
      await page.getByRole('button',{name:'Guardar Programa',exact:true}).click();
      await expect(page.getByRole('heading',{name:/Plan RF103/})).toBeVisible();
      expect((await filas(request,f,'planes',`select=programa_id&id=eq.${f.plan}`))[0].programa_id).toBe(f.otro);
    } finally { await limpiar(request, f); }
  });
});
