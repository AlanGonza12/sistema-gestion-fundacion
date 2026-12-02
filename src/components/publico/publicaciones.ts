// Datos efímeros: nunca se guardan en Storage, Cache API ni HTML generado.
type Registro = Record<string, unknown>;
type Linea = { id: string; nombre: string; resultadoEsperado: string };
type Programa = { id: string; nombre: string; descripcion: string; lineas: Linea[] };
type Cifra = { pais: { id: string; codigo: string; nombre: string }; organizaciones: number; beneficiarios: number; accionesEjecutadas: number };
type Multimedia = { id: string; tipoArchivo: 'imagen' | 'video' };
type Tipo = 'institucional' | 'cifras' | 'multimedia';
const objeto = (v: unknown): v is Registro => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown): v is string => typeof v === 'string';
const nombre = (v: unknown): v is string => texto(v) && v.trim().length > 0;
const cantidad = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const linea = (v: unknown): v is Linea => objeto(v) && nombre(v.id) && nombre(v.nombre) && texto(v.resultadoEsperado);
const programa = (v: unknown): v is Programa => objeto(v) && nombre(v.id) && nombre(v.nombre) && texto(v.descripcion) && Array.isArray(v.lineas) && v.lineas.every(linea);
const cifra = (v: unknown): v is Cifra => objeto(v) && objeto(v.pais) && nombre(v.pais.id) && nombre(v.pais.codigo) && nombre(v.pais.nombre) && cantidad(v.organizaciones) && cantidad(v.beneficiarios) && cantidad(v.accionesEjecutadas);
const multimedia = (v: unknown): v is Multimedia => objeto(v) && nombre(v.id) && (v.tipoArchivo === 'imagen' || v.tipoArchivo === 'video');

function elemento<K extends keyof HTMLElementTagNameMap>(tag: K, contenido?: string) {
  const nodo = document.createElement(tag);
  if (contenido !== undefined) nodo.textContent = contenido;
  return nodo;
}

async function consultar(ruta: string, signal: AbortSignal): Promise<unknown> {
  const respuesta = await fetch(ruta, {
    cache: 'no-store', credentials: 'omit', redirect: 'error',
    referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' }, signal,
  });
  if (!respuesta.ok) throw new Error('Publicación no disponible');
  return respuesta.json();
}

const vacios: Record<Tipo, string> = {
  institucional: 'No hay programas publicados en este momento.',
  cifras: 'No hay cifras publicadas en este momento.',
  multimedia: 'No hay imágenes ni videos publicados en este momento.',
};

