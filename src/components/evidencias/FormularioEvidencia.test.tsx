// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  crear: vi.fn(),
  subir: vi.fn(),
  reintentar: vi.fn(),
  cancelar: vi.fn(),
  crearSesion: vi.fn(),
}));

vi.mock('./_acciones', () => ({ actions: { evidencias: { crear: mocks.crear } }, isInputError: () => false }));
vi.mock('@/lib/supabase/client', () => ({ supabaseBrowser: {} }));
vi.mock('@/modules/evidencias/upload', async () => {
  class ErrorCargaEvidencia extends Error {
    constructor(readonly codigo: string, mensaje: string, readonly opciones: { reintentable?: boolean } = {}) {
      super(mensaje);
    }
    get reintentable() {
      return this.opciones.reintentable ?? false;
    }
  }
  return { ErrorCargaEvidencia, crearSesionCargaEvidencia: mocks.crearSesion };
});

import FormularioEvidencia from './FormularioEvidencia';
import { ErrorCargaEvidencia } from '@/modules/evidencias/upload';

const ORIGEN = '60000000-0000-4000-8000-000000000001';
const RESULTADO = {
  ruta: `cl/org/evidencias/${ORIGEN}.webp`,
  nombreOriginal: 'entrega.jpg',
  mimeFinal: 'image/webp',
  tamanoFinal: 512_000,
};

function renderizar(puedePublicar = true) {
  return render(<FormularioEvidencia origenTipo="accion" origenId={ORIGEN} volverA="/app/evidencias" puedePublicar={puedePublicar} />);
}

function elegirArchivo() {
  const archivo = new File(['x'], 'entrega.jpg', { type: 'image/jpeg' });
  fireEvent.change(screen.getByLabelText(/Archivo/), { target: { files: [archivo] } });
}

const fetchOriginal = globalThis.fetch;

beforeEach(() => {
  mocks.crearSesion.mockReturnValue({ subir: mocks.subir, reintentar: mocks.reintentar, cancelar: mocks.cancelar });
  globalThis.fetch = vi.fn().mockResolvedValue(new Response('{}')) as typeof fetch;
  Object.defineProperty(window, 'location', { value: { href: '' }, writable: true });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  globalThis.fetch = fetchOriginal;
});

describe('FormularioEvidencia (S3-T12)', () => {
  it('asocia las etiquetas y exige archivo y descripción sin subir nada', async () => {
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: 'Subir evidencia' }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(screen.getByLabelText(/Descripción/)).toBeDefined();
    expect(mocks.crearSesion).not.toHaveBeenCalled();
  });

  it('RF83: con personas identificables exige la declaración de consentimiento antes de subir', async () => {
    renderizar();
    elegirArchivo();
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Entrega de alimentos' } });
    fireEvent.click(screen.getByLabelText(/muestra personas/));
    fireEvent.click(screen.getByRole('button', { name: 'Subir evidencia' }));
    await waitFor(() => expect(screen.getByText(/Declare el consentimiento/)).toBeDefined());
    expect(mocks.crearSesion).not.toHaveBeenCalled();
  });

  it('con menores pide el consentimiento de madre, padre o tutor', () => {
    renderizar();
    fireEvent.click(screen.getByLabelText(/muestra personas/));
    fireEvent.click(screen.getByLabelText(/menores de edad/));
    expect(screen.getByLabelText(/madre, padre o tutor legal/)).toBeDefined();
  });

  it('marcar como publicable también exige consentimiento (RF84)', () => {
    renderizar();
    fireEvent.click(screen.getByLabelText(/sitio público/));
    expect(screen.getByLabelText(/Declaración de consentimiento/)).toBeDefined();
  });

  it('sin permiso de publicar no ofrece la marca', () => {
    renderizar(false);
    expect(screen.queryByLabelText(/sitio público/)).toBeNull();
  });

  it('registra la evidencia con lo que devolvió la subida y vuelve al listado', async () => {
    mocks.subir.mockResolvedValue(RESULTADO);
    mocks.crear.mockResolvedValue({ data: { id: 'e1' }, error: undefined });
    renderizar();
    elegirArchivo();
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Entrega de alimentos' } });
    fireEvent.click(screen.getByRole('button', { name: 'Subir evidencia' }));

    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    const enviado = mocks.crear.mock.calls[0][0] as FormData;
    expect(enviado.get('rutaStorage')).toBe(RESULTADO.ruta);
    expect(enviado.get('mimeType')).toBe('image/webp');
    expect(enviado.get('tamanoBytes')).toBe('512000');
    expect(enviado.get('publicable')).toBe('false');
    await waitFor(() => expect(window.location.href).toBe('/app/evidencias'));
  });

  it('RNF21: si el registro falla, limpia el objeto subido y no vuelve al listado', async () => {
    mocks.subir.mockResolvedValue(RESULTADO);
    mocks.crear.mockResolvedValue({ data: undefined, error: { message: 'No tiene permiso' } });
    renderizar();
    elegirArchivo();
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Entrega' } });
    fireEvent.click(screen.getByRole('button', { name: 'Subir evidencia' }));

    await waitFor(() => expect(screen.getByText('No tiene permiso')).toBeDefined());
    const [, peticion] = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(JSON.parse(peticion.body)).toEqual({ operacion: 'limpiar', ruta: RESULTADO.ruta });
    expect(window.location.href).toBe('');
  });

  it('RNF21: una carga interrumpida se reintenta sin volver a elegir el archivo', async () => {
    mocks.subir.mockRejectedValue(new ErrorCargaEvidencia('RED_INTERRUMPIDA', 'red', { reintentable: true }));
    mocks.reintentar.mockResolvedValue(RESULTADO);
    mocks.crear.mockResolvedValue({ data: { id: 'e1' }, error: undefined });
    renderizar();
    elegirArchivo();
    fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: 'Entrega' } });
    fireEvent.click(screen.getByRole('button', { name: 'Subir evidencia' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Reintentar carga' })).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar carga' }));
    await waitFor(() => expect(mocks.reintentar).toHaveBeenCalledTimes(1));
    expect(mocks.crearSesion).toHaveBeenCalledTimes(1);
  });
});
