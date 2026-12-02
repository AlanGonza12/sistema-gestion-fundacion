import { test, expect, type Page } from '@playwright/test';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
try { process.loadEnvFile('.env'); } catch {}
const api = process.env.PUBLIC_SUPABASE_URL!;
const key = process.env.PUBLIC_SUPABASE_ANON_KEY!;
const destinosAislados = new Map([
  ['http://127.0.0.1:55421', 'supabase_db_FGE_S5_T02'],
  ['http://127.0.0.1:55721', 'supabase_db_FGE_GATE5_20261026'],
]);
test.use({ trace: 'off' });
test.describe('S6-T10: privacidad tras finalizar sesión', () => {
  test.skip(process.env.E2E_PRIVACIDAD !== '1', 'Requiere stack local aislado.');
  test.beforeAll(() => { if (!destinosAislados.has(api)) throw Error('Destino aislado requerido'); });
  async function entrar(page: Page) {
    await page.goto('/login'); await page.getByLabel('Correo electrónico').fill('admin@fge.org');
    await page.getByLabel('Contraseña').fill('fge2026'); await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/app$/);
  }
  test('sin conexión conserva el formulario, avisa y espera; al volver revalida sin enviarlo', async ({page,context},info) => {
    await entrar(page); await page.goto('/app/privacidad');
    const campo=page.locator('[name=solicitante]');
    await campo.fill('Texto pendiente sin enviar');
    const url=page.url();
    await context.setOffline(true);
    await expect(page.getByRole('heading',{name:'Esperando conexión'})).toBeVisible();
    await expect(page.getByRole('status').filter({hasText:'Mantén la pestaña abierta'})).toBeVisible();
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(page).toHaveURL(url);
    expect(await campo.inputValue()).toBe('Texto pendiente sin enviar');
    await page.screenshot({path:info.outputPath('esperando-conexion.png'),fullPage:true});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await context.setOffline(false);
    await expect(page.getByRole('heading',{name:'Conexión restablecida'})).toBeVisible();
    await expect(campo).toBeVisible();await expect(campo).toHaveValue('Texto pendiente sin enviar');
    await expect(page).toHaveURL(url);
    await page.getByRole('button',{name:'Cerrar aviso'}).click();
    await expect(page.locator('#aviso-sesion')).toBeHidden();
  });
  test('un 503 espera y reintenta; un 401 confirmado sí sale al acceso', async ({page}) => {
    await entrar(page); await page.goto('/app/privacidad');
    const campo=page.locator('[name=solicitante]'); await campo.fill('Conservar durante caída de servicio');
    await page.route('**/api/sesion', route=>route.fulfill({status:503,body:''}));
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(page.getByRole('heading',{name:'Esperando conexión'})).toBeVisible();
    await expect(page).toHaveURL(/\/app\/privacidad$/);
    await page.unroute('**/api/sesion');
    await page.getByRole('button',{name:'Comprobar conexión'}).click();
    await expect(page.getByRole('heading',{name:'Conexión restablecida'})).toBeVisible();
    await expect(campo).toHaveValue('Conservar durante caída de servicio');
    await page.context().clearCookies();
    await page.route('**/api/sesion', route=>route.fulfill({status:401,body:''}));
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await expect(page).toHaveURL(/\/login$/);
  });
  test('RF99: registrar y resolver conserva trazabilidad sin purgar datos', async ({page}) => {
    await entrar(page); await page.goto('/app/privacidad');
    const nombre = 'Solicitud ficticia S6 '+randomUUID();
    const alta = page.locator('form').filter({has:page.getByRole('button',{name:'Registrar solicitud',exact:true})});
    await alta.locator('[name=tipo]').selectOption('eliminacion');
    await alta.locator('[name=solicitante]').fill(nombre);
    await alta.locator('[name=datosAfectados]').fill('Datos ficticios, sin archivo real asociado');
    await alta.locator('[name=detalle]').fill('Ensayo de conservación y resolución, sin purga autorizada');
    const responsable = await alta.locator('[name=responsableId] option').nth(1).getAttribute('value');
    await alta.locator('[name=responsableId]').selectOption(responsable!);
    await alta.getByRole('button',{name:'Registrar solicitud',exact:true}).click();
    const fila = page.locator('article[data-solicitud-id]').filter({hasText:nombre});
    await expect(fila).toBeVisible();
    await fila.getByText('Registrar seguimiento o resolución',{exact:true}).click();
    await fila.locator('[name=estado]').selectOption('resuelta');
    await fila.locator('[name=resolucion]').fill('Ensayo documentado: sin datos reales; no se ejecutó ninguna eliminación ni purga.');
    await fila.getByRole('button',{name:'Guardar seguimiento'}).click();
    await expect(fila).toContainText('Resuelta');
    await expect(fila).toContainText('Versión 2');
    await expect(fila).toContainText('no se ejecutó ninguna eliminación');
  });
  test('personal: logout, atrás, recarga, otra pestaña y peticiones directas', async ({ page, context }) => {
    await entrar(page); await page.goto('/app/organizaciones');
    const otra = await context.newPage(); await otra.goto('/app/organizaciones');
    const r = await context.request.get('/app/organizaciones');
    expect(r.headers()['cache-control']).toContain('no-store');
    await page.goto('/logout'); await expect(page).toHaveURL(/\/login$/);
    await otra.bringToFront(); await otra.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(otra).toHaveURL(/\/login$/);
    await page.goBack(); await expect(page).toHaveURL(/\/login/);
    await page.reload(); await expect(page).toHaveURL(/\/login/);
    expect((await context.request.get('/api/sesion')).status()).toBe(401);
    const directo = await context.request.get('/app/reportes/exportar', { maxRedirects: 0 });
    expect([302,303]).toContain(directo.status()); expect(directo.headers()['cache-control']).toContain('no-store');
    expect((await context.cookies()).filter(c => c.name.includes('auth-token'))).toHaveLength(0);
  });
  for (const modo of ['logout', 'revocacion', 'vencimiento'] as const) test(`Invitado: ${modo}, otra pestaña y RPC directo`, async ({ page, context, request }) => {
    const login = await request.post(api+'/functions/v1/auth-login', { headers:{apikey:key}, data:{email:'admin@fge.org',password:'fge2026'} });
    const headers = {apikey:key,Authorization:`Bearer ${(await login.json()).access_token}`};
    async function rpc(nombre: string, data: unknown, admin = true) {
      return request.post(api+'/rest/v1/rpc/'+nombre,{headers:admin?headers:{apikey:key,Authorization:`Bearer ${key}`},data});
    }
    const correo = `privacidad-${randomUUID()}@example.test`;
    expect((await rpc('solicitar_acceso_invitado',{p_nombre:'Persona ficticia S6',p_correo:correo},false)).ok()).toBe(true);
    const lista = await rpc('listar_solicitudes_invitado',{});
    const solicitud = (await lista.json()).solicitudes.find((s:{correo:string})=>s.correo===correo);
    expect(solicitud).toBeTruthy();
    const token = randomBytes(32).toString('hex'); const emision = randomUUID();
    const aprobado=await rpc('decidir_solicitud_invitado',{p_solicitud_id:solicitud.id,p_decision:'aprobar',p_token_hash:createHash('sha256').update(token).digest('hex'),p_emision_id:emision});
    const acceso = await aprobado.json(); expect(aprobado.ok()).toBe(true);
    expect((await rpc('confirmar_envio_invitado',{p_acceso_id:acceso.accesoId,p_emision_id:emision,p_enviado:true,p_proveedor_id:'buzon-ficticio-s6'})).ok()).toBe(true);
    try {
      await page.goto('/invitado/entrar#token='+token); await page.getByRole('button',{name:'Iniciar consulta'}).click();
      await expect(page).toHaveURL(/\/invitado$/);
      const secreto = (await context.cookies()).find(c=>c.name==='fge_invitado')!.value;
      const otra = await context.newPage(); await otra.goto('/invitado/');
      const reuse=await rpc('consumir_enlace_invitado',{p_token:token,p_sesion:randomBytes(32).toString('hex')},false); expect(reuse.ok()).toBe(false);
      const categorias=await rpc('consultar_registros_invitado',{p_sesion:secreto,p_categoria:'acciones',p_pais_id:randomUUID()},false);expect(categorias.status()).toBe(400);
      const escribir=await request.post(api+'/rest/v1/programas',{headers:{apikey:key,Authorization:`Bearer ${key}`},data:{nombre:'No permitido'}});expect(escribir.ok()).toBe(false);
      if(modo==='logout') {
        const ajena=await context.request.post('/invitado/salir',{headers:{Origin:'https://origen-ajeno.example.test'},maxRedirects:0});expect(ajena.status()).toBe(403);
        expect((await rpc('consultar_sesion_invitado',{p_sesion:secreto},false)).ok()).toBe(true);
        const salida=await context.request.post('/invitado/salir',{headers:{Origin:new URL(page.url()).origin},maxRedirects:0});expect(salida.status()).toBe(303);
      } else if(modo==='revocacion') expect((await rpc('revocar_acceso_invitado',{p_solicitud_id:solicitud.id})).ok()).toBe(true);
      else {
        if(!/^[a-f0-9-]{36}$/.test(acceso.accesoId))throw Error('Fixture inválido');
        execFileSync('docker',['exec',destinosAislados.get(api)!,'psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c',`update accesos_invitado set vencimiento=clock_timestamp() where id='${acceso.accesoId}'`],{stdio:'pipe'});
      }
      await otra.bringToFront();await otra.evaluate(()=>window.dispatchEvent(new Event('focus')));
      await expect(otra).toHaveURL(/\/invitado\/entrar/);
      await page.reload(); await expect(page).toHaveURL(/\/invitado\/entrar/);
      await page.goBack(); await expect(page).not.toHaveURL(/\/invitado$/);
      expect((await context.cookies()).some(c=>c.name==='fge_invitado')).toBe(false);
      expect((await rpc('consultar_sesion_invitado',{p_sesion:secreto},false)).status()).toBe(401);
      expect((await context.request.get('/admin/invitados',{maxRedirects:0})).status()).toBe(302);
    } finally { await rpc('revocar_acceso_invitado',{p_solicitud_id:solicitud.id}); }
  });
});
