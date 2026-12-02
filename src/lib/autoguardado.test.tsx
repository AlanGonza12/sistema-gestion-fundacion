// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  claveBorrador,
  guardarBorrador,
  INTERVALO_AUTOGUARDADO_MS,
  leerBorrador,
  sanearValores,
  useAutoguardado,
  type Almacen,
} from './autoguardado';

/** Almacen en memoria para no depender del localStorage de jsdom. */
function almacenEnMemoria(): Almacen & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => void datos.set(k, v),
    removeItem: (k) => void datos.delete(k),
  };
}

const base = { formulario: 'diagnostico', registroId: 'org-1', usuarioId: 'u-1' };
const CLAVE = claveBorrador('diagnostico', 'org-1', 'u-1');

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('sanearValores (RNF20)', () => {
  it('quita adjuntos y los campos excluidos, y conserva el resto', () => {
    const limpio = sanearValores(
      {
        mision: 'Alimentar',
        informe: new File(['x'], 'informe.pdf'),
        fotos: [new Blob(['y'])],
        identificacionLegal: '12.345.678-9',
      },
      ['identificacionLegal'],
    );
    expect(limpio).toEqual({ mision: 'Alimentar' });
  });
});

describe('guardarBorrador', () => {
  it('no lanza si el almacenamiento falla (cuota llena o modo privado)', () => {
    const roto: Almacen = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('cuota');
      },
      removeItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(guardarBorrador(roto, CLAVE, { a: 1 })).toBe(false);
    expect(leerBorrador(roto, CLAVE)).toBeNull();
    expect(guardarBorrador(null, CLAVE, { a: 1 })).toBe(false);
  });
});

