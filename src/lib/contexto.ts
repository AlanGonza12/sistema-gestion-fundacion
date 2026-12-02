import { z } from 'zod';

/**
 * Filtros de la vista: busqueda por nombre y Programa (RF20, RNF27).
 *
 * Viajan en los parametros de la URL, para que un enlace compartido abra la
 * misma vista y el servidor los reciba sin depender de JavaScript. El pais
 * consultado no esta aqui: se recuerda por sesion en una cookie y llega a las
 * paginas como `Astro.locals.paisActivoId` (src/modules/paises/contexto.ts).
 *
 * Los nombres de los parametros son un contrato entre las tres parejas: los
 * listados los leen con `leerContexto` y la navegacion los propaga con
 * `conContexto`. No se escriben a mano en ninguna pagina.
 */
export const PARAMETROS_CONTEXTO = {
  BUSQUEDA: 'q',
  PROGRAMA: 'programa',
} as const;

/** Largo maximo de la busqueda por nombre. Evita consultas desmesuradas armadas en la URL. */
export const BUSQUEDA_MAX_CARACTERES = 100;

export type Contexto = {
  q?: string;
  programa?: string;
};

// Un valor invalido se descarta en vez de fallar: la URL la puede editar
// cualquiera, y una vista no debe romperse por un parametro alterado.
const esquemaContexto = z.object({
  programa: z.uuid().optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(BUSQUEDA_MAX_CARACTERES)
    .optional()
    .transform((v) => (v ? v : undefined))
    .catch(undefined),
});

export function leerContexto(params: URLSearchParams): Contexto {
  const resultado = esquemaContexto.parse({
    programa: params.get(PARAMETROS_CONTEXTO.PROGRAMA) ?? undefined,
    q: params.get(PARAMETROS_CONTEXTO.BUSQUEDA) ?? undefined,
  });

  return Object.fromEntries(
    Object.entries(resultado).filter(([, v]) => v !== undefined)
  ) as Contexto;
}

/**
 * Agrega a un enlace interno el Programa filtrado (RNF27).
 *
 * La busqueda por nombre no se propaga: pertenece al listado donde se
 * escribio, y arrastrarla a otra vista filtraria por un texto que la persona
 * ya no ve. El navegador la conserva al volver atras.
 *
 * Un parametro que el enlace ya trae no se pisa.
 */
export function conContexto(href: string, contexto: Contexto): string {
  const url = new URL(href, 'http://fge.local');

  if (contexto.programa && !url.searchParams.has(PARAMETROS_CONTEXTO.PROGRAMA)) {
    url.searchParams.set(PARAMETROS_CONTEXTO.PROGRAMA, contexto.programa);
  }

  return `${url.pathname}${url.search}${url.hash}`;
}
