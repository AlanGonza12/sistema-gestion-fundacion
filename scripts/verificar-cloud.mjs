// Salas · S5-T01/S5-T09 · RNF15/RNF38/RF84/RF99.
// Ensayo explícito de Cloud con fixtures propios; no ejecuta seed/reset ni cambia cuentas del equipo.
import { createClient } from '@supabase/supabase-js';
import { chromium, expect } from '@playwright/test';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const ref = process.env.SUPABASE_PROJECT_REF?.trim();
const url = process.env.FGE_CLOUD_SUPABASE_URL?.trim() || (ref ? `https://${ref}.supabase.co` : '');
const app = process.env.FGE_CLOUD_APP_URL?.trim();
if (!url) {
  throw new Error('Falta configurar SUPABASE_PROJECT_REF o FGE_CLOUD_SUPABASE_URL.');
}
const supabaseUrl = new URL(url);
if (supabaseUrl.protocol !== 'https:') {
  throw new Error('La URL de Supabase debe usar protocolo https.');
}
const confirmacionEsperada = ref || supabaseUrl.hostname;
if (process.env.FGE_CLOUD_CONFIRM !== confirmacionEsperada || !process.env.FGE_CLOUD_PUBLIC_KEY || !process.env.FGE_CLOUD_SERVICE_KEY) {
  throw new Error('El ensayo requiere confirmación del proyecto (FGE_CLOUD_CONFIRM) y claves solo en el proceso.');
}
if (!app) {
  throw new Error('Falta configurar FGE_CLOUD_APP_URL con la URL https de la aplicación.');
}
const appUrl = new URL(app);
if (appUrl.protocol !== 'https:') {
  throw new Error('La URL de la aplicación debe usar protocolo https.');
}
// RNF42: una configuración inválida se rechaza antes de crear cuentas o registros.
const muestrasLogin = Number(process.env.FGE_CLOUD_LOGIN_SAMPLES ?? 100);
if (!Number.isInteger(muestrasLogin) || muestrasLogin < 20 || muestrasLogin > 100) {
  throw new Error('Muestras login: 20–100');
}
const opciones = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, process.env.FGE_CLOUD_SERVICE_KEY, opciones);
const publico = createClient(url, process.env.FGE_CLOUD_PUBLIC_KEY, opciones);
const run = process.env.FGE_CLOUD_RESUME_RUN ?? randomUUID();
if(!/^[a-f0-9-]{36}$/.test(run)) throw new Error('Identificador de ensayo inválido');
const salida = `test-results/cloud/${run}`;
await mkdir(salida, { recursive: true });
const usuarios = [], organizaciones = [], planes = [], acciones = [], coberturas = [], solicitudes = [];
const resultado = { fechaUTC: new Date().toISOString(), run, commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  app, supabase: url, preparacion: 'Fixtures con service_role solo en scripts; operaciones comprobadas con sesiones reales/RLS.',
  volumenPropio: { paises: 3, organizaciones: 50, planes: 300, acciones: 2100 }, comprobaciones: [], muestras: {}, resumen: {}, limpieza: null };
