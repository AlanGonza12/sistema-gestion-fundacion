import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Autoguardado local de borradores (RNF20).
 *
 * Los formularios se llenan en terreno, desde un telefono y con senal
 * irregular. Cada treinta segundos el hook guarda un borrador en el
 * dispositivo para que cortarse la red o cerrar la pestana no pierda lo
 * escrito. El borrador vive solo en el navegador: no es un guardado en el
 * servidor y no reemplaza al boton Guardar.
 *
 * Quedan fuera del borrador los adjuntos (`File` y `Blob`) y los campos que
 * el formulario declare en `excluir`, como la identificacion legal: son
 * datos personales y no deben quedar en el almacenamiento del navegador.
 * Los adjuntos solo se sincronizan al recuperar la conexion, por medio de
 * `alRecuperarConexion`.
 *
 * NOTA: la forma de este hook es provisoria hasta que las tres parejas
 * fijen el contrato de la Fase 2 (docs/proyecto/fases.md, «Reparto del trabajo»).
 */

export const INTERVALO_AUTOGUARDADO_MS = 30_000;

const PREFIJO = 'fge:borrador';

export type EstadoAutoguardado = 'guardado' | 'pendiente' | 'sin-conexion' | 'sincronizando';

export interface Borrador<T> {
  valores: Partial<T>;
  /** ISO 8601 del ultimo guardado local. */
  guardadoEn: string;
}

/** Subconjunto de `Storage` que se usa; permite probarlo sin navegador. */
export type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Una clave por formulario, registro y persona: dos cuentas en el mismo equipo no comparten borradores. */
export function claveBorrador(formulario: string, registroId: string | undefined, usuarioId: string): string {
  return `${PREFIJO}:${formulario}:${registroId ?? 'nuevo'}:${usuarioId}`;
}

function esAdjunto(valor: unknown): boolean {
  return (
    (typeof File !== 'undefined' && valor instanceof File) ||
    (typeof Blob !== 'undefined' && valor instanceof Blob)
  );
}

/** Quita lo que no debe quedar en el dispositivo: adjuntos y campos excluidos. */
export function sanearValores<T extends Record<string, unknown>>(
  valores: T,
  excluir: readonly (keyof T)[] = [],
): Partial<T> {
  const limpio: Partial<T> = {};
  for (const clave of Object.keys(valores) as (keyof T)[]) {
    const valor = valores[clave];
    if (excluir.includes(clave) || esAdjunto(valor)) continue;
    if (Array.isArray(valor) && valor.some(esAdjunto)) continue;
    limpio[clave] = valor;
  }
  return limpio;
}

function almacenPorDefecto(): Almacen | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    // Algunos navegadores lanzan al solo tocar localStorage (modo privado, cookies bloqueadas).
    return null;
  }
}

/** Devuelve falso, sin lanzar, si el almacenamiento falla o esta lleno: perder el borrador no debe romper el formulario. */
export function guardarBorrador<T>(almacen: Almacen | null, clave: string, valores: Partial<T>, ahora = new Date()): boolean {
  if (!almacen) return false;
  try {
    const borrador: Borrador<T> = { valores, guardadoEn: ahora.toISOString() };
    almacen.setItem(clave, JSON.stringify(borrador));
    return true;
  } catch {
    return false;
  }
}

export function leerBorrador<T>(almacen: Almacen | null, clave: string): Borrador<T> | null {
  if (!almacen) return null;
  try {
    const crudo = almacen.getItem(clave);
    if (!crudo) return null;
    const borrador = JSON.parse(crudo) as Borrador<T>;
    return borrador && typeof borrador === 'object' && borrador.valores ? borrador : null;
  } catch {
    return null;
  }
}

export function descartarBorrador(almacen: Almacen | null, clave: string): void {
  try {
    almacen?.removeItem(clave);
  } catch {
    // Sin almacenamiento no hay borrador que descartar.
  }
}

export interface OpcionesAutoguardado<T extends Record<string, unknown>> {
  /** Nombre estable del formulario, p. ej. `diagnostico`. */
  formulario: string;
  /** Id del registro que se edita; ausente al crear. */
  registroId?: string;
  usuarioId: string;
  /** Valores actuales del formulario, en cada render. */
  valores: T;
  /** Campos que nunca se guardan en el dispositivo, ademas de los adjuntos. */
  excluir?: readonly (keyof T)[];
  intervaloMs?: number;
  /** Se ejecuta al volver la conexion; mientras corre, el estado es `sincronizando`. */
  alRecuperarConexion?: () => void | Promise<void>;
  /** Solo para pruebas. */
  almacen?: Almacen | null;
}

