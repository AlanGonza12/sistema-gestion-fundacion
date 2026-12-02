import { PLANTILLA_INSTITUCIONAL as plantilla } from '@/modules/reportes/plantilla-institucional';
import type { ReporteCompilado } from '@/modules/reportes/compilacion';
import type { ReporteExterno } from '@/modules/reportes/externo';

export type PropsPrevisualizacionReporte = (
  | { tipo: 'interno'; reporte: ReporteCompilado }
  | { tipo: 'externo'; reporte: ReporteExterno }) & { detalles?: Array<{ etiqueta: string; filas: string[] }> };

/** Vista resumida de la identidad visual; main conecta este componente a la página.
 * La variante externa solo muestra cifras permitidas y no recorre registros.
 * No pretende reproducir los saltos de página ni todas las tablas del PDF.
 */
export default function PrevisualizacionReporte({ tipo, reporte, detalles }: PropsPrevisualizacionReporte) {
  // Ambos ReporteCompilado y ReporteExterno tienen porMoneda en donaciones (RF55/RF61).
  const monedas = reporte.donaciones.porMoneda;
  const periodo = 'periodo' in reporte ? reporte.periodo : reporte.filtros;
  const encuadre = plantilla.logo.encuadre;
  const cifras = [
    ['Organizaciones', reporte.organizaciones.total],
    ['Beneficiarios atendidos', reporte.organizaciones.totalBeneficiarios],
    ['Planes', reporte.planes.total],
    ['Acciones', reporte.acciones.total],
    ['Compromisos', reporte.compromisos.total],
    ['Donaciones', reporte.donaciones.total],
    ['Indicadores', reporte.indicadores.total],
  ] as const;
  return (
    <section className="reporte-documento" aria-label="Previsualización institucional" style={{
      background: plantilla.colores.papel, color: plantilla.colores.texto,
      fontFamily: `${plantilla.tipografia.familia}, sans-serif`, fontSize: '.875rem',
      maxWidth: '100%', width: '100%', boxSizing: 'border-box',
    }}>
      <header style={{ borderBottom: `3px solid ${plantilla.colores.acento}`, paddingBottom: 12 }}>
        <div style={{ display: 'inline-block', padding: 0, background: plantilla.colores.papel }}>
          <svg role="img" aria-label={plantilla.institucion} width={plantilla.logo.anchoMaximo}
            height={plantilla.logo.anchoMaximo * encuadre.alto / encuadre.ancho}
            viewBox={`${encuadre.x} ${encuadre.y} ${encuadre.ancho} ${encuadre.alto}`}
            style={{ display: 'block', overflow: 'hidden' }}>
            <image href={plantilla.logo.src} width={plantilla.logo.anchoOrigen} height={plantilla.logo.altoOrigen} />
          </svg>
        </div>
        <p style={{ color: plantilla.colores.primario }}>{plantilla.institucion}</p>
      </header>
      <h2 style={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.4, color: plantilla.colores.primario, overflowWrap: 'anywhere' }}>
        {plantilla.titulos[tipo]}
      </h2>
      <p>Período: {periodo.fechaInicio} al {periodo.fechaTermino}</p>
      {tipo === 'externo' && <p>Versión agregada para donantes y organismos externos. Excluye datos de contacto, documentos legales e identidad personal.</p>}
      <table className="reporte-resumen">
        <caption style={{ textAlign: 'left', fontWeight: 700, marginBottom: 12 }}>Resumen general</caption>
        <thead><tr>
          <th scope="col">Concepto</th>
          <th scope="col">Total</th>
        </tr></thead>
        <tbody>{cifras.map(([etiqueta, valor]) => <tr key={etiqueta}>
          <th scope="row">
            {tipo === 'interno' && detalles?.some(detalle => detalle.etiqueta === etiqueta) ? <details className="reporte-detalle-concepto">
              <summary>{etiqueta}</summary>
              <ul>{detalles.find(detalle => detalle.etiqueta === etiqueta)!.filas.map((fila, i) => <li key={i}>{fila}</li>)}</ul>
              {detalles.find(detalle => detalle.etiqueta === etiqueta)!.filas.length === 0 && <p>Sin registros.</p>}
            </details> : etiqueta}
          </th>
          <td>{valor.toLocaleString('es-CL')}</td>
        </tr>)}</tbody>
      </table>
      {monedas.length > 0 && <table style={{width: '100%', marginTop: 16}}>
        <caption>Valorizaciones por moneda</caption>
        <thead><tr><th scope="col">Moneda</th><th scope="col">Valor estimado</th><th scope="col">Pendientes</th></tr></thead>
        <tbody>{monedas.map(grupo => <tr key={grupo.moneda ?? 'sin-moneda'}>
          <th scope="row">{grupo.moneda ?? 'Sin moneda'}</th>
          <td>{grupo.total === null ? 'Sin valor estimado' : grupo.total.toLocaleString('es-CL')}</td><td>{grupo.sinValor}</td>
        </tr>)}</tbody>
      </table>}
      {tipo === 'externo' && 'porUnidad' in reporte.indicadores && <table style={{ width: '100%', marginTop: 16 }}>
        <caption style={{ textAlign: 'left', fontWeight: 700 }}>Indicadores por unidad</caption>
        <thead><tr>
          <th scope="col">Unidad</th><th scope="col">Meta</th><th scope="col">Resultado</th>
        </tr></thead>
        <tbody>{reporte.indicadores.porUnidad.map((grupo) => <tr key={grupo.unidad}>
          <th scope="row" style={{ overflowWrap: 'anywhere' }}>{grupo.unidad}</th>
          <td>{grupo.metaTotal.toLocaleString('es-CL')}</td>
          <td>{grupo.resultadoTotal === null ? 'Sin resultado' : grupo.resultadoTotal.toLocaleString('es-CL')}</td>
        </tr>)}</tbody>
      </table>}
    </section>
  );
}