function iniciar(seccion: HTMLElement, tipo: Tipo) {
  const estado = seccion.querySelector<HTMLElement>('[data-estado]')!;
  const contenido = seccion.querySelector<HTMLElement>('[data-contenido]')!;
  const reintentar = seccion.querySelector<HTMLButtonElement>('[data-reintentar]')!;
  let peticion: AbortController | undefined;
  let version = 0;
  const limpiezas = new Set<() => void>();

  function limpiar() {
    version++;
    peticion?.abort();
    limpiezas.forEach((limpieza) => limpieza());
    limpiezas.clear();
    contenido.replaceChildren();
    contenido.setAttribute('aria-busy', 'false');
  }

  function agregarPrograma(dato: Programa) {
    const articulo = elemento('article');
    articulo.append(elemento('h3', dato.nombre), elemento('p', dato.descripcion));
    if (dato.lineas.length) {
      const lista = elemento('ul'); lista.className = 'lineas';
      for (const datoLinea of dato.lineas) {
        const item = elemento('li');
        item.append(elemento('strong', datoLinea.nombre));
        if (datoLinea.resultadoEsperado) item.append(elemento('p', `Resultado esperado: ${datoLinea.resultadoEsperado}`));
        lista.append(item);
      }
      articulo.append(lista);
    } else articulo.append(elemento('p', 'Sin líneas de acción publicadas.'));
    contenido.append(articulo);
  }

  function agregarCifra(dato: Cifra) {
    const articulo = elemento('article');
    articulo.append(elemento('h3', dato.pais.nombre));
    const lista = elemento('dl'); lista.className = 'cifras';
    const campos = [['Organizaciones', dato.organizaciones], ['Beneficiarios', dato.beneficiarios], ['Acciones ejecutadas', dato.accionesEjecutadas]] as const;
    for (const [etiqueta, valor] of campos) {
      const grupo = elemento('div');
      grupo.append(elemento('dt', etiqueta), elemento('dd', valor.toLocaleString('es-CL')));
      lista.append(grupo);
    }
    articulo.append(lista); contenido.append(articulo);
  }

  function agregarMultimedia(dato: Multimedia, indice: number, signal: AbortSignal) {
    const articulo = elemento('article');
    const etiqueta = `${dato.tipoArchivo === 'imagen' ? 'Imagen' : 'Video'} publicado ${indice + 1}`;
    const boton = elemento('button', `Mostrar ${dato.tipoArchivo} ${indice + 1}`);
    boton.type = 'button'; boton.className = 'boton';
    const aviso = elemento('p'); aviso.setAttribute('role', 'status');
    const visor = elemento('div'); visor.className = 'visor';
    let medio: HTMLImageElement | HTMLVideoElement | undefined;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    let firma: AbortController | undefined;
    function retirar(mensaje = '') {
      firma?.abort();
      clearTimeout(temporizador);
      if (medio instanceof HTMLVideoElement) medio.pause();
      medio?.removeAttribute('src');
      if (medio instanceof HTMLVideoElement) medio.load();
      medio = undefined; visor.replaceChildren();
      aviso.textContent = mensaje; boton.disabled = false;
    }
    limpiezas.add(() => retirar());
    boton.addEventListener('click', async () => {
      retirar(); boton.disabled = true; aviso.textContent = 'Consultando disponibilidad…';
      const iniciada = Date.now();
      const controladorFirma = new AbortController(); firma = controladorFirma;
      const tiempoEspera = setTimeout(() => controladorFirma.abort(), 15_000);
      const cancelar = () => controladorFirma.abort();
      signal.addEventListener('abort', cancelar, { once: true });
      try {
        const respuesta = await consultar(`/api/publico/multimedia/${encodeURIComponent(dato.id)}/firma`, controladorFirma.signal);
        if (signal.aborted || controladorFirma.signal.aborted || !articulo.isConnected) return;
        if (!objeto(respuesta) || !objeto(respuesta.datos) || !texto(respuesta.datos.url) || respuesta.datos.venceEn !== 300) throw new Error('Firma inválida');
        const url = new URL(respuesta.datos.url);
        const local = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password) throw new Error('URL inválida');
        const restante = iniciada + 300_000 - Date.now();
        if (restante <= 0) throw new Error('Firma vencida');
        if (dato.tipoArchivo === 'imagen') {
          const imagen = elemento('img'); imagen.alt = etiqueta; imagen.referrerPolicy = 'no-referrer'; medio = imagen;
        } else {
          const video = elemento('video'); video.controls = true; video.preload = 'none';
          video.setAttribute('aria-label', etiqueta); medio = video;
        }
        medio.addEventListener('error', () => retirar('No se pudo mostrar el recurso. Vuelve a consultar su disponibilidad.'), { once: true });
        medio.src = url.href; visor.append(medio);
        aviso.textContent = 'Disponible temporalmente. Al vencer el acceso se retirará de esta página.';
        temporizador = setTimeout(() => retirar('El acceso al recurso venció. Vuelve a consultar para verlo.'), restante);
      } catch {
        if (!signal.aborted && articulo.isConnected) retirar('No se pudo obtener el recurso. Puede haber dejado de estar publicado. Vuelve a consultar.');
      } finally {
        clearTimeout(tiempoEspera);
        signal.removeEventListener('abort', cancelar);
        boton.disabled = false;
      }
    });
    articulo.append(elemento('h3', etiqueta), boton, aviso, visor); contenido.append(articulo);
  }

  async function actualizar() {
    limpiar();
    const actual = version;
    const controlador = new AbortController(); peticion = controlador;
    const tiempoEspera = setTimeout(() => controlador.abort(), 15_000);
    estado.textContent = 'Consultando publicaciones vigentes…'; estado.dataset.error = 'false';
    reintentar.hidden = true; contenido.setAttribute('aria-busy', 'true');
    try {
      const respuesta = await consultar(`/api/publico/${tipo}`, controlador.signal);
      if (actual !== version || document.visibilityState === 'hidden') return;
      if (!objeto(respuesta) || !Array.isArray(respuesta.datos)) throw new Error('Respuesta inválida');
      const datos: unknown[] = respuesta.datos;
      if (tipo === 'institucional' && datos.every(programa)) datos.forEach(agregarPrograma);
      else if (tipo === 'cifras' && datos.every(cifra)) datos.forEach(agregarCifra);
      else if (tipo === 'multimedia' && datos.every(multimedia)) datos.forEach((dato, indice) => agregarMultimedia(dato, indice, controlador.signal));
      else throw new Error('Respuesta inválida');
      estado.textContent = datos.length ? 'Publicaciones consultadas. Se actualizarán al volver a esta pestaña.' : vacios[tipo];
    } catch {
      if (actual !== version) return;
      contenido.replaceChildren();
      estado.textContent = 'No se pudieron consultar las publicaciones. Comprueba tu conexión y vuelve a intentarlo.';
      estado.dataset.error = 'true';
    } finally {
      clearTimeout(tiempoEspera);
      if (actual === version) { reintentar.hidden = false; contenido.setAttribute('aria-busy', 'false'); }
    }
  }

  reintentar.addEventListener('click', () => { void actualizar(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void actualizar();
    else { limpiar(); estado.textContent = 'Vuelve a esta pestaña para consultar las publicaciones vigentes.'; }
  });
  window.addEventListener('pagehide', limpiar);
  window.addEventListener('pageshow', (evento) => { if (evento.persisted) void actualizar(); });
  if (document.visibilityState !== 'hidden') void actualizar();
}

document.querySelectorAll<HTMLElement>('[data-publicacion]').forEach((seccion) => {
  const tipo = seccion.dataset.publicacion;
  if (tipo === 'institucional' || tipo === 'cifras' || tipo === 'multimedia') iniciar(seccion, tipo);
});