export interface Autoguardado<T> {
  estado: EstadoAutoguardado;
  /** Borrador encontrado al abrir el formulario; no se aplica solo. */
  borrador: Borrador<T> | null;
  /** Devuelve los valores del borrador para que el formulario los cargue. */
  restaurar: () => Partial<T> | null;
  /** Borra el borrador: llamar tras guardar en el servidor o al descartarlo. */
  descartar: () => void;
}

export function useAutoguardado<T extends Record<string, unknown>>(opciones: OpcionesAutoguardado<T>): Autoguardado<T> {
  const { formulario, registroId, usuarioId, intervaloMs = INTERVALO_AUTOGUARDADO_MS } = opciones;
  const clave = claveBorrador(formulario, registroId, usuarioId);
  const almacen = opciones.almacen === undefined ? almacenPorDefecto() : opciones.almacen;

  // Ultimos valores y callbacks en refs: el intervalo no se reinicia en cada tecla.
  const ultimos = useRef(opciones);
  ultimos.current = opciones;
  const ultimoGuardado = useRef<string | null>(null);

  // El borrador se lee al montar, no durante el render: el servidor no ve el
  // almacenamiento del navegador y el HTML de ambos lados debe coincidir.
  const [borrador, setBorrador] = useState<Borrador<T> | null>(null);
  useEffect(() => {
    setBorrador(leerBorrador<T>(almacen, clave));
  }, [almacen, clave]);
  // Se parte conectado y el estado real se lee al montar: el servidor no
  // tiene red que consultar (Node 21+ define `navigator` sin `onLine`), y
  // leerlo durante el render hace que el HTML del servidor y el del cliente
  // no coincidan.
  const [conectado, setConectado] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [pendiente, setPendiente] = useState(false);

  const guardarAhora = useCallback(() => {
    const { valores, excluir } = ultimos.current;
    const limpio = sanearValores(valores, excluir);
    const serializado = JSON.stringify(limpio);
    if (serializado === ultimoGuardado.current) return;
    if (guardarBorrador<T>(almacen, clave, limpio)) {
      ultimoGuardado.current = serializado;
      setPendiente(false);
    }
  }, [almacen, clave]);

  // Marca «pendiente» apenas cambia algo, sin escribir todavia.
  const huella = JSON.stringify(sanearValores(opciones.valores, opciones.excluir));
  useEffect(() => {
    if (ultimoGuardado.current === null) {
      // El primer render es el estado inicial, no una edicion.
      ultimoGuardado.current = huella;
      return;
    }
    if (huella !== ultimoGuardado.current) setPendiente(true);
  }, [huella]);

  useEffect(() => {
    const id = setInterval(guardarAhora, intervaloMs);
    return () => clearInterval(id);
  }, [guardarAhora, intervaloMs]);

  useEffect(() => {
    if (navigator.onLine === false) setConectado(false);
    const alPerder = () => { guardarAhora(); setConectado(false); };
    const alVolver = () => {
      setConectado(true);
      const sincronizar = ultimos.current.alRecuperarConexion;
      if (!sincronizar) return;
      setSincronizando(true);
      Promise.resolve()
        .then(sincronizar)
        .catch(() => undefined)
        .finally(() => setSincronizando(false));
    };
    window.addEventListener('offline', alPerder);
    window.addEventListener('fge:guardar-borrador', guardarAhora);
    window.addEventListener('online', alVolver);
    return () => {
      window.removeEventListener('offline', alPerder);
      window.removeEventListener('fge:guardar-borrador', guardarAhora);
      window.removeEventListener('online', alVolver);
    };
  }, [guardarAhora]);

  const restaurar = useCallback(() => borrador?.valores ?? null, [borrador]);

  const descartar = useCallback(() => {
    descartarBorrador(almacen, clave);
    // Lo que hay ahora en pantalla es la nueva base: solo un cambio posterior vuelve a escribir.
    ultimoGuardado.current = JSON.stringify(sanearValores(ultimos.current.valores, ultimos.current.excluir));
    setBorrador(null);
    setPendiente(false);
  }, [almacen, clave]);

  const estado: EstadoAutoguardado = sincronizando
    ? 'sincronizando'
    : !conectado
      ? 'sin-conexion'
      : pendiente
        ? 'pendiente'
        : 'guardado';

  return { estado, borrador, restaurar, descartar };
}