describe('useAutoguardado (RNF20)', () => {
  it('guarda a los 30 s y no antes', () => {
    const almacen = almacenEnMemoria();
    const { rerender } = renderHook((valores: { mision: string }) => useAutoguardado({ ...base, valores, almacen }), {
      initialProps: { mision: '' },
    });
    rerender({ mision: 'Alimentar' });

    act(() => void vi.advanceTimersByTime(INTERVALO_AUTOGUARDADO_MS - 1));
    expect(almacen.datos.has(CLAVE)).toBe(false);

    act(() => void vi.advanceTimersByTime(1));
    expect(leerBorrador<{ mision: string }>(almacen, CLAVE)?.valores).toEqual({ mision: 'Alimentar' });
  });

  it('no escribe si el formulario no cambió', () => {
    const almacen = almacenEnMemoria();
    renderHook(() => useAutoguardado({ ...base, valores: { mision: 'igual' }, almacen }));
    act(() => void vi.advanceTimersByTime(INTERVALO_AUTOGUARDADO_MS * 3));
    expect(almacen.datos.size).toBe(0);
  });

  it('no deja adjuntos ni campos excluidos en el almacenamiento', () => {
    const almacen = almacenEnMemoria();
    const { rerender } = renderHook(
      (valores: Record<string, unknown>) => useAutoguardado({ ...base, valores, almacen, excluir: ['identificacion'] }),
      { initialProps: { mision: '' } as Record<string, unknown> },
    );
    rerender({ mision: 'Hola', identificacion: '9-9', foto: new File(['x'], 'f.png') });
    act(() => void vi.advanceTimersByTime(INTERVALO_AUTOGUARDADO_MS));

    const crudo = almacen.datos.get(CLAVE) ?? '';
    expect(crudo).toContain('Hola');
    expect(crudo).not.toContain('9-9');
    expect(crudo).not.toContain('foto');
  });

  it('ofrece el borrador existente sin aplicarlo solo', () => {
    const almacen = almacenEnMemoria();
    guardarBorrador(almacen, CLAVE, { mision: 'Guardada antes' });
    const { result } = renderHook(() => useAutoguardado({ ...base, valores: { mision: '' }, almacen }));
    expect(result.current.borrador?.valores).toEqual({ mision: 'Guardada antes' });
    expect(result.current.restaurar()).toEqual({ mision: 'Guardada antes' });
  });

  it('un borrador de otra persona no se ofrece', () => {
    const almacen = almacenEnMemoria();
    guardarBorrador(almacen, claveBorrador('diagnostico', 'org-1', 'otra-persona'), { mision: 'Ajena' });
    const { result } = renderHook(() => useAutoguardado({ ...base, valores: { mision: '' }, almacen }));
    expect(result.current.borrador).toBeNull();
  });

  it('descartar borra el borrador y el siguiente cambio vuelve a guardarse', () => {
    const almacen = almacenEnMemoria();
    const { result, rerender } = renderHook((valores: { mision: string }) => useAutoguardado({ ...base, valores, almacen }), {
      initialProps: { mision: '' },
    });
    rerender({ mision: 'Uno' });
    act(() => void vi.advanceTimersByTime(INTERVALO_AUTOGUARDADO_MS));
    expect(almacen.datos.has(CLAVE)).toBe(true);

    act(() => result.current.descartar());
    expect(almacen.datos.has(CLAVE)).toBe(false);

    rerender({ mision: 'Dos' });
    act(() => void vi.advanceTimersByTime(INTERVALO_AUTOGUARDADO_MS));
    expect(leerBorrador<{ mision: string }>(almacen, CLAVE)?.valores).toEqual({ mision: 'Dos' });
  });

  it('refleja pendiente, guardado y sin conexión', () => {
    const almacen = almacenEnMemoria();
    const { result, rerender } = renderHook((valores: { mision: string }) => useAutoguardado({ ...base, valores, almacen }), {
      initialProps: { mision: '' },
    });
    expect(result.current.estado).toBe('guardado');

    rerender({ mision: 'Cambio' });
    expect(result.current.estado).toBe('pendiente');

    act(() => void vi.advanceTimersByTime(INTERVALO_AUTOGUARDADO_MS));
    expect(result.current.estado).toBe('guardado');

    act(() => void window.dispatchEvent(new Event('offline')));
    expect(result.current.estado).toBe('sin-conexion');
  });

  it('al volver la conexión sincroniza y pasa por «sincronizando»', async () => {
    const almacen = almacenEnMemoria();
    let terminar: () => void = () => undefined;
    const alRecuperarConexion = vi.fn(() => new Promise<void>((resolver) => (terminar = resolver)));
    const { result } = renderHook(() =>
      useAutoguardado({ ...base, valores: { mision: '' }, almacen, alRecuperarConexion }),
    );

    act(() => void window.dispatchEvent(new Event('offline')));
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(alRecuperarConexion).toHaveBeenCalledTimes(1);
    expect(result.current.estado).toBe('sincronizando');

    await act(async () => terminar());
    expect(result.current.estado).toBe('guardado');
  });

  it.each(['offline', 'fge:guardar-borrador'])('guarda inmediatamente lo permitido al recibir %s, sin esperar 30 segundos', (evento) => {
    const almacen = almacenEnMemoria();
    const { rerender } = renderHook((valores: Record<string, unknown>) => useAutoguardado({
      ...base, valores, almacen, excluir: ['identificacion'],
    }), {initialProps: {mision:''} as Record<string, unknown>});
    rerender({mision:'Trabajo pendiente',identificacion:'DATO-LEGAL',archivo:new File(['x'],'privado.pdf')});
    act(() => void window.dispatchEvent(new Event(evento)));
    expect(leerBorrador(almacen, CLAVE)?.valores).toEqual({mision:'Trabajo pendiente'});
  });
});

describe('useAutoguardado · render en servidor', () => {
  it('sin onLine (Node 21+ define navigator sin red) el estado inicial no es «sin conexión»', async () => {
    const { renderToString } = await import('react-dom/server');
    const { createElement } = await import('react');
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    Object.defineProperty(window.navigator, 'onLine', { value: undefined, configurable: true });
    try {
      function Indicador() {
        return createElement('p', null, useAutoguardado({ ...base, valores: { mision: '' }, almacen: null }).estado);
      }
      expect(renderToString(createElement(Indicador))).toContain('guardado');
    } finally {
      if (original) Object.defineProperty(window.navigator, 'onLine', original);
      else delete (window.navigator as { onLine?: boolean }).onLine;
    }
  });
});
