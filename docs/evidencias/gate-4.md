# Gate 4 — verificación de cierre

Fecha: 19 de octubre de 2026. Responsable: Bastián Salas (Product Owner).
Base integrada: `2a42b56`, con PR 16, 17 y 18 fusionados.

## Estado

**GO técnico en entorno local**. Los checks finales permanecen en verde.
Se cumplieron los criterios
funcionales y los umbrales de rendimiento medidos. La publicación del cierre
en main y la apertura de Fase 5 se realizan después de registrar estos cambios.

## Inventario de las doce tareas

| Tarea | Entrega integrada | Comprobación |
|---|---|---|
| S4-T01, Diego | Navegación y Dashboard; scripts de medición y optimizaciones | RNF14/RNF16 sobre build Vercel local, con volumen |
| S4-T02, Diego | Medición del compilador y generador PDF reales | RNF17 y verificación del contenido |
| S4-T03, Zamora | `urgencia-vistas.ts` y prueba de no persistencia | Vitest y pgTAP 35 |
| S4-T04, Zamora | `e2e/dashboard.spec.ts` | País inicial, cambio territorial, métricas, enlaces, móvil y estados terminales |
| S4-T05, Alan | Conteos de Organizaciones y métricas/avance de Planes | Pruebas de métricas y E2E integrado |
| S4-T06, Alan | Esquema, consultas paginadas y compilación de reportes | Pruebas de compilación y contenido del PDF |
| S4-T07, Pablo | Consultas de próximas y vencidas por país | Pruebas de seguimiento y E2E |
| S4-T08, Pablo | PDF JavaScript con `pdf-lib` | Pruebas de PDF, build Vercel y benchmark real |
| S4-T09, Salas | Permisos, login, RLS y medición RNF15 | pgTAP 33, Vitest de fallos y `e2e/permisos.spec.ts` |
| S4-T10, Salas | Indicador de urgencia, contraste y accesibilidad | Vitest y Playwright con componentes reales |
| S4-T11, José | Tarjetas y página de Dashboard con consultas reales | E2E integrado y accesibilidad |
| S4-T12, José | Listados de seguimiento y enlaces reales | E2E integrado y accesibilidad |

## Validaciones ejecutadas

- Esquema reiniciado desde cero y cuentas semilla creadas.
- 409 comprobaciones pgTAP aprobadas en 35 archivos, sin modificar las
  precondiciones del seed. La prueba de no persistencia pasa de 33 a 35
  para eliminar la numeración duplicada; no se modifica una migración.
- Regresión de la migración RLS 0045 comprobada por mutación: al abrir
  temporalmente las tres políticas SELECT fallan los nueve casos de falta
  de perfil, identidad y revocación. El rollback restaura las políticas.
- Batería E2E completa con `E2E_AUTH=1`: 99 aprobadas, cinco omitidas por
  ámbito de viewport y cero fallos, en escritorio y móvil.
- Check sin errores ni advertencias (nueve hints previos), y build Vercel
  completo. La suite unitaria final tiene 559 pruebas aprobadas en 72 archivos,
  incluida la regresión del tamaño máximo de página.

## Ajustes de cierre y titularidad

Durante el cierre se completan los pendientes integrados de las parejas.
Los siguientes cambios ajenos se registran para comunicar al equipo:

- José: las tarjetas y el listado se renderizan en servidor sin hidratación
  innecesaria, ya que en `/app` solo presentan datos y enlaces. Los estados
  interactivos de los componentes conservan sus pruebas independientes.
- Zamora/Diego: la paginación habitual muestra 50 filas y conserva todas las
  demás páginas, totales y contexto. `?porPagina=500` permite verificar la
  carga máxima de RNF16; solo se admiten tamaños 50, 100 y 500. Los enlaces
  anterior/siguiente conservan el tamaño y ofrecen área táctil de 48 px.
- Diego: el arnés de navegación comprueba el número correcto de filas de
  cada escenario, incluidas las 500 del caso máximo. No se reducen los
  datos consultados ni los totales para mejorar artificialmente el tiempo.
- Diego: el arnés PDF permite limitar el transporte a 5 Mbps, declara ese
  caudal en una cabecera y el adaptador exige que coincida con el declarado.
  El tiempo incluye recibir el documento completo, antes de inspeccionarlo.
- Zamora: renumeración de `33_urgencia_no_almacenada.sql` a 35, sin cambio
  de las aserciones.

## Entorno y alcance

Windows reservó temporalmente el rango de puertos 55256–55355. Las pruebas
usaron Supabase en 554xx y `.env` local adaptado; ambos archivos se restauraron
antes de publicar y los servidores de prueba y Supabase quedaron detenidos.
El cambio no es una migración de despliegue. Si Windows mantiene la reserva,
se debe resolver ese conflicto del equipo antes de arrancar de nuevo en 553xx.

