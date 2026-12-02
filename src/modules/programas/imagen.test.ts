import { describe, expect, it, vi, afterEach } from 'vitest';
import { PESO_MAXIMO_IMAGEN_PROGRAMA, tipoImagenAdmitido, convertirImagenPrograma } from './imagen';

describe('imagen de Programa (RF73)', () => {
  it('acepta los tres formatos de entrada definidos', () => {
    expect(['image/jpeg', 'image/png', 'image/webp'].every(tipoImagenAdmitido)).toBe(true);
  });

  it('rechaza formatos ajenos', () => {
    expect(tipoImagenAdmitido('image/svg+xml')).toBe(false);
  });

  it('fija el limite en 600 KiB', () => {
    expect(PESO_MAXIMO_IMAGEN_PROGRAMA).toBe(600 * 1024);
  });

  it('convertirImagenPrograma rechaza tipos no admitidos', async () => {
    const file = new File(['data'], 'test.gif', { type: 'image/gif' });
    await expect(convertirImagenPrograma(file)).rejects.toThrow('Seleccione una imagen JPG, PNG o WebP');
  });
});

describe('convertirImagenPrograma — procesamiento y compresión', () => {
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalDocument = globalThis.document;

  afterEach(() => {
    globalThis.createImageBitmap = originalCreateImageBitmap;
    globalThis.document = originalDocument;
    vi.restoreAllMocks();
  });

  function mockEntornoCanvas({
    width = 2000,
    height = 1000,
    contextoValido = true,
    toBlobComportamiento = 'exito',
    tamanosBlob = [1000],
  }: {
    width?: number;
    height?: number;
    contextoValido?: boolean;
    toBlobComportamiento?: 'exito' | 'error';
    tamanosBlob?: number[];
  } = {}) {
    let llamadaBlob = 0;

    const mockClose = vi.fn();
    globalThis.createImageBitmap = vi.fn().mockResolvedValue({
      width,
      height,
      close: mockClose,
    });

    const mockDrawImage = vi.fn();
    const mockContext = contextoValido ? { drawImage: mockDrawImage } : null;

    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn().mockReturnValue(mockContext),
      toBlob: vi.fn((cb: (b: Blob | null) => void, _tipo: string, _calidad: number) => {
        if (toBlobComportamiento === 'error') {
          cb(null);
          return;
        }
        const tamano = tamanosBlob[llamadaBlob] ?? tamanosBlob[tamanosBlob.length - 1];
        llamadaBlob++;
        const dummyBuffer = new Uint8Array(tamano);
        cb(new Blob([dummyBuffer], { type: 'image/webp' }));
      }),
    };

    globalThis.document = {
      createElement: vi.fn().mockImplementation((tag: string) => {
        if (tag === 'canvas') return mockCanvas;
        return {};
      }),
    } as unknown as Document;

    return { mockClose, mockDrawImage, mockCanvas };
  }

  it('convierte y redimensiona una imagen válida que entra en el límite', async () => {
    const { mockClose, mockDrawImage, mockCanvas } = mockEntornoCanvas({
      width: 3200,
      height: 1600,
      tamanosBlob: [200_000],
    });

    const file = new File(['bytes'], 'fotografia-comunitaria.jpg', { type: 'image/jpeg' });
    const resultado = await convertirImagenPrograma(file);

    expect(resultado).toBeInstanceOf(File);
    expect(resultado.name).toBe('fotografia-comunitaria.webp');
    expect(resultado.type).toBe('image/webp');
    expect(mockClose).toHaveBeenCalled();
    expect(mockDrawImage).toHaveBeenCalled();
    expect(mockCanvas.width).toBe(1600);
    expect(mockCanvas.height).toBe(800);
  });

  it('asigna nombre por defecto "programa.webp" si el archivo carece de base', async () => {
    mockEntornoCanvas({ tamanosBlob: [100_000] });
    const file = new File(['bytes'], '.png', { type: 'image/png' });
    const resultado = await convertirImagenPrograma(file);

    expect(resultado.name).toBe('programa.webp');
  });

  it('lanza error si el contexto 2D del canvas no está disponible', async () => {
    mockEntornoCanvas({ contextoValido: false });
    const file = new File(['bytes'], 'foto.webp', { type: 'image/webp' });

    await expect(convertirImagenPrograma(file)).rejects.toThrow('No se pudo procesar la imagen');
  });

  it('lanza error si canvas.toBlob falla devolviendo null', async () => {
    mockEntornoCanvas({ toBlobComportamiento: 'error' });
    const file = new File(['bytes'], 'foto.png', { type: 'image/png' });

    await expect(convertirImagenPrograma(file)).rejects.toThrow('El navegador no pudo convertir la imagen');
  });

  it('reduce la calidad progresivamente cuando el peso supera los 600 KB hasta entrar', async () => {
    // 1ª vuelta: 800 KB (> 614400)
    // 2ª vuelta: 500 KB (<= 614400)
    mockEntornoCanvas({
      tamanosBlob: [800_000, 500_000],
    });

    const file = new File(['bytes'], 'pesada.jpg', { type: 'image/jpeg' });
    const resultado = await convertirImagenPrograma(file);

    expect(resultado.name).toBe('pesada.webp');
    expect(resultado.size).toBe(500_000);
  });

  it('lanza error si la imagen no logra reducirse a menos de 600 KB tras bajar la calidad', async () => {
    // Siempre devuelve 700 KB
    mockEntornoCanvas({
      tamanosBlob: [700_000],
    });

    const file = new File(['bytes'], 'imposible.jpg', { type: 'image/jpeg' });

    await expect(convertirImagenPrograma(file)).rejects.toThrow(
      'La imagen no pudo reducirse a menos de 600 KB'
    );
  });
});
