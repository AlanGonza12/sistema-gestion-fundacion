import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ReporteExterno } from '@/modules/reportes/externo';
import { PLANTILLA_INSTITUCIONAL as plantilla } from '@/modules/reportes/plantilla-institucional';
import PrevisualizacionReporte from './PrevisualizacionReporte';

const externo: ReporteExterno = {
  generadoEn: '2026-10-26T12:00:00Z', periodo: { fechaInicio: '2026-01-01', fechaTermino: '2026-12-31' },
  organizaciones: { total: 1, totalBeneficiarios: 100 },
  planes: { total: 1, activos: 1, historicos: 0, avancePromedio: 50 },
  acciones: { total: 1, cumplidas: 0, enDesarrollo: 1, noIniciadas: 0, canceladas: 0 },
  compromisos: { total: 0, cumplidos: 0, pendientes: 0, porcentajeCumplimiento: 0 },
  donaciones: { total: 0, porMoneda: [], porEstado: {}, porTipo: {} },
  indicadores: { total: 2, conResultado: 1, pendientes: 1, porUnidad: [
    { unidad: 'personas', metaTotal: 100, resultadoTotal: 0, conResultado: 1, sinResultado: 0 },
    { unidad: 'actividades', metaTotal: 20, resultadoTotal: null, conResultado: 0, sinResultado: 1 },
  ] },
};

describe('previsualización institucional lista para conectar', () => {
  it('reutiliza la identidad y muestra unidades separadas sin detalles privados', () => {
    const alterado = { ...externo, secreto: 'DATO-PRIVADO', items: [{ nombre: 'PERSONA-PRIVADA' }] };
    const html = renderToStaticMarkup(<PrevisualizacionReporte tipo="externo" reporte={alterado} detalles={[{ etiqueta: 'Planes', filas: ['PERSONA-PRIVADA'] }]} />);
    expect(html).toContain(plantilla.logo.src);
    expect(html).toContain(plantilla.titulos.externo);
    expect(html).toContain(plantilla.colores.primario);
    expect(html).toContain(plantilla.colores.acento);
    expect(html).toContain('personas');
    expect(html).toContain('actividades');
    expect(html).toContain('Sin resultado');
    expect(html).not.toContain('DATO-PRIVADO');
    expect(html).not.toContain('PERSONA-PRIVADA');
    expect(html).not.toContain('Tipografía temporal');
    expect(html).not.toContain('Validación final pendiente');
    expect(html).not.toContain('RF63');
  });
});
