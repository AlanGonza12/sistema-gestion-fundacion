// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import GaleriaEvidencias, { tamanoLegible } from './GaleriaEvidencias';
import type { EvidenciaResumen } from '@/modules/evidencias/queries';

afterEach(() => cleanup());

const BASE: EvidenciaResumen = {
  id: 'e1',
  origenTipo: 'accion',
  origenId: 'a1',
  descripcion: 'Entrega de alimentos',
  nombreArchivo: 'entrega.webp',
  tipoArchivo: 'imagen',
  tamanoBytes: 512_000,
  publicable: false,
  creadoEn: '2026-10-12T15:00:00Z',
  version: 1,
  autor: 'Coordinador Chile',
  consentimiento: null,
};

describe('GaleriaEvidencias (S3-T10)', () => {
  it('sin evidencias muestra el estado vacío', () => {
    render(<GaleriaEvidencias evidencias={[]} zonaHoraria="America/Santiago" />);
    expect(screen.getByText('Este registro todavía no tiene evidencias.')).toBeDefined();
  });

  it('muestra tipo, tamaño, autor y la marca de uso interno con texto, no solo color (RNF13)', () => {
    render(<GaleriaEvidencias evidencias={[BASE]} zonaHoraria="America/Santiago" />);
    expect(screen.getByText(/Imagen · 500 KB/)).toBeDefined();
    expect(screen.getByText(/Coordinador Chile/)).toBeDefined();
    expect(screen.getByText('Uso interno')).toBeDefined();
  });

  it('distingue lo publicable y el consentimiento con menores (RF84, RF98)', () => {
    render(
      <GaleriaEvidencias
        evidencias={[{ ...BASE, publicable: true, consentimiento: { incluyeMenores: true, declaradoEn: BASE.creadoEn } }]}
        zonaHoraria="America/Santiago"
      />,
    );
    expect(screen.getByText('Publicable')).toBeDefined();
    expect(screen.getByText('Consentimiento con menores')).toBeDefined();
  });

  it('no carga el archivo: enlaza al detalle, donde la apertura queda auditada (RF97)', () => {
    const { container } = render(<GaleriaEvidencias evidencias={[BASE]} zonaHoraria="America/Santiago" />);
    expect(container.querySelector('img, video, object')).toBeNull();
    const enlace = screen.getByRole('link', { name: 'Ver detalle de Entrega de alimentos' });
    expect(enlace.getAttribute('href')).toBe('/app/evidencias/e1');
  });

  it('sin permiso para ver autores no muestra el campo vacío', () => {
    render(<GaleriaEvidencias evidencias={[{ ...BASE, autor: null }]} zonaHoraria="America/Santiago" />);
    expect(screen.queryByText(/·\s*$/)).toBeNull();
  });
});

describe('tamanoLegible', () => {
  it('usa KB bajo 1 MB y MB con coma decimal', () => {
    expect(tamanoLegible(512_000)).toBe('500 KB');
    expect(tamanoLegible(10 * 1024 * 1024)).toBe('10,0 MB');
  });
});