Las mediciones utilizan el artefacto Vercel real mediante el preview local,
sin Vite, y el arnés PDF con las funciones reales compiladas para SSR. La
navegación aplica 5 Mbps mediante CDP; las muestras conservan entorno, volumen,
commit base, cambios locales y percentil nearest-rank. El PDF contrasta
conteos e identificadores con SQL independiente y verifica las filas del
documento, además de su cabecera, final y páginas. Se conservan las muestras
anteriores y las nuevas; la validación Cloud se repite en S5-T01.

El equipo del cierre es un Intel Core i7-12650H, 16 procesadores lógicos y
16 GB de RAM, Windows 10.0.26200, Node 24.11.1 y PostgreSQL 17.11. Difiere
del equipo de Diego (i5-1235U, aproximadamente 8 GB) que produjo las corridas
anteriores. El cumplimiento se atribuye al entorno declarado, sin afirmar
que se certificaron los mismos tiempos en aquel equipo.

## Resultados de aceptación

| Requerimiento/recorrido | Muestras | p95 | Límite | Resultado |
|---|---:|---:|---:|---|
| RNF14 Organizaciones | 30 | 346,64 ms | ≤ 1.500 ms | Cumple |
| RNF14 Donaciones | 30 | 138,04 ms | ≤ 1.500 ms | Cumple |
| RNF14 Indicadores | 30 | 138,76 ms | ≤ 1.500 ms | Cumple |
| RNF15 login backend completo | 100 | 24,2 ms | ≤ 500 ms | Cumple |
| RNF15 permisos RPC | 200 | 3,3 ms | ≤ 500 ms | Cumple |
| RNF15 escritura rechazada por RLS | 200 | 3,5 ms | ≤ 500 ms | Cumple |
| RNF15 lectura de 50 Acciones con RLS | 200 | 3,3 ms | ≤ 500 ms | Cumple |
| RNF16 Dashboard Chile, página habitual de 50 | 30 | 502,10 ms | ≤ 3.000 ms | Cumple |
| RNF16 cambio a Argentina | 30 | 556,89 ms | ≤ 3.000 ms | Cumple |
| RNF16 500 filas efectivamente visibles, cambio a Chile | 30 | 2.341,47 ms | ≤ 3.000 ms | Cumple |
| RNF17 compilación, generación y exportación PDF | 30 | 728,74 ms | < 3.000 ms | Cumple |

El ensayo máximo usa 100 Acciones adicionales «Zz E2E RNF16» en un Plan
separado de las Organizaciones de volumen. La consulta independiente verifica
555 Acciones de seguimiento de Chile, 500 visibles y sin IDs duplicados ni de
otro país. `scripts/fixture-rnf16.sql` reproduce el alta y, con `-v limpiar=1`,
la limpieza por borrado lógico. Las 100 Acciones y el Plan quedaron archivados.
Las 2.100 Acciones originales de volumen se conservan sin cambios.

La primera corrida con tamaño solicitado 500 solo contenía 306 Acciones
visibles de Argentina. Se preserva en `navegacion.json`, pero no acredita el
caso máximo. Ese caso lo acredita exclusivamente `dashboard-500.json`, que
registra 500 IDs efectivamente visibles en cada muestra.

El PDF incluye 52 Organizaciones, 302 Planes y 2.106 Acciones en 103 páginas
(202.222 bytes en la muestra conservada). El adaptador verifica los IDs del
contrato y los nombres de todas las filas dentro de las secciones del PDF,
incluida su multiplicidad. No se sustituye por una fixture estática.

Las muestras completas están en `docs/evidencias/cierre-fase-4/`:
`navegacion.json`, `dashboard-500.json`, `pdf.json`, `pdf-contenido.json` y
`rnf15.json`. El benchmark usa el build local optimizado y red controlada;
no se atribuye toda la diferencia con las corridas históricas a un solo
cambio de código ni se presenta como certificación de Vercel/Supabase Cloud.

## Repetición

Con el esquema limpio, las cuentas semilla, `seed:volumen` y `seed-demo.sql`
locales, se ejecuta el build, `scripts/preview-produccion.mjs --port 4326` y
`scripts/servidor-pdf-benchmark.mjs 4330`. Para el segundo servidor y su
adaptador se define `FGE_PDF_BENCH_MBPS=5`. Las credenciales de prueba se
entregan mediante `FGE_BENCH_EMAIL` y `FGE_BENCH_PASSWORD`; no se conservan JWT.

El arnés de navegación se ejecuta con `--iterations 30 --server-mode production
--network-mbps 5 --channel msedge` y los escenarios de Fase 4. Para la prueba
máxima se agrega la fixture RNF16 y el escenario `/app?porPagina=500`,
`cambioPais: Chile`, `registrosPorPagina: 500`; se limpia al finalizar.
El PDF usa `--mode real --adapter ./scripts/adaptador-pdf-real.mjs
--iterations 30`. RNF15 se repite con `node scripts/medir-rnf15.mjs 100 200`.
