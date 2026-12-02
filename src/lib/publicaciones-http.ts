import { CABECERAS_VISIBILIDAD } from './visibilidad-http';

export const respuestaPublica = (datos: unknown, status = 200) =>
  new Response(JSON.stringify(datos), { status, headers: CABECERAS_VISIBILIDAD });

/** Retirada expresa del sitio público: no consulta datos ni emite nuevas firmas. */
export const responderPublicacionRetirada = () =>
  respuestaPublica({ error: 'Recurso no disponible en el sitio público' }, 410);
