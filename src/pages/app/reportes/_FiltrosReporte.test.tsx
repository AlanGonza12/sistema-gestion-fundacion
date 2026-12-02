// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import FiltrosReporte from './_FiltrosReporte';
import { GET, POST } from './exportar';
import { compilarReporte, type ReporteCompilado } from '@/modules/reportes/compilacion';
import { generarPdfReporte } from '@/lib/pdf';
import type { FiltrosReporte as FiltrosValidados } from '@/modules/reportes/schemas';
import { hoyEnPais } from '@/lib/fechas';
import type { Indicador } from '@/lib/constants';

vi.mock('@/modules/reportes/compilacion', () => ({ compilarReporte: vi.fn() }));
vi.mock('@/lib/pdf', () => ({
  generarPdfReporte: vi.fn(),
  generarPdfReporteExterno: vi.fn(),
}));

const ids: Indicador[] = ['acciones_ejecutadas', 'numero_beneficiarios'];
const catalogo = ids.map((id, i) => ({ id, nombre: `Indicador ${i + 1}`, unidad: i ? 'actividades' : 'personas' }));

describe('S5-T05: _FiltrosReporte (Componente UI de filtros y exportación)', () => {
  const paisesMock = [
    { id: 'pais-cl', nombre: 'Chile', codigo: 'CL' },
    { id: 'pais-ar', nombre: 'Argentina', codigo: 'AR' },
  ];

  const organizacionesMock = [
    { id: 'org-1', nombre: 'Comedor Santiago', paisId: 'pais-cl' },
    { id: 'org-2', nombre: 'Merendero Buenos Aires', paisId: 'pais-ar' },
  ];

  const programasMock = [
    { id: 'prog-1', nombre: 'Nutrición Infantil' },
    { id: 'prog-2', nombre: 'Capacitación Laboral' },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('asocia etiquetas a los campos mediante id y htmlFor para accesibilidad', () => {
    render(
      <FiltrosReporte
        paises={paisesMock}
        organizaciones={organizacionesMock}
        programas={programasMock}
      />
    );

    expect(screen.getByLabelText(/fecha de inicio/i)).toBeDefined();
    expect(screen.getByLabelText(/fecha de término/i)).toBeDefined();
    expect(screen.getByLabelText(/país/i)).toBeDefined();
    expect(screen.getByLabelText(/organización/i)).toBeDefined();
    expect(screen.getByLabelText(/programa/i)).toBeDefined();
    expect(screen.getByRole('group', { name: 'Indicadores' })).toBeDefined();
    expect(screen.queryByRole('button', { name: /previsualizar/i })).toBeNull();
  });

  it('valida que la fecha de término no sea anterior a la fecha de inicio', () => {
    render(
      <FiltrosReporte
        fechaInicioDefault="2026-06-01"
        fechaTerminoDefault="2026-01-01"
        paises={paisesMock}
        organizaciones={organizacionesMock}
        programas={programasMock}
      />
    );

    fireEvent.submit(screen.getByRole('button', { name: /exportar pdf/i }).closest('form')!);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('no puede ser anterior');
  });

  it('filtra las organizaciones según el país seleccionado en el formulario', () => {
    render(
      <FiltrosReporte
        paises={paisesMock}
        organizaciones={organizacionesMock}
        programas={programasMock}
      />
    );

    const selectorPais = screen.getByLabelText(/país/i);
    fireEvent.change(selectorPais, { target: { value: 'pais-cl' } });

    expect(screen.getByText('Comedor Santiago')).toBeDefined();
    expect(screen.queryByText('Merendero Buenos Aires')).toBeNull();
  });

  it('deshabilita el botón de exportación cuando el reporte no tiene datos permitidos', () => {
    render(
      <FiltrosReporte
        paises={paisesMock}
        organizaciones={organizacionesMock}
        programas={programasMock}
        puedeExportar={false}
      />
    );

    const botonExportar = screen.getByRole('button', { name: /exportar pdf/i }) as HTMLButtonElement;
    expect(botonExportar.disabled).toBe(true);
  });

  it('muestra estado de carga mientras se genera el archivo PDF', async () => {
    let terminar!: (respuesta: unknown) => void;
    const fetchMock = vi.fn().mockReturnValue(new Promise((resolve) => { terminar = resolve; }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <FiltrosReporte
        fechaInicioDefault="2026-01-01"
        fechaTerminoDefault="2026-06-30"
        paises={paisesMock}
        organizaciones={organizacionesMock}
        programas={programasMock}
        puedeExportar={true}
      />
    );

    const botonExportar = screen.getByRole('button', { name: /exportar pdf/i });
    fireEvent.click(botonExportar);

    expect(screen.getByText(/generando pdf/i)).toBeDefined();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    terminar({ ok: false, json: async () => ({ mensaje: 'Fin de la prueba' }) });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Fin de la prueba'));
  });

  it('envía explícitamente país vacío para exportar todos los países autorizados', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ message: 'Respuesta de prueba' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <FiltrosReporte
        fechaInicioDefault="2026-01-01"
        fechaTerminoDefault="2026-12-31"
        paisIdDefault=""
        paises={paisesMock}
        organizaciones={organizacionesMock}
        programas={programasMock}
        puedeExportar={true}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /exportar pdf/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const url = fetchMock.mock.calls[0][0] as string;
    expect(new URL(url, 'http://localhost').searchParams.get('paisId')).toBe('');
  });

  it('exige previsualizar una nueva selección de indicadores antes de exportarla', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ mensaje: 'Prueba' }) });
    vi.stubGlobal('fetch', fetchMock);
    const props = {
      paises: paisesMock, organizaciones: organizacionesMock, programas: programasMock,
      fechaInicioDefault: '2026-01-01', fechaTerminoDefault: '2026-12-31', indicadores: catalogo,
    };
    const borrador = render(<FiltrosReporte {...props} indicadoresIdsDefault={[ids[0]]} />);
    const selector = screen.getByRole<HTMLInputElement>('checkbox', { name: /Indicador 2/ });
    expect(selector.checked).toBe(false);
    fireEvent.click(selector);
    const formulario = selector.form!;
    expect(formulario.method).toBe('get');
    expect(new FormData(formulario).getAll('indicadoresIds')).toEqual([]);
    const exportar = screen.getByRole<HTMLButtonElement>('button', { name: /exportar pdf/i });
    expect(exportar.disabled).toBe(true);
    fireEvent.click(exportar);
    expect(fetchMock).not.toHaveBeenCalled();

    borrador.unmount();
    render(<FiltrosReporte {...props} indicadoresIdsDefault={ids} />);
    fireEvent.click(screen.getByRole('button', { name: /exportar pdf/i }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Prueba'));
    expect(new URL(fetchMock.mock.calls[0][0], 'http://localhost').searchParams.getAll('indicadoresIds')).toEqual(ids);
    fireEvent.click(screen.getByRole('button', { name: 'Incluir todos los indicadores' }));
    const selectorAplicado = screen.getByRole<HTMLInputElement>('checkbox', { name: /Indicador 1/ });
    expect(new FormData(selectorAplicado.form!).getAll('indicadoresIds')).toEqual([]);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /exportar pdf/i }).disabled).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('excluye indicadores sin permitir una selección vacía que reactive todos', () => {
    render(<FiltrosReporte paises={[]} organizaciones={[]} programas={[]} indicadores={catalogo} />);
    const primero = screen.getByRole<HTMLInputElement>('checkbox', { name: /Indicador 1/ });
    const segundo = screen.getByRole<HTMLInputElement>('checkbox', { name: /Indicador 2/ });
    expect(primero.checked).toBe(true);
    expect(segundo.checked).toBe(true);
    fireEvent.click(primero);
    expect(primero.checked).toBe(false);
    expect(segundo.disabled).toBe(true);
    expect(new FormData(primero.form!).getAll('indicadoresIds')).toEqual([ids[1]]);
    expect(screen.getByRole('status').textContent).toBe('1 de 2 incluidos');
    fireEvent.click(screen.getByRole('button', { name: 'Incluir todos los indicadores' }));
    expect(primero.checked).toBe(true);
    expect(segundo.disabled).toBe(false);
    expect(new FormData(primero.form!).getAll('indicadoresIds')).toEqual([]);
  });

  it('aplica el trimestre anterior completo incluso al cruzar el año', () => {
    render(<FiltrosReporte paises={[]} organizaciones={[]} programas={[]} hoyDefault="2027-01-14" />);
    fireEvent.click(screen.getByRole('button', { name: 'Último trimestre completo' }));
    expect(screen.getByLabelText<HTMLInputElement>(/fecha de inicio/i).value).toBe('2026-10-01');
    expect(screen.getByLabelText<HTMLInputElement>(/fecha de término/i).value).toBe('2026-12-31');
    fireEvent.click(screen.getByRole('button', { name: 'Este año' }));
    expect(screen.getByLabelText<HTMLInputElement>(/fecha de inicio/i).value).toBe('2027-01-01');
    expect(screen.getByLabelText<HTMLInputElement>(/fecha de término/i).value).toBe('2027-01-14');
  });

  it('las plantillas aplican programa y modalidad ejecutiva sin conservar una organización anterior', () => {
    render(<FiltrosReporte paises={paisesMock} organizaciones={organizacionesMock} programas={programasMock}
      paisIdDefault="pais-cl" organizacionIdDefault="org-1" />);
    fireEvent.click(screen.getByRole('button', { name: /Reporte por programa/ }));
    expect(screen.getByLabelText<HTMLSelectElement>('Programa Institucional').value).toBe('prog-1');
    expect(screen.getByLabelText<HTMLSelectElement>('Organización').value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: /Resumen ejecutivo/ }));
    expect(screen.getByLabelText<HTMLSelectElement>('Tipo de destinatario').value).toBe('externo');
    expect(screen.getByLabelText<HTMLSelectElement>('Programa Institucional').value).toBe('');
  });

  it('actualiza solo la vista previa y habilita el PDF al recibir los filtros aplicados', async () => {
    const panel = document.createElement('div'); panel.id = 'reporte-preview'; panel.innerHTML = 'Anterior'; document.body.append(panel);
    const carga = document.createElement('div'); carga.id = 'reporte-carga'; carga.hidden = true; document.body.append(carga);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => '<div id="reporte-preview" data-exportable="true">Actualizado</div>' });
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(<FiltrosReporte paises={[]} organizaciones={[]} programas={[]} fechaInicioDefault="2026-01-01" fechaTerminoDefault="2026-12-31" />);
      fireEvent.change(screen.getByLabelText(/fecha de inicio/i), { target: { value: '2026-02-01' } });
      expect(screen.getByRole<HTMLButtonElement>('button', { name: /exportar pdf/i }).disabled).toBe(true);
      expect(panel.textContent).toBe('Anterior');
      await waitFor(() => expect(panel.textContent).toBe('Actualizado'), { timeout: 3000 });
      expect(fetchMock.mock.calls[0][0]).toContain('fechaInicio=2026-02-01');
      expect(screen.getByRole<HTMLButtonElement>('button', { name: /exportar pdf/i }).disabled).toBe(false);
      expect(carga.hidden).toBe(true);
    } finally { cleanup(); panel.remove(); carga.remove(); }
  });

  it('el preset programa elige actividad compatible en lugar del primer nombre del catálogo', () => {
    render(<FiltrosReporte paises={paisesMock} organizaciones={organizacionesMock} programas={programasMock}
      paisIdDefault="pais-cl" fechaInicioDefault="2026-01-01" fechaTerminoDefault="2026-12-31"
      actividadProgramas={[{ programaId: 'prog-2', paisId: 'pais-cl', inicio: '2026-06-01', termino: '2026-06-30' }]} />);
    fireEvent.click(screen.getByRole('button', { name: /Reporte por programa/ }));
    expect(screen.getByLabelText<HTMLSelectElement>('Programa Institucional').value).toBe('prog-2');
    fireEvent.change(screen.getByLabelText(/fecha de inicio/i), { target: { value: '2027-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: /Reporte por programa/ }));
    expect(screen.getByRole('alert').textContent).toContain('No hay programas con planes');
  });

  it('conserva las fechas del servidor aunque el cliente esté en otro año', () => {
    vi.useFakeTimers();
    const anioServidor = hoyEnPais([{ id: 'pais-cl', zonaHoraria: 'America/Santiago' }], 'pais-cl',
      new Date('2027-01-01T01:00:00Z')).slice(0, 4);
    vi.setSystemTime(new Date('2028-01-01T01:00:00Z'));
    render(<FiltrosReporte paises={paisesMock} paisIdDefault="pais-cl" organizaciones={[]} programas={[]}
      fechaInicioDefault={`${anioServidor}-01-01`} fechaTerminoDefault={`${anioServidor}-12-31`} />);
    expect((screen.getByLabelText(/fecha de inicio/i) as HTMLInputElement).value).toBe('2026-01-01');
    expect((screen.getByLabelText(/fecha de término/i) as HTMLInputElement).value).toBe('2026-12-31');
  });

  it('sin defaults del servidor muestra fechas vacías deterministas y exige completarlas', () => {
    render(<FiltrosReporte paises={paisesMock} organizaciones={[]} programas={[]} />);
    expect((screen.getByLabelText(/fecha de inicio/i) as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText(/fecha de término/i) as HTMLInputElement).value).toBe('');
    fireEvent.submit(screen.getByRole('button', { name: /exportar pdf/i }).closest('form')!);
    expect(screen.getByRole('alert').textContent).toContain('La fecha de inicio es obligatoria');
  });
});

describe('Exportación GET/POST: indicadores y auditoría', () => {
  const paisId = '00000000-0000-4000-8000-0000000000c1';
  const filtros = { fechaInicio: '2026-01-01', fechaTermino: '2026-12-31', paisId,
    organizacionId: null, programaId: null, indicadoresIds: ids };
  let rpc: ReturnType<typeof vi.fn>;
  let from: ReturnType<typeof vi.fn>;
  let order: ReturnType<typeof vi.fn>;
  let locals: App.Locals;

  beforeEach(() => {
    vi.clearAllMocks();
    rpc = vi.fn().mockResolvedValue({ data: 'id-auditoria', error: null });
    order = vi.fn().mockResolvedValue({ data: catalogo, error: null });
    from = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ order }) });
    locals = { user: { id: 'usuario' }, rol: 'coordinador', paisActivoId: paisId,
      paises: [{ id: paisId, zonaHoraria: 'America/Santiago' }], supabase: { from, rpc },
    } as unknown as App.Locals;
    vi.mocked(compilarReporte).mockResolvedValue({
      organizaciones: { total: 0 }, planes: { total: 1 }, acciones: { total: 0 },
      compromisos: { total: 0 }, donaciones: { total: 0 }, indicadores: { total: 0 },
    } as ReporteCompilado);
    vi.mocked(generarPdfReporte).mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
  });

  afterEach(() => { vi.useRealTimers(); });

  async function ejecutar(metodo: 'GET' | 'POST', params: URLSearchParams, body?: unknown, formato = 'application/json') {
    const url = new URL(`http://localhost/app/reportes/exportar?${params}`);
    const request = {
      headers: new Headers({ 'content-type': formato }),
      json: async () => body,
      formData: async () => body,
    };
    const contexto = { locals, url, request, redirect: vi.fn() } as unknown as Parameters<typeof GET>[0];
    return (metodo === 'GET' ? GET(contexto) : POST(contexto)) as Promise<Response>;
  }

  function paramsConIds(indicadoresIds: string[] = ids) {
    const params = new URLSearchParams({ fechaInicio: filtros.fechaInicio, fechaTermino: filtros.fechaTermino });
    indicadoresIds.forEach((id) => params.append('indicadoresIds', id));
    return params;
  }

  function comprobarFiltrosAuditados(esperados: FiltrosValidados = filtros) {
    expect(compilarReporte).toHaveBeenCalledWith(locals.supabase, esperados);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('registrar_exportacion_reporte', { p_filtros: esperados, p_tipo: 'interno' });
  }

  it('GET conserva todos los IDs repetidos hasta la compilación y auditoría', async () => {
    const respuesta = await ejecutar('GET', paramsConIds());
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('content-type')).toBe('application/pdf');
    expect(new Uint8Array(await respuesta.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]));
    comprobarFiltrosAuditados();
  });

  it('POST JSON usa el array del cuerpo y conserva el país explícitamente vacío', async () => {
    const respuesta = await ejecutar('POST', paramsConIds([ids[1]]), { ...filtros, paisId: '', indicadoresIds: [ids[0]] });
    expect(respuesta.status).toBe(200);
    comprobarFiltrosAuditados({ ...filtros, paisId: null, indicadoresIds: [ids[0]] });
  });

  it.each(['application/x-www-form-urlencoded', 'multipart/form-data'])('POST %s conserva valores múltiples', async (formato) => {
    const form = new FormData();
    form.set('fechaInicio', filtros.fechaInicio);
    form.set('fechaTermino', filtros.fechaTermino);
    ids.forEach((id) => form.append('indicadoresIds', id));
    const respuesta = await ejecutar('POST', new URLSearchParams(), form, formato);
    expect(respuesta.status).toBe(200);
    comprobarFiltrosAuditados();
  });

  it.each(['GET', 'POST'] as const)('%s rechaza claves que no son visibles en el catálogo antes de compilar o auditar', async (metodo) => {
    order.mockResolvedValue({ data: catalogo.slice(0, 1), error: null });
    const respuesta = await ejecutar(metodo, paramsConIds([ids[1]]), { ...filtros, indicadoresIds: [ids[1]] });
    expect(respuesta.status).toBe(400);
    expect((await respuesta.json()).mensaje).toContain('catálogo autorizado');
    expect(compilarReporte).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(['GET', 'POST'] as const)('%s rechaza IDs arbitrarios y más de 100 antes de consultar datos', async (metodo) => {
    for (const invalidos of [['id-arbitrario'], Array.from({ length: 101 }, () => ids[0])]) {
      const respuesta = await ejecutar(metodo, paramsConIds(invalidos), { ...filtros, indicadoresIds: invalidos });
      expect(respuesta.status).toBe(400);
    }
    expect(from).not.toHaveBeenCalled();
    expect(compilarReporte).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('POST JSON rechaza indicadoresIds escalar, null o cuerpo inválido', async () => {
    for (const body of [{ indicadoresIds: ids[0] }, { indicadoresIds: null }, null, []]) {
      expect((await ejecutar('POST', new URLSearchParams(), body)).status).toBe(400);
    }
    expect(compilarReporte).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(['GET', 'POST'] as const)('%s sin selección significa todos, sin heredar IDs anteriores del formulario', async (metodo) => {
    const form = new FormData();
    form.set('fechaInicio', filtros.fechaInicio);
    form.set('fechaTermino', filtros.fechaTermino);
    const respuesta = await ejecutar(metodo, metodo === 'GET' ? paramsConIds([]) : paramsConIds(), form, 'application/x-www-form-urlencoded');
    expect(respuesta.status).toBe(200);
    comprobarFiltrosAuditados({ ...filtros, indicadoresIds: [] });
  });

  it('no exporta ni audita si falla el catálogo', async () => {
    order.mockResolvedValue({ data: null, error: { message: 'Sin conexión' } });
    expect((await ejecutar('GET', paramsConIds())).status).toBe(500);
    expect(compilarReporte).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('no audita si falla la generación', async () => {
    vi.mocked(generarPdfReporte).mockRejectedValueOnce(new Error('Fallo simulado'));
    expect((await ejecutar('GET', paramsConIds())).status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(['GET', 'POST'] as const)('%s calcula fechas del año local del país resuelto', async (metodo) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T01:00:00Z'));
    expect((await ejecutar(metodo, new URLSearchParams(), {})).status).toBe(200);
    comprobarFiltrosAuditados({ ...filtros, indicadoresIds: [] });
  });

  it.each(['GET', 'POST'] as const)('%s con todos los países usa UTC explícito al cruzar el año', async (metodo) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T01:00:00Z'));
    expect((await ejecutar(metodo, new URLSearchParams('paisId='), { paisId: '' })).status).toBe(200);
    comprobarFiltrosAuditados({ ...filtros, fechaInicio: '2027-01-01', fechaTermino: '2027-12-31', paisId: null, indicadoresIds: [] });
  });
});