const hash = (s) => createHash('sha256').update(s).digest('hex');
const secreto = () => randomBytes(32).toString('hex');
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
function bien(r, etiqueta) { if (r.error) throw new Error(`${etiqueta}: ${r.error.code ?? r.error.status ?? 'fallo'}`); return r.data; }
function verificar(condicion, etiqueta) { assert.ok(condicion, etiqueta); resultado.comprobaciones.push(etiqueta); }
async function guardar() {
  await writeFile(`${salida}/resultado.json`, JSON.stringify(resultado, null, 2), { mode: 0o600 });
  // RF99: identificadores de recuperación sin contraseñas, sesiones ni firmas.
  await writeFile(`${salida}/fixtures.json`, JSON.stringify({ run, usuarios: usuarios.map(u => u.id), organizaciones, planes, acciones, coberturas, solicitudes }, null, 2), { mode: 0o600 });
}
async function login(usuario) {
  const t = performance.now();
  const r = await fetch(`${url}/functions/v1/auth-login`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: process.env.FGE_CLOUD_PUBLIC_KEY },
    body: JSON.stringify({ email: usuario.email, password: usuario.password }) });
  const body = await r.json();
  const ms = performance.now() - t;
  if (r.status !== 200 || !body.access_token) throw new Error(`Login de fixture: HTTP ${r.status}; no se descarta como rate limit.`);
  return { body, ms };
}
async function medir(nombre, n, operacion) {
  const datos = [];
  for (let i = 0; i < n + 3; i++) {
    const t = performance.now(); await operacion(); const ms = performance.now() - t;
    if (i >= 3) datos.push(ms);
  }
  resultado.muestras[nombre] = datos;
}
function resumir(valores) {
  const orden = [...valores].sort((a,b) => a-b);
  return { n: orden.length, minimoMs: orden[0], p50Ms: orden[Math.ceil(.5*orden.length)-1],
    p95Ms: orden[Math.ceil(.95*orden.length)-1], maximoMs: orden.at(-1), cumple500ms: orden[Math.ceil(.95*orden.length)-1] < 500 };
}
const pagina = (array, n) => Array.from({ length: Math.ceil(array.length/n) }, (_,i) => array.slice(i*n,(i+1)*n));
const hoy = (zona) => new Intl.DateTimeFormat('en-CA', { timeZone: zona, year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
function desplazar(dia, n) { const [y,m,d] = dia.split('-').map(Number); return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10); }

let navegador, paginaEnCurso;
try {
  const paises = bien(await admin.from('paises').select('id,codigo,zona_horaria').eq('activo', true), 'Países');
  verificar(paises.length === 3, 'Tres países activos de referencia');
  const programa = bien(await admin.from('programas').select('id').is('eliminado_en',null).limit(1).single(), 'Programa');
  const anterior=process.env.FGE_CLOUD_RESUME_RUN?JSON.parse(await readFile(`${salida}/fixtures.json`,'utf8')):null;
  if(anterior&&anterior.run!==run) throw new Error('Manifest de otro ensayo');
  if(anterior){organizaciones.push(...anterior.organizaciones);planes.push(...anterior.planes);acciones.push(...anterior.acciones);
    coberturas.push(...anterior.coberturas);solicitudes.push(...anterior.solicitudes);}
  for (const pais of paises) {
    const email = `zz-e2e-jueves-${run}-${pais.codigo.toLowerCase()}@example.test`, password = secreto();
    let u;
    if(anterior){
      const perfil=bien(await admin.from('perfiles').select('id,nombre').eq('correo',email).single(),'Fixture anterior');
      assert.equal(perfil.nombre,`Zz E2E Jueves ${run} ${pais.codigo}`);
      u=bien(await admin.auth.admin.updateUserById(perfil.id,{password,ban_duration:'none'}),'Reactivar cuenta propia de ensayo').user;
    }else u = bien(await admin.auth.admin.createUser({ email, password, email_confirm: true,
      user_metadata: { nombre: `Zz E2E Jueves ${run} ${pais.codigo}` } }), 'Cuenta de fixture').user;
    usuarios.push({ id:u.id, email, password, pais, cliente:null }); await guardar();
    if(anterior) bien(await admin.from('perfiles').update({activo:true}).eq('id',u.id),'Reactivar perfil propio');
    else bien(await admin.from('perfiles').insert({id:u.id, rol:'coordinador', pais_id:pais.id,
      nombre:`Zz E2E Jueves ${run} ${pais.codigo}`, correo:email}), 'Perfil de fixture');
    const sesion = await login(usuarios.at(-1));
    const cliente = createClient(url, process.env.FGE_CLOUD_PUBLIC_KEY, opciones);
    bien(await cliente.auth.setSession(sesion.body), 'Sesión de fixture'); usuarios.at(-1).cliente = cliente;
  }
  const canario = `CONTACTO_PRIVADO_${run}`;
  if(anterior){
    for(const tabla of ['organizaciones','planes','acciones']){
      const ids=tabla==='organizaciones'?organizaciones:tabla==='planes'?planes:acciones;
      for(const grupo of pagina(ids,100)) bien(await admin.from(tabla).update({eliminado_en:null}).in('id',grupo).like('nombre',`Zz E2E Jueves ${run}%`),'Restaurar solo fixtures propios');
    }
  }
  for (let i = 0; !anterior&&i < 50; i++) {
    const u = usuarios[i%3], id = randomUUID(), dia = hoy(u.pais.zona_horaria);
    bien(await u.cliente.from('organizaciones').insert({ id, nombre:`Zz E2E Jueves ${run} Organización ${i}`,
      representante:canario, telefono:{numero:'123456789',tipo:'movil',titular:'organizacion'}, correo:{posee:false}, redes_sociales:{posee:false},
      pais_id:u.pais.id, region:'Región ficticia',comuna:'Comuna ficticia',direccion:canario,
      tipo:'centro_comunitario',publico_objetivo:'Fixture ficticio',beneficiarios_atendidos:10,descripcion:'Organización ficticia de ensayo.' }), 'Alta organización con RLS');
    organizaciones.push(id);
    const filasPlan = Array.from({length:6}, (_,j) => ({id:randomUUID(),organizacion_id:id,programa_id:programa.id,pais_id:u.pais.id,
      nombre:`Zz E2E Jueves ${run} Plan ${i}-${j}`,situacion:canario,objetivo_general:'Objetivo público ficticio',
      objetivos_especificos:canario,resultado_esperado:canario,responsable_id:u.id,fecha_inicio:dia,fecha_termino:desplazar(dia,30)}));
    bien(await u.cliente.from('planes').insert(filasPlan), 'Alta planes con RLS'); planes.push(...filasPlan.map(p=>p.id));
    const filasAccion=filasPlan.flatMap(p=>Array.from({length:7},(_,j)=>({id:randomUUID(),plan_id:p.id,pais_id:u.pais.id,
      nombre:`Zz E2E Jueves ${run} Acción ${i}-${j}`,responsable_id:u.id,fecha_inicio:dia,fecha_termino:desplazar(dia,15),
      estado:j%3===0?'cumplida':j%3===1?'en_desarrollo':'no_iniciada'})));
    bien(await u.cliente.from('acciones').insert(filasAccion), 'Alta acciones con RLS'); acciones.push(...filasAccion.map(a=>a.id));
    if (i%10===0) { await guardar(); console.log(`Volumen: ${i+1}/50 organizaciones`); }
  }
  await guardar(); console.log('Volumen Cloud propio: 50/300/2100; operaciones de alta con RLS.');
  const cl=usuarios.find(u=>u.pais.codigo==='CL'), ar=usuarios.find(u=>u.pais.codigo==='AR');
  const propia=bien(await cl.cliente.from('acciones').select('id,plan_id,pais_id,nombre,version').eq('responsable_id',cl.id).order('id').limit(1).single(),'Acción propia');
  const ajena=bien(await cl.cliente.from('acciones').select('id,plan_id,pais_id,nombre,version').eq('responsable_id',ar.id).order('id').limit(1).single(),'Lectura multipaís');
  const editar=async(esperado)=>{
    const filas=bien(await cl.cliente.from('acciones').update({nombre:`Zz E2E Jueves ${run} edición`}).eq('id',ajena.id).select('id'),'Edición RLS');
    assert.equal(filas.length,esperado);
  };
  await editar(0); verificar(true,'Coordinador lee otro país y UPDATE sin cobertura afecta cero filas');
  const alterada=await cl.cliente.from('acciones').insert({id:randomUUID(),plan_id:ajena.plan_id,pais_id:cl.pais.id,nombre:`Zz E2E Jueves ${run} prohibida`,
    responsable_id:cl.id,fecha_inicio:hoy(cl.pais.zona_horaria),fecha_termino:hoy(cl.pais.zona_horaria)});
  verificar(alterada.error?.code==='42501','País manipulado no permite insertar en plan ajeno');
  const dia=hoy(ar.pais.zona_horaria), cobertura=randomUUID();
  const administrador=bien(await admin.from('perfiles').select('id').eq('rol','administrador').eq('activo',true).single(),'Responsable de cobertura');
  bien(await admin.from('cobertura_temporal').insert({id:cobertura,coordinador_id:cl.id,pais_id:ar.pais.id,
    motivo:`Zz E2E Jueves ${run}; fixture de cobertura`,desde:dia,hasta:dia,otorgada_por:administrador.id}),'Preparación cobertura');
  coberturas.push(cobertura); await guardar(); await editar(1); verificar(true,'Cobertura que termina hoy permite escritura');
  bien(await admin.from('cobertura_temporal').update({revocada_en:new Date().toISOString()}).eq('id',cobertura),'Revocar cobertura ficticia');
  const vencida=randomUUID();
  bien(await admin.from('cobertura_temporal').insert({id:vencida,coordinador_id:cl.id,pais_id:ar.pais.id,
    motivo:`Zz E2E Jueves ${run}; fixture vencido`,desde:desplazar(dia,-2),hasta:desplazar(dia,-1),otorgada_por:administrador.id}),'Preparar cobertura vencida sin reducir la anterior');
  coberturas.push(vencida);
  await editar(0); verificar(true,'Cobertura vencida bloquea escritura');
  const positiva=bien(await cl.cliente.from('acciones').update({nombre:`Zz E2E Jueves ${run} control positivo`}).eq('id',propia.id).select('id'),'País principal');
  verificar(positiva.length===1,'Conserva escritura en país principal');
  const anon=bien(await publico.from('acciones').select('id').eq('id',propia.id),'Anon tabla');
  verificar(anon.length===0,'Visitante no consulta acciones por REST directo');

  // RF95/RNF18: recorrido de navegador contra HTTPS real, sin copiar tokens a cookies ni mockear APIs.
  navegador=await chromium.launch({headless:true});
  const contexto=await navegador.newContext({baseURL:app,locale:'es-CL',timezoneId:'America/Santiago'});
  if (process.env.FGE_VERCEL_SHARE) await contexto.request.get(`${app}/?_vercel_share=${encodeURIComponent(process.env.FGE_VERCEL_SHARE)}`);
  const page=await contexto.newPage(); page.setDefaultTimeout(45_000);
  paginaEnCurso=page;
  const imagen=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6SAAAAABJRU5ErkJggg==','base64');
  const publicaciones=[];
  for(let i=0;i<2;i++) {
    const id=randomUUID();
    // La carpeta debe corresponder a la Organización del origen real, no a una posición del listado.
    const padre=bien(await cl.cliente.from('planes').select('organizacion_id').eq('id',propia.plan_id).single(),'Organización de origen');
    const rutaReal=`${cl.pais.id}/${padre.organizacion_id}/evidencias/${id}.png`;
    bien(await cl.cliente.storage.from('evidencias').upload(rutaReal,imagen,{contentType:'image/png',upsert:false}),'Imagen ficticia');
    bien(await cl.cliente.rpc('crear_evidencia_con_consentimiento',{p_id:id,p_pais_id:cl.pais.id,p_origen_tipo:'accion',p_origen_id:propia.id,
      p_descripcion:`Zz E2E Jueves ${run} imagen ficticia`,p_nombre_archivo:'zz-e2e-pixel.png',p_ruta_storage:rutaReal,
      p_mime_type:'image/png',p_tamano_bytes:imagen.length,p_publicable:true,p_incluye_personas:false,
      p_declaracion:'Autorización de publicación del pixel ficticio de ensayo.',p_incluye_menores:false}),'Evidencia consentida');
    publicaciones.push(id);
  }
  const listadoPublico=await contexto.request.get(`${app}/api/publico/multimedia?limite=100`);
  verificar(listadoPublico.status()===200&&listadoPublico.headers()['cache-control']?.includes('no-store'),'Listado Vercel dinámico sin caché');
  const publicadas=(await listadoPublico.json()).datos;
  verificar(publicaciones.every(id=>publicadas.some(p=>p.id===id))&&!JSON.stringify(publicadas).includes(canario),'Solo campos públicos sin contactos');
  const firmada=await contexto.request.get(`${app}/api/publico/multimedia/${publicaciones[0]}/firma`);
  assert.equal(firmada.status(),200); const firma=(await firmada.json()).datos;
  const claims=JSON.parse(Buffer.from(new URL(firma.url).searchParams.get('token').split('.')[1],'base64url').toString());
  verificar(claims.exp-claims.iat===300&&(await fetch(firma.url)).status===200,'Firma Cloud de 300 segundos y descarga real');
  bien(await cl.cliente.from('evidencias').update({publicable:false}).eq('id',publicaciones[0]),'Retirar publicación ficticia');
  assert.equal(bien(await cl.cliente.rpc('revocar_consentimiento_evidencia',{p_evidencia_id:publicaciones[1]}),'Revocar consentimiento ficticio'),true);
  for(const id of publicaciones) assert.equal((await contexto.request.get(`${app}/api/publico/multimedia/${id}/firma`)).status(),404);
  const restantes=(await (await contexto.request.get(`${app}/api/publico/multimedia?limite=100`)).json()).datos;
  verificar(publicaciones.every(id=>!restantes.some(p=>p.id===id)),'Retirar publicación y consentimiento bloquea listados y firmas sin rebuild');

  await page.goto('/login'); await page.getByLabel('Correo electrónico').fill(cl.email); await page.getByLabel('Contraseña').fill(cl.password);
  await page.getByRole('button',{name:'Entrar'}).click(); await page.waitForURL(/\/app$/);
  const cookies=await contexto.cookies(); verificar(cookies.some(c=>c.name.includes('auth-token')&&c.httpOnly&&c.secure),'Login Vercel real con cookie httpOnly y Secure');
  await page.goto(`/app/evidencias/crear?origen=accion&id=${propia.id}`);
  // RNF42: esperar montaje real de la isla antes de enviar eventos al input de archivo.
  await expect(page.getByRole('button',{name:'Subir evidencia'})).toBeEnabled();
  await page.getByLabel(/Archivo/).setInputFiles({name:'zz-e2e-jueves.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')});
  await page.getByLabel(/Descripción/).fill(`Zz E2E Jueves ${run} archivo ficticio`);
  await page.getByRole('button',{name:'Subir evidencia'}).click(); await page.waitForURL(/\/app\/evidencias\?origen=accion/);
  verificar(await page.getByText(`Zz E2E Jueves ${run} archivo ficticio`,{exact:true}).count()>0,'Carga por interfaz Vercel y consulta de evidencia persistida en Cloud');
  await contexto.close();
  // RF12/RF69: fixture de autorización de Invitado; no certifica el envío por correo.
  const solicitud=randomUUID(), acceso=randomUUID(), token=secreto(); solicitudes.push(solicitud); await guardar();
  bien(await admin.from('solicitudes_invitado').insert({id:solicitud,solicitante_nombre:`Zz E2E Jueves ${run} Invitado`,
    solicitante_email:`zz-e2e-${run}@example.test`,estado:'aprobada',motivo:'Fixture autorizado; no se envía correo real.'}),'Fixture solicitud');
  bien(await admin.from('accesos_invitado').insert({id:acceso,solicitud_id:solicitud,token_hash:hash(token),estado_envio:'enviado',
    enviado_en:new Date().toISOString(),proveedor_id:`zz-e2e-controlado-${run}`}),'Fixture emisión');
  const externo=await navegador.newContext({baseURL:app});
  if(process.env.FGE_VERCEL_SHARE) await externo.request.get(`${app}/?_vercel_share=${encodeURIComponent(process.env.FGE_VERCEL_SHARE)}`);
  const invitado=await externo.newPage();
  paginaEnCurso=invitado;
  await invitado.goto(`/invitado/entrar#token=${token}`); await invitado.getByRole('button',{name:'Iniciar consulta'}).click();
  await invitado.waitForURL(/\/invitado$/);
  verificar(!(await invitado.content()).includes(canario),'HTML de Invitado no expone campos personales canario');
  const cookie=(await externo.cookies()).find(c=>c.name==='fge_invitado');
  verificar(Boolean(cookie?.httpOnly&&cookie.secure&&cookie.path==='/invitado'),'Cookie opaca de Invitado httpOnly y Secure');
  const consulta=bien(await publico.rpc('consultar_registros_invitado',{p_sesion:cookie.value,p_categoria:'organizaciones',p_pais_id:cl.pais.id}),'Consulta Invitado');
  verificar(!JSON.stringify(consulta).includes(canario),'RPC real de Invitado excluye contacto y dirección');
  const restringida=await publico.rpc('consultar_registros_invitado',{p_sesion:cookie.value,p_categoria:'acciones',p_pais_id:cl.pais.id});
  verificar(restringida.error?.code==='22023','Invitado no consulta detalle de acciones por RPC directo');
  bien(await admin.from('accesos_invitado').update({revocado_en:new Date().toISOString(),sesion_hash:null}).eq('id',acceso),'Retirada fixture de acceso');
  const revocada=await publico.rpc('consultar_sesion_invitado',{p_sesion:cookie.value});
  verificar(revocada.error?.code==='42501','La sesión de Invitado revocada falla en base');
  await invitado.reload(); await invitado.waitForURL(/\/invitado\/entrar/);
  verificar(true,'Revocación de Invitado corta la consulta en Vercel'); await externo.close();
  console.log('Roles, cobertura, identificadores y recorrido Vercel completados.');

  // RNF15: HTTP observado desde el equipo; incluye red, no se presenta como tiempo SQL aislado.
  await medir('rpc_permiso',200,async()=>assert.equal(bien(await cl.cliente.rpc('puede_escribir_pais',{p_pais_id:cl.pais.id}),'RPC permiso'),true));
  await medir('update_denegado',200,()=>editar(0));
  await medir('lectura_50',200,async()=>assert.equal(bien(await cl.cliente.from('acciones').select('id,nombre,estado,plan_id,pais_id')
    .eq('pais_id',cl.pais.id).is('eliminado_en',null).order('id').limit(50),'Lectura RLS').length,50));
  resultado.muestras.login=[];
  // RNF15: 13 segundos evita exceder 30 intentos/5 min sin alterar límites ni omitir errores.
  for(let i=0;i<muestrasLogin;i++) {
    if(i) await esperar(13_000);
    const r=await login(cl); resultado.muestras.login.push(r.ms);
    bien(await admin.auth.admin.signOut(r.body.access_token,'local'),'Cerrar sesión de muestra');
    if((i+1)%10===0){await guardar();console.log(`Login Cloud: ${i+1}/${muestrasLogin}`);}
  }
  for(const [nombre,datos] of Object.entries(resultado.muestras)) resultado.resumen[nombre]=resumir(datos);
  verificar(true,'Muestras completas sin descartar rechazos ni modificar límites de Auth');
} catch(error) {
  resultado.error=error instanceof Error?error.message:'Fallo de ensayo';
  if(paginaEnCurso&&!paginaEnCurso.isClosed()){
    resultado.ultimoPaso={ruta:new URL(paginaEnCurso.url()).pathname,avisos:await paginaEnCurso.getByRole('alert').allTextContents().catch(()=>[])};
    await paginaEnCurso.screenshot({path:`${salida}/fallo.png`,fullPage:true}).catch(()=>{});
  }
  for(const valor of [...usuarios.map(u=>u.password),process.env.FGE_VERCEL_SHARE,process.env.FGE_CLOUD_SERVICE_KEY].filter(Boolean)) {
    resultado.error=resultado.error.replaceAll(valor,'[omitido]');
  }
  console.error(`Ensayo detenido: ${resultado.error}`); process.exitCode=1;
} finally {
  const instante=new Date().toISOString(); const fallos=[];
  // RNF42: un fallo al cerrar Chromium no debe impedir retirar los fixtures.
  await navegador?.close().catch(() => fallos.push('Cerrar navegador'));
  const limpiar=async(fn,etiqueta)=>{try{bien(await fn(),etiqueta);}catch{fallos.push(etiqueta);}};
  for(const grupo of pagina(acciones,100)) await limpiar(()=>admin.from('evidencias').update({eliminado_en:instante}).in('origen_id',grupo),'Evidencias');
  for(const grupo of pagina(acciones,100)) await limpiar(()=>admin.from('acciones').update({eliminado_en:instante}).in('id',grupo),'Acciones');
  for(const grupo of pagina(planes,100)) await limpiar(()=>admin.from('planes').update({eliminado_en:instante}).in('id',grupo),'Planes');
  for(const grupo of pagina(organizaciones,100)) await limpiar(()=>admin.from('organizaciones').update({eliminado_en:instante}).in('id',grupo),'Organizaciones');
  // RF66: no se reescribe una retirada previa; evita disparar validaciones de solapamiento sobre antecedentes.
  for(const id of coberturas) await limpiar(()=>admin.from('cobertura_temporal').update({revocada_en:instante}).eq('id',id).is('revocada_en',null),'Coberturas');
  for(const id of solicitudes) {
    await limpiar(()=>admin.from('accesos_invitado').update({revocado_en:instante,sesion_hash:null}).eq('solicitud_id',id),'Accesos Invitado');
    await limpiar(()=>admin.from('solicitudes_invitado').update({estado:'revocada',eliminado_en:instante}).eq('id',id),'Solicitud Invitado');
  }
  for(const u of usuarios) {
    await limpiar(()=>admin.from('perfiles').update({activo:false}).eq('id',u.id),'Desactivar perfil');
    await limpiar(()=>admin.auth.admin.updateUserById(u.id,{ban_duration:'876000h'}),'Bloquear cuenta ficticia');
  }
  resultado.limpieza={borradoLogico:true,cuentasFicticiasDesactivadas:usuarios.length,fallos};
  if(fallos.length) process.exitCode=1;
  await guardar(); console.log(`Evidencia sin secretos: ${salida}/resultado.json`);
}
