import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import TarjetasDashboard from '../../src/components/dashboard/TarjetasDashboard';
import ListadoSeguimiento, { type AccionSeguimiento } from '../../src/components/dashboard/ListadoSeguimiento';
import { calcularUrgencia } from '../../src/modules/acciones/urgencia';
import '../../src/styles/globals.css';

/**
 * S4-T10: monta los componentes de produccion con datos deterministas.
 * Playwright sirve el HTML mediante page.route; no agrega rutas publicas ni
 * simula consultas. La integracion de /app con Supabase se verifica aparte.
 */
const nombreLargo = `Organización ${'Comunitaria'.repeat(12)}`;
const acciones: AccionSeguimiento[] = [
  ['verde', '2026-11-10'],
  ['amarillo', '2026-10-25'],
  ['rojo', '2026-10-18'],
].map(([id, fecha]) => ({
  id, nombre: `Zz E2E ${id} ${'Seguimiento'.repeat(12)}`,
  fechaVencimiento: fecha, estado: 'en_desarrollo',
  nivelUrgencia: calcularUrgencia(fecha, 'en_desarrollo', '2026-10-16'),
  organizacionId: 'org-prueba', organizacionNombre: nombreLargo,
  programaId: 'programa-prueba', programaNombre: 'Programa de acompañamiento',
  planId: 'plan-prueba', planNombre: 'Plan de intervención comunitaria',
}));

function Escenario() {
  const modo = new URLSearchParams(location.search).get('modo');
  const [errorMetricas, setErrorMetricas] = useState(modo === 'error');
  const [errorSeguimiento, setErrorSeguimiento] = useState(modo === 'error');
  const vacio = modo === 'vacio';
  const metricas = {
    paisId: 'pais-prueba', nombrePais: 'Chile',
    organizacionesActivas: vacio ? 0 : 2, planesActivos: vacio ? 0 : 3,
    porcentajeAvance: 68, nivelUrgencia: 'amarillo' as const,
    accionesPrioritarias: 4, accionesVencidas: 1, accionesProximas: 3,
    organizacionesList: [{ id: 'org-prueba', nombre: nombreLargo, planesCount: 3 }],
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-4">
      <h1>Prueba de accesibilidad del dashboard</h1>
      <TarjetasDashboard metricas={metricas} currentPais="pais-prueba"
        error={errorMetricas ? 'No se pudieron cargar las métricas.' : null}
        onRetry={() => setErrorMetricas(false)} />
      <ListadoSeguimiento accionesProximas={vacio ? [] : acciones}
        accionesVencidas={vacio ? [] : [{ ...acciones[2], id: 'vencida',
          nombre: 'Zz E2E vencida', fechaVencimiento: '2026-10-15' }]}
        error={errorSeguimiento ? 'No se pudo cargar el seguimiento.' : null}
        onRetry={() => setErrorSeguimiento(false)} currentPais="pais-prueba" />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Escenario />);
