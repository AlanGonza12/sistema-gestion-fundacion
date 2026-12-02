# Registro de rendimiento — Sprint 4

Responsable: Diego Andrés. S4-T01 / SCRUM-55 y S4-T02 / SCRUM-56.

## Alcance y condiciones

Este archivo conserva la **línea base oficial local previa a las optimizaciones** de Sprint 4 y las comparaciones posteriores. La integración local del 19 de octubre conecta las consultas y componentes reales de Dashboard/seguimiento y el compilador/generador PDF entregados por P1/P2/P3. Los resultados describen este entorno y recorrido; no acreditan por sí solos los RNF del despliegue Cloud.

| Condición | Línea base del 14 de octubre de 2026 |
|---|---|
| Rama / versión | `cierre/fase-3`, commit `575da75b289c44f7ceb9f1d1e9a3b1c497b3433e`; cambios locales de documentación y scripts, sin optimizaciones de la aplicación |
| Hardware | HP Laptop 15-dy5xxx; Intel Core i5-1235U, 10 núcleos / 12 procesadores lógicos; RAM física 8.245.334.016 bytes (7,68 GiB) |
| Sistema | Windows 11 Home Single Language, versión 10.0.26200 |
| Runtime | Node 24.19.0; Astro 7.2.8 en desarrollo; navegador Edge headless 155.0.4283.45 |
| Servidor | `http://127.0.0.1:4325`; Astro SSR en modo desarrollo, un proceso de benchmark secuencial |
| Supabase | API local `127.0.0.1:55321`; PostgreSQL 17.11; migraciones hasta 0044; Docker Engine 29.7.2 bajo Docker Desktop, límite de memoria 3.932.831.744 bytes (3,66 GiB) |
| Servicios | PostgreSQL, Auth, REST, Storage y función `auth-login` operativos; analítica Logflare/Vector excluida del arranque local |
| Sesión | Coordinador Chile, cuenta semilla, cookies reales `httpOnly`; país consultado Chile; sin cliente `service_role` en el benchmark |
| Pantalla | Escritorio 1440 × 900, idioma es-CL, zona America/Santiago |
| Red | Tráfico **loopback** entre navegador, Astro y Supabase. Sin limitación emulada. No se cerraron ni reconfiguraron servicios de otros proyectos; esta corrida no aisló todos los procesos de Windows. Adaptador Wi-Fi MediaTek MT7921 con enlace reportado de 1,2 Gbps; esa cifra no demuestra caudal disponible de Internet. No se ha medido una conexión externa de ≥5 Mbps |
| Volumen de referencia | `scripts/seed-volumen.sql`: 3 países, 50 Organizaciones, 300 Planes, 2.100 Acciones ficticias |
| Volumen total observado | 3 países, 72 Organizaciones, 302 Planes y 2.106 Acciones: volumen más 22 Organizaciones semilla y la demo (2 Planes / 6 Acciones) |
| Distribución territorial de volumen | Chile: 20 Organizaciones / 120 Planes / 840 Acciones; Argentina: 15 / 90 / 630; Uruguay: 15 / 90 / 630 |
| Repetición | 30 muestras por ruta; un calentamiento previo por ruta excluido; misma sesión/contexto de navegador con caché caliente; sin ejecuciones concurrentes del benchmark |

El script comprueba los conteos del volumen antes de medir y guarda una huella del conjunto de Acciones. El generador de volumen tiene fechas aleatorias: para comparar optimizaciones hay que reutilizar la misma base y huella, no reconstruir el conjunto entre corridas. La selección por país y paginación siguen las reglas reales de cada pantalla; cargar 2.100 Acciones en la base no significa mostrar 2.100 filas simultáneamente.

## Método y reproducibilidad

- Tiempo de navegación: reloj monotónico de Node desde `page.goto` hasta contenido esperado visible, fuentes listas, hidratación `client:load` terminada y dos cuadros de animación. Incluye SSR, red local y trabajo del navegador, además del pequeño coste de instrumentación Playwright. No es solo TTFB ni una medición de servidor aislado.
- Login, creación del navegador y verificación del volumen quedan fuera de las muestras. Las peticiones de calentamiento se guardan aparte, no se mezclan con la distribución.
- p95: ordenar de menor a mayor y tomar la posición `ceil(0,95 × N)`, contando desde 1 (nearest rank). Con N=30 corresponde a la posición 29; con N=15, al máximo. Es un percentil empírico, no una garantía estadística poblacional.
- Un redireccionamiento al login, error HTTP, error de consulta, contenido esperado ausente o hidratación incompleta invalida el escenario. No se descarta un fallo para mejorar el p95 ni se comparan series incompletas.
- RNF14: p95 **≤1.500 ms**. RNF16 y RNF17: p95 **<3.000 ms**, conforme al criterio de Sprint 4. El estado se decide con el valor sin redondear.
- La línea base se ejecuta en desarrollo y con caché caliente. No incluye primer arranque de Astro, carga fría de módulos, cambio de país ni navegadores móviles; estos escenarios requieren corridas separadas.

### Preparar el entorno (PowerShell)

```powershell
npx supabase start -x logflare,vector
# En otra terminal: mantener el flujo de login real operativo.
npx supabase functions serve auth-login
# Conserva semillas/demo y añade volumen idempotentemente, en una transacción.
Get-Content -Raw -Encoding utf8 scripts/seed-volumen.sql |
  docker exec -i supabase_db_Proyecto_Fundacion_01 psql -U postgres -d postgres -X -v ON_ERROR_STOP=1 -1
# Los escenarios por defecto verifican también la demo de Donaciones/Indicadores.
Get-Content -Raw -Encoding utf8 scripts/seed-demo.sql |
  docker exec -i supabase_db_Proyecto_Fundacion_01 psql -U postgres -d postgres -X -v ON_ERROR_STOP=1
```

En una terminal dedicada al servidor:

```powershell
$env:ASTRO_DEV_BACKGROUND = '0'
$env:ASTRO_TELEMETRY_DISABLED = '1'
npm run dev -- --host 127.0.0.1 --port 4325 --ignore-lock
```

En otra terminal, definir las credenciales de la cuenta **semilla local** y ejecutar:

```powershell
$env:FGE_BENCH_EMAIL = 'coord.cl@fge.org'
$env:FGE_BENCH_PASSWORD = '<contraseña de la cuenta semilla local>'
node scripts/medir-rendimiento.mjs --self-test
node scripts/medir-rendimiento.mjs --base-url http://127.0.0.1:4325 --iterations 30 --warmup 1 --channel msedge --server-mode dev --profile-label 'Coordinador Chile' --output test-results/rendimiento/comparacion.json
```

Para una comparación adicional bajo red emulada: `--network-mbps 5 --latency-ms 20`. Se registra como otra condición, no como medida de la red física ni se mezcla con esta línea base. El modo PDF con peticiones API debe medirse sin esa emulación de navegador.

## 1. Navegación habitual — RNF14

Resultados de la corrida oficial local iniciada el 2026-10-14T16:39:08.871Z (UTC), en milisegundos. Total: 120 muestras válidas y 4 calentamientos excluidos, sin errores de escenario. El inicio actual es una pantalla de accesos, **no el Dashboard de Sprint 4**. Organizaciones usa el volumen filtrado por Chile; Donaciones e Indicadores incluyen los registros reales ficticios de la demo, sin sustituciones ni mocks.

<!-- BASELINE-TABLE -->
| Métrica / escenario | RNF / requisito | N.º muestras | Mínimo (ms) | Promedio (ms) | p95 (ms) | Estado local |
|---|---|---:|---:|---:|---:|---|
| `/app` | RNF14 ≤1.500 ms | 30 | 551.62 | 1705.69 | 3460.92 | Requiere optimización |
| `/app/organizaciones` | RNF14 ≤1.500 ms | 30 | 701.44 | 1086.52 | 1620.13 | Requiere optimización |
| `/app/donaciones` | RNF14 ≤1.500 ms | 30 | 739.68 | 1448.02 | 2658.77 | Requiere optimización |
| `/app/indicadores` | RNF14 ≤1.500 ms | 30 | 710.60 | 1961.63 | 3977.26 | Requiere optimización |
<!-- /BASELINE-TABLE -->

Muestras y metadatos: [baseline-2026-10-14.json](../evidencias/rendimiento/baseline-2026-10-14.json). Esta evidencia conserva tiempos brutos, calentamientos, TTFB, versión, navegador, país, conteos y huella de datos. Nunca guarda contraseña, tokens ni cookies.

### Diagnóstico auxiliar de primer byte

Tiempo desde el inicio de navegación hasta recibir el primer byte, según Navigation Timing del navegador. No sustituye la métrica completa ni permite atribuir automáticamente un pico a una consulta específica.

| Escenario | TTFB p95 (ms) |
|---|---:|
| `/app` | 3040.60 |
| `/app/organizaciones` | 1198.70 |
| `/app/donaciones` | 2329.20 |
| `/app/indicadores` | 3145.80 |

### Comparaciones posteriores

| Versión / fecha | Métrica / escenario | RNF | N.º muestras | Mínimo (ms) | Promedio (ms) | p95 (ms) | Estado |
|---|---|---|---:|---:|---:|---:|---|
| Pendiente | Repetir las cuatro vistas con la misma base y condiciones | RNF14 | — | — | — | — | Pendiente de optimización / nueva medición |

Conservar la corrida anterior y la posterior. Para fallos RNF14, separar TTFB del tiempo de render para orientar consultas a P1 y componentes a P2. No modificar consultas/componentes ajenos desde la instrumentación.

## Comparación con el empaquetado de producción — 14 de octubre

`npm run build` terminó correctamente con Astro 7.2.8 y `@astrojs/vercel`. Se ejecutó `npm run preview`, pero el adaptador devuelve **"The @astrojs/vercel adapter does not support the preview command"**. Por eso la columna Prod corresponde al artefacto Vercel optimizado servido localmente, no a una ejecución exitosa de `astro preview`.

[preview-produccion.mjs](../../scripts/preview-produccion.mjs) importa el handler `fetch` indicado por `.vercel/output/functions/_render.func/.vc-config.json`, sirve `.vercel/output/static` y conserva los headers de cookies y el cache-control de assets con hash. No cambia el adaptador, las consultas ni las políticas. No utiliza Vite ni recompila módulos durante las peticiones. El host queda limitado a `127.0.0.1`.

No emula el CDN de Vercel, distribución regional, límites serverless ni cold starts. Este resultado comprueba RNF14 en el entorno local del build; la aceptación Cloud aún requiere sus propias condiciones de red y despliegue.

| Vista | p95 Dev (`astro dev`) | p95 Prod (artefacto Vercel local) | Requisito RNF14 | Estado Prod |
|---|---:|---:|---|---|
| `/app` | 3.461 s | 4.246 s | ≤1,500 s | Requiere optimizaciÃ³n |
| `/app/organizaciones` | 1.620 s | 1.507 s | ≤1,500 s | Requiere optimizaciÃ³n |
| `/app/donaciones` | 2.659 s | 1.255 s | ≤1,500 s | Cumple (local) |
| `/app/indicadores` | 3.977 s | 1.964 s | ≤1,500 s | Requiere optimizaciÃ³n |

Se conservaron commit, hardware, versión de Node/Edge, viewport, sesión de Coordinador Chile, país Chile, volumen total y huella de las Acciones. Cada vista tiene 30 muestras válidas y un calentamiento excluido: 120 muestras, sin errores de escenario. El intento inicial de preparación fallido no forma parte de esta serie. Supabase se arrancó conservando los datos, sin reset ni regeneración del volumen. Las corridas son secuenciales y realizadas en momentos distintos; no se aisló la carga de otros procesos del equipo, por lo que la diferencia Dev/Prod no demuestra por sí sola causalidad del empaquetado.

| Vista | N | Mínimo Prod (ms) | Promedio Prod (ms) | p95 Prod (ms) | TTFB p95 Prod (ms) |
|---|---:|---:|---:|---:|---:|
| `/app` | 30 | 448.49 | 1696.62 | 4245.82 | 3979.00 |
| `/app/organizaciones` | 30 | 494.56 | 914.54 | 1507.19 | 1183.70 |
| `/app/donaciones` | 30 | 429.80 | 776.80 | 1255.42 | 1025.50 |
| `/app/indicadores` | 30 | 701.72 | 1217.34 | 1964.42 | 1774.80 |

Datos brutos: [produccion-2026-10-14.json](../evidencias/rendimiento/produccion-2026-10-14.json). El estado usa los tiempos sin redondear: Organizaciones queda 7,19 ms por encima de 1.500 ms y necesita una nueva comprobación controlada tras cualquier ajuste, sin dar por aprobado el límite por redondeo.

### Repetir el build y la medición

Mantener Supabase y `auth-login` operativos con los comandos anteriores. En una terminal:

```powershell
npm run build
node scripts/preview-produccion.mjs --port 4326
```

En otra terminal, con `FGE_BENCH_EMAIL` y `FGE_BENCH_PASSWORD` de la cuenta semilla ya definidos:

```powershell
node scripts/medir-rendimiento.mjs --base-url http://127.0.0.1:4326 --iterations 30 --warmup 1 --channel msedge --server-mode vercel-production-local --profile-label 'Coordinador Chile' --output test-results/rendimiento/produccion-comparacion.json
```

### Diagnóstico técnico

**Ruta común de servidor.** El TTFB ocupa buena parte del tiempo observado. `/app` solo presenta accesos, sin consultas de Acciones ni agrupaciones de Indicadores: su p95 elevado no se explica por un índice ausente en esas tablas. El middleware ejecuta validación de usuario, lectura de perfil y resolución de países/operabilidad antes de renderizar cualquier vista. Las consultas de permisos de determinadas páginas añaden otro viaje a la API.

Un diagnóstico HTTP separado, posterior al benchmark, con JWT normal y tres muestras por operación obtuvo medias de 272,5 ms en `auth.getUser`, 359,5 ms en perfil, 79,1 ms en países y 122,5 ms en `paises_operables`. Esas cifras identifican el coste común y su variabilidad local; no son percentiles ni se suman como si constituyeran el tiempo exacto de una navegación. Conviene perfilar cada petición y reducir viajes/esperas redundantes manteniendo la autorización y la vigencia de la sesión. Ver [diagnostico-http-produccion-2026-10-14.json](../evidencias/rendimiento/diagnostico-http-produccion-2026-10-14.json).

**Índices y cardinalidad.** Se ejecutó `EXPLAIN (ANALYZE, BUFFERS)` dentro de una transacción de lectura, con `SET LOCAL ROLE authenticated` y claims del Coordinador Chile. Son equivalentes relacionales de las consultas, no el SQL literal generado por PostgREST con agregaciones JSON y joins laterales. Ver [planes-sql-produccion-2026-10-14.txt](../evidencias/rendimiento/planes-sql-produccion-2026-10-14.txt).

| Vista / operación | Evidencia SQL | Interpretación y siguiente acción |
|---|---|---|
| Organizaciones | 24 filas, índice `organizaciones_estado`; ejecución observada 261,16 ms | No aparece un escaneo completo de Acciones. Revisar viajes del middleware y coste RLS; no justificar otro índice solo por los 7,19 ms de exceso global |
| Donaciones | 1 fila; usa `donaciones_pais` y claves primarias de Organización/Programa; 48,92 ms | Cumple localmente. Sin evidencia de volumen excesivo o índice imprescindible ausente en este caso |
| Indicadores | Hash join sobre 3 asociaciones y 843 Acciones de Chile; devuelve 2 filas; filtro `puede_leer_pais(pais_id)` en Acciones; 701,60 ms | El plan alternativo puede evitar recorrer todas las Acciones y reevaluar RLS para cada fila. Revisar estadísticas y el plan exacto de PostgREST antes de modificar índices o SQL |
| `paises_operables` | Function Scan, 51,74 ms en una ejecución | Componente de coste común; examinar su frecuencia por navegación y el coste completo del RPC |

En Indicadores, `pg_stats` no devolvió estadísticas de `accion_indicador` y `pg_stat_user_tables` no registraba análisis de esa tabla. Existe ya la clave primaria `(accion_id, indicador_id)` y el índice `acciones_pais`. Un ensayo con hash/merge join desactivados **solo dentro de una transacción de lectura** obtuvo un plan alternativo en **62,89 ms**, frente a 701,60 ms del primero. Esto evidencia sensibilidad al plan y coste del filtro RLS; no es una optimización aplicada ni una comparación controlada de p95. No se alteró `ANALYZE`, índices, RLS ni configuración persistente. Ver [indicadores-plan-alternativo-2026-10-14.txt](../evidencias/rendimiento/indicadores-plan-alternativo-2026-10-14.txt).

La API real de metas respondió posteriormente en 61,8 ms de media, con **2 filas y 289 bytes de JSON de datos**, en tres muestras. Organizaciones devolvió 24 filas y 5.152 bytes. Estas cantidades no apoyan una hipótesis de gran transferencia de datos en las vistas actuales. Los bytes corresponden al JSON decodificado de datos, no al tráfico HTTP total. El generador de volumen no añade metas a las 2.100 Acciones: RNF16/Indicadores deberá revalidarse además con densidad representativa de asociaciones.

**Prioridad de revisión:** coste y variabilidad del middleware para Inicio; plan real, estadísticas y evaluaciones RLS para Indicadores; repetición controlada de Organizaciones, que está en el borde. Mantener Donaciones como referencia. P1/P2/P3 corregirán cada archivo conforme a la titularidad; no se implementaron optimizaciones de negocio en esta medición.

## 2. Dashboard y seguimiento — RNF16

### Condiciones de la integración del 19 de octubre

- HEAD de P3 `e6b5019`, P1 `6890a69` y P2 `9782d47`, integrados sin commit; los cambios locales de la página y los arneses forman parte del caso medido. Se conservan todos los archivos previos de rendimiento.
- Mismo equipo de 8 GB y volumen de referencia 3/50/300/2.100; volumen total 72/302/2.106. Los JSON de navegación registran conteos, huella de Acciones, CPU, sistema, navegador y estado de Git. No se ejecutó `db:reset`, ni se regeneró el volumen.
- Build Vercel de producción servido localmente en `127.0.0.1:4326`; PDF con funciones reales compiladas SSR en `127.0.0.1:4330`. Supabase local, migraciones hasta `0044`, sesión semilla de Coordinador Chile y RLS vigente. Las pruebas unitarias/build se completaron antes de cronometrar; PDF y navegador se miden secuencialmente.
- HTTP loopback, sin emulación de caudal/latencia. No se acreditó red externa ≥5 Mbps ni se reprodujeron recursos serverless/arranque frío de Vercel: los resultados aportan diagnóstico local, no aceptación Cloud. La medición de RNF15 de Salas se realizó en otro ordenador (16 GB, ver su informe) y tampoco acredita red Cloud.
- El arranque inicial mostró presión de memoria y un 503 de `auth-login` por límite de CPU. Esa preparación fallida se excluyó por completo, no se descartó una muestra de una serie válida. Para las corridas se detuvieron temporalmente Studio, pg-meta, Realtime, correo y Storage **de este proyecto**, conservando DB/Auth/REST/Kong/Edge Runtime; no se detuvieron ni reconfiguraron manualmente servicios de otros proyectos. Los cinco servicios auxiliares se restauraron y sus comprobaciones de salud quedaron correctas al finalizar.

<!-- RESULTADOS-FASE4 -->
Corrida de producción local del 2026-10-19, después de actualizar estadísticas SQL. 30 muestras por escenario y 1 calentamiento excluido. Los límites se evalúan sin redondear.

| Escenario | RNF / límite (ms) | N | Mínimo (ms) | Promedio (ms) | p95 (ms) | Estado local |
|---|---|---:|---:|---:|---:|---|
| dashboard-chile | RNF16 <3.000 | 27 | — | — | — | Medición inválida |
| organizaciones | RNF14 ≤1.500 | 30 | 602.05 | 1269.49 | 2303.76 | Requiere optimización |
| donaciones | RNF14 ≤1.500 | 30 | 467.15 | 1051.40 | 1753.88 | Requiere optimización |
| indicadores | RNF14 ≤1.500 | 30 | 483.04 | 1087.65 | 2020.45 | Requiere optimización |
| dashboard-cambio-argentina | RNF16 <3.000 | 30 | 3653.29 | 7462.15 | 14515.02 | Requiere optimización |

- dashboard-chile: Chile; 24 organizaciones activas, 121 planes activos, avance 14%; 489/489 acciones de seguimiento visibles, sin IDs repetidos ni de otro país.
- dashboard-cambio-argentina: Argentina; 31 organizaciones activas, 91 planes activos, avance 14%; 364/364 acciones de seguimiento visibles, sin IDs repetidos ni de otro país.

**Antes/después con los mismos datos:**

| Escenario | p95 antes ANALYZE (ms) | p95 después (ms) | Estado posterior |
|---|---:|---:|---|
| dashboard-chile | — | — | Medición inválida |
| organizaciones | 2303.93 | 2303.76 | Requiere optimización |
| donaciones | 862.91 | 1753.88 | Requiere optimización |
| indicadores | 1247.32 | 2020.45 | Requiere optimización |
| dashboard-cambio-argentina | — | 14515.02 | Requiere optimización |

El Dashboard previo quedó inválido por fallo SQL (57014) y error de vista; sus series parciales no tienen p95 de aceptación.

| Escenario | TTFB p95 (ms) | Recorrido p95 (ms) |
|---|---:|---:|
| organizaciones | 1133.20 | 2303.76 |
| donaciones | 920.80 | 1753.88 |
| indicadores | 932.00 | 2020.45 |
| dashboard-cambio-argentina | 13243.10 | 14515.02 |

Fuentes: [corrida final](../evidencias/rendimiento/integracion-2026-10-19.json) y [antes del mantenimiento](../evidencias/rendimiento/integracion-antes-analyze-2026-10-19.json).

```powershell
npm run build
node scripts/preview-produccion.mjs --port 4326
# En otra terminal, con las credenciales semilla en FGE_BENCH_EMAIL/PASSWORD:
node scripts/medir-rendimiento.mjs --base-url http://127.0.0.1:4326 --iterations 30 --warmup 1 --channel msedge --server-mode vercel-production-local --profile-label 'Coordinador Chile' --scenarios scripts/escenarios-fase4.json --output test-results/rendimiento/integracion.json
```
<!-- /RESULTADOS-FASE4 -->

**Integración necesaria:** `/app` de P2 contenía métricas y acciones de ejemplo, incluso después de integrar su rama. Se reemplazaron por `obtenerMetricasDashboard()` y `obtenerSeguimientoAcciones()`, ejecutadas en paralelo con el cliente de sesión; se adaptan mediante `presentarDashboard()`. Se conserva el cálculo territorial de urgencia de Zamora. El país proviene del selector común y su cookie autorizada, con UUID reales. Se retiró el selector duplicado CL/PE/CO. Ninguna consulta ni componente de P1/P2 se reescribió.

El seguimiento se filtra por el país consultado y pagina hasta 500 registros visibles; no se descarta el resto. Las pruebas cubren páginas de 500/200, ausencia de duplicados, aislamiento de presentación y urgencia global independiente de la página. El benchmark contrasta tarjetas y todos los IDs visibles con SQL independiente fuera del cronómetro, después de fuentes e hidratación React. Incluye apertura y cambio real de país mediante el POST del selector, redirección y render. La carga del antiguo Inicio de accesos del día 14 no es comparable directamente con este Dashboard.

## 3. RNF17 — Generación y exportación PDF (S4-T02 / SCRUM-56)

**Base de trabajo al 19 de octubre:** `feat/fase-4-pareja-3`, HEAD `e6b5019` (Zamora), más integración local sin commit de P1 `6890a69` y P2 `9782d47`. Se conserva el cierre aprobado de Fase 3. Las líneas base de navegación anteriores conservan su versión original `575da75`; no se atribuyen automáticamente al nuevo código.

### Criterios de la medición real

- Tres países, 50 Organizaciones, 300 Planes y 2.100 Acciones ficticias del volumen de referencia. Registrar conteos comprobados, filtros y huella del conjunto. Distinguir volumen de la base de filas realmente compiladas por los filtros.
- Sesión autenticada ordinaria y consultas sujetas a RLS. Alan entrega compilación/consultas en `src/modules/reportes/`; Pablo entrega el generador en `src/lib/pdf.ts`. Diego aporta medición, sin implementar esos módulos ni sustituirlos por mocks para acreditar RNF17.
- Medir compilación, generación serverless y exportación/recepción completa. El cronómetro empieza antes de compilar y termina cuando finaliza la exportación. Login, preparación del fixture y validación posterior quedan fuera.
- Usar 30 muestras secuenciales (mínimo 15) y un calentamiento excluido. p95 por nearest rank, posición `ceil(0,95 × N)` desde 1. No sumar percentiles de fases: el p95 exigido corresponde a los tiempos totales de cada recorrido.
- RNF17 exige **p95 <3.000 ms**. Exactamente 3.000 ms no cumple. Un documento incorrecto o un fallo invalida la corrida, aunque el tiempo observado sea bajo.
- Identificar equipo, versiones, entorno, límites serverless y condiciones de red. Para aprobación, acreditar red estable de al menos 5 Mbps. Loopback, ejecución de funciones locales y emulación de red se registran como condiciones distintas, sin certificar Vercel por extrapolación.
- Comprobar documento completo, cifras, filas, duplicados, unidades y campos autorizados contra el conjunto esperado. Un PDF estático, vacío o previamente compilado no acredita el requisito.

### Contrato del adaptador de prueba

[scripts/medir-pdf.mjs](../../scripts/medir-pdf.mjs) carga un adaptador `.mjs` en modo real. Los nombres siguientes pertenecen **al arnés**, no prescriben los exports definitivos de Alan/Pablo. El adaptador envolverá sus funciones reales cuando estén integradas.

| Export del adaptador | Entrada / salida | Responsabilidad |
|---|---|---|
| `preparar()` | `{ contexto, meta }` | Crear sesión/contexto una vez, comprobar el volumen y fijar filtros. Se excluye del tiempo medido |
| `compilarReporte(contexto)` | Datos compilados del reporte | Delegar en el compilador real de `src/modules/reportes/`, conservando permisos y filtros |
| `generarPdf(compilado, contexto)` | `Uint8Array` o `Buffer` | Delegar en `src/lib/pdf.ts` y generar de nuevo en cada muestra |
| `exportarPdf(pdf, contexto)` | `{ completa: true, bytesRecibidos, sha256 }` | Finalizar transporte/descarga. Hash y tamaño corresponden a los bytes efectivamente recibidos, no solo al buffer de origen |
| `validarContenido(compilado, pdf, contexto)` | `true` o fallo | Extraer/verificar contenido contra cifras y filas esperadas. Ocurre fuera del cronómetro, pero invalida resultados incorrectos |

`meta` requiere `fixture`, `volumen: { paises, organizaciones, planes, acciones }`, `entorno`, `red`, `perfil`, `filtros` y `alcance`. Estos campos describen datos de prueba y condiciones públicas. No incluir contraseñas, JWT, cookies, clientes Supabase ni datos personales. `contexto` puede contener la sesión, pero nunca se exporta al JSON.

El contrato por fases anterior sigue disponible para el fixture. Para las funciones reales se agregó `ejecutarRecorrido(contexto)`: una única petición HTTP recompila, genera y recibe el PDF completo; `validarContenido()` se ejecuta después del cronómetro. No se genera dos veces por muestra. El adaptador es [adaptador-pdf-real.mjs](../../scripts/adaptador-pdf-real.mjs), con la entrada [pdf-benchmark-entry.ts](../../scripts/pdf-benchmark-entry.ts) compilada para SSR de producción por [servidor-pdf-benchmark.mjs](../../scripts/servidor-pdf-benchmark.mjs). Solo escucha en loopback y usa JWT normal, perfil activo, cliente de sesión y RLS. No agrega una ruta de prueba al producto.

`Server-Timing` separa compilación y generación; el resto del tiempo total incluye autorización, transporte e instrumentación. Ese residuo no es exclusivamente descarga. El p95 decisivo corresponde al total de cada recorrido. El compilado se contrasta con SQL independiente por conteos e IDs; en cada PDF se comprueban estructura, secciones y multiplicidades de nombres exportados de Organizaciones, Planes y Acciones. Esto complementa las pruebas unitarias del generador; no constituye una inspección visual ni una comparación campo a campo de todas las categorías RF62.

La biblioteca entregada es compatible con serverless, pero estas ramas todavía no entregan un endpoint de Reportes desplegado en Vercel. El servidor de medición local ejecuta las funciones reales compiladas: **no emula el aislamiento, los límites de recursos ni los cold starts de Vercel**. La aceptación Cloud y el recorrido final de la interfaz quedan pendientes de su despliegue.

### Resultados RNF17 reales — 19 de octubre

<!-- RESULTADOS-PDF-REAL -->
| Escenario | RNF / límite (ms) | N | Mínimo (ms) | Promedio (ms) | p95 (ms) | Estado local |
|---|---|---:|---:|---:|---:|---|
| PDF completo antes ANALYZE | RNF17 <3.000 | 30 | 4713.30 | 9765.93 | 16380.76 | Requiere optimización |
| PDF completo después ANALYZE | RNF17 <3.000 | 30 | 2734.01 | 4341.57 | 8420.74 | Requiere optimización |

| Fase después de ANALYZE | Mínimo (ms) | Promedio (ms) | p95 (ms) |
|---|---:|---:|---:|
| compilacionMs | 1461.38 | 2708.00 | 5870.05 |
| generacionMs | 898.33 | 1385.02 | 2093.11 |
| exportacionMs | 126.71 | 248.55 | 498.00 |

30 documentos nuevos, más un calentamiento excluido, con 52 Organizaciones con planes, 302 Planes y 2.106 Acciones; 104 páginas, aproximadamente 498 KB por documento. Los 22 registros semilla sin Plan no aparecen en el reporte: el contrato compila Organizaciones desde sus Planes.

Muestras: [antes](../evidencias/rendimiento/pdf-real-antes-analyze-2026-10-19.json) y [después](../evidencias/rendimiento/pdf-real-2026-10-19.json). La suma de p95 de fases no es el p95 total. La verificación de contenido se ejecuta fuera del cronómetro y un fallo invalida la serie. El tiempo observado sigue siendo local; la aprobación en Cloud requiere su propia corrida.
<!-- /RESULTADOS-PDF-REAL -->

### Ejecución controlada del fixture

El fixture construye 50 Organizaciones, 300 Planes y 2.100 Acciones en memoria, verifica referencias y unicidad, recompila conteos, genera un PDF mínimo nuevo y comprueba integridad de la copia en memoria. El documento solo resume los conteos. No representa el Reporte completo RF62, no consulta Supabase, no utiliza sesión/red y no ejecuta serverless.

```powershell
node scripts/medir-pdf.mjs --self-test
node scripts/medir-pdf.mjs --mode fixture --iterations 30 --warmup 1 --output test-results/rendimiento/pdf-fixture.json
```

Resultado de control del arnés del 14 de octubre de 2026:

| Escenario | Muestras | Calentamientos excluidos | Mínimo (ms) | Promedio (ms) | p95 (ms) | Dictamen |
|---|---:|---:|---:|---:|---:|---|
| Fixture en memoria | 30 | 1 | 0.489 | 0.938 | 1.660 | Arnés validado; RNF17 **no evaluado** |

Evidencia: [pdf-fixture-2026-10-14.json](../evidencias/rendimiento/pdf-fixture-2026-10-14.json). Las comprobaciones cubren p95, media, muestras inválidas, límite estricto de 3.000 ms y rechazo de fallos del compilador, PDF inválido, exportación parcial, hash incorrecto y contenido no conforme.

Para repetir la medición real, con las credenciales semilla locales en `FGE_BENCH_EMAIL` y `FGE_BENCH_PASSWORD`, Supabase y `auth-login` operativos:

```powershell
node scripts/servidor-pdf-benchmark.mjs 4330
# En otra terminal:
node scripts/medir-pdf.mjs --mode real --adapter scripts/adaptador-pdf-real.mjs --iterations 30 --warmup 1 --output test-results/rendimiento/pdf-real.json
```

Como complemento de interfaz, `medir-rendimiento.mjs` admite un endpoint PDF real y un verificador de contenido. Una medición del endpoint no demuestra tiempo de clic a descarga si la interfaz añade pasos: ese recorrido se instrumentará cuando se entregue el flujo final.

## Diagnóstico y cierre local de S4-T01/S4-T02

**Dictamen histórico del 19 de octubre, antes de optimizar:** las mediciones reales y la integración local están preparadas, pero **S4-T01/S4-T02 no cumplen todavía sus criterios de rendimiento**. Organizaciones, Donaciones e Indicadores superan RNF14 en la última corrida. El Dashboard de Chile falló por timeout SQL (57014) después de 27 muestras correctas; se invalida la serie completa. El cambio de país a Argentina completó 30 muestras, con p95 de 14.515,02 ms. El PDF completo queda en 8.420,74 ms tras el mantenimiento. No se contabilizan respuestas de error como cargas/exportaciones correctas.

**Calidad de código y entorno:** `npm run build` correcto; `npm run check`: 0 errores, 0 advertencias y 8 hints existentes; `npm test -- --maxWorkers=2`: **545 pruebas aprobadas en 69 archivos**, sin exclusiones. Los autochequeos de los arneses y el recálculo independiente de p95 son correctos. La huella de Acciones de volumen coincide antes y después de ANALYZE. Los diez contenedores de este proyecto quedaron en ejecución; todas sus comprobaciones de salud disponibles son correctas. No se crearon commits ni se ejecutó push. La integración Git sigue preparada localmente sin commit. Evidencia de fuentes y salud: [salud-local-2026-10-19.json](../evidencias/rendimiento/salud-local-2026-10-19.json).

**Mantenimiento aplicado.** Antes de medir, faltaban estadísticas en Organizaciones, Países, Perfiles, Programas y `accion_indicador`: `reltuples=-1` y ninguna columna en `pg_stats`. Acciones y Planes sí tenían estadísticas. Se aplicó [analizar-estadisticas-rendimiento.sql](../../scripts/analizar-estadisticas-rendimiento.sql) a las tablas de `public`. `ANALYZE` actualiza el planificador; no cambia filas, índices, esquema ni RLS. Evidencias: [antes](../evidencias/rendimiento/estadisticas-antes-2026-10-19.json) y [después](../evidencias/rendimiento/estadisticas-despues-2026-10-19.json). Tras cargar volumen en una base nueva, repetir ese mantenimiento antes de medir:

```powershell
Get-Content -Raw -Encoding utf8 scripts/analizar-estadisticas-rendimiento.sql |
  docker exec -i supabase_db_Proyecto_Fundacion_01 psql -U postgres -d postgres -X -v ON_ERROR_STOP=1
```

**SQL y compilación (Alan/P1).** Una traza diagnóstica del recorrido encontró **34 peticiones**: 22 a `accion_indicador`, cuatro a Acciones, cuatro a Compromisos y una a cada uno de Planes, Donaciones, perfil y usuario. Los lotes de IDs evitan truncamientos/URI excesivas, pero los lotes se consultan secuencialmente. La referencia contiene solo tres asociaciones de Indicadores; buena parte de esas 22 consultas devuelve vacío. Revisar una consulta filtrada por relaciones/país o concurrencia limitada de lotes, manteniendo RLS, orden y ausencia de duplicados. El seguimiento consulta todas las Acciones no terminales autorizadas antes de filtrar/paginar su presentación por país: estudiar un filtro territorial explícito en su contrato. La paginación de presentación por sí sola no reduce el coste SQL.

El equivalente relacional de lectura con `SET LOCAL ROLE authenticated` y claims del Coordinador pasó de **979,093 ms a 509,258 ms** en dos ejecuciones auxiliares. Reproduce tablas/filtros, no el SQL literal con joins laterales y JSON de PostgREST. Es evidencia de sensibilidad al plan, no un p95 ni una garantía causal de toda la mejora del recorrido. No se desactivaron políticas, joins ni índices. Ver [plan previo](../evidencias/rendimiento/pdf-plan-rls-antes-analyze-2026-10-19.txt), [plan posterior](../evidencias/rendimiento/pdf-plan-rls-despues-analyze-2026-10-19.txt), [traza previa](../evidencias/rendimiento/pdf-consultas-antes-analyze-2026-10-19.json) y [traza posterior](../evidencias/rendimiento/pdf-consultas-despues-analyze-2026-10-19.json). Las trazas duplican la lectura de los cuerpos para contar bytes; son diagnóstico de una ejecución instrumentada, no muestras de aceptación.

**Generación (Pablo/P1).** Las 104 páginas requieren trabajo real de maquetación y escritura en `pdf-lib`; la generación se mide separada de SQL. Después de ANALYZE, su p95 es 2.093,11 ms frente a 5.870,05 ms de compilación: la prioridad actual es el compilador, manteniendo presupuesto para el recorrido completo. Si hace falta reducir generación, revisar perfiles de CPU y caché de medidas de texto por documento y cálculos de filas. No reutilizar objetos de fuente de un PDF en otro documento. No hay evidencia que justifique añadir un índice como solución al coste del generador. La variabilidad del equipo y la memoria disponible deben controlarse en la repetición Cloud.

**Presentación e integración.** Se ejecutan métricas/seguimiento en paralelo, se usa la consulta combinada para evitar repetir Próximas/Vencidas y se limita cada página a 500 filas conservando el total. Si el tiempo de presentación continúa alto, P2 debe perfilar DOM/hidratación y paginación; el TTFB ayuda a separar el coste previo de servidor. No se deduce el tiempo de React restando p95 independientes.

**Pendientes de aceptación.** Aplicar las correcciones de los dueños de consultas/generador/componentes donde la tabla final no cumpla y repetir los mismos escenarios, conservando antes/después y huella. Validar después Vercel + Supabase Cloud con red estable acreditada ≥5 Mbps, recursos identificados y arranque frío por separado. Un resultado local dentro del límite no cierra automáticamente Gate 4; un resultado fuera del límite permanece pendiente de optimización. El cierre funcional de Reportes y la nueva medición del flujo final corresponden a Sprint 5.

Fuentes: [Jira](https://proyecto-fge.atlassian.net), S4-T01/S4-T02; [fases.md](fases.md), Gate 4; [REQUERIMIENTOS FINAL.md](<../requerimientos/REQUERIMIENTOS FINAL.md>), RNF14–RNF17.

## Optimización local de Fase 4 — 19 de octubre de 2026

Esta sección sustituye el dictamen de rendimiento anterior para el código optimizado; conserva las corridas previas como historia. Las muestras se ejecutan sin pruebas unitarias, builds ni diagnósticos SQL concurrentes. Producción Vercel compilada servida en loopback; Edge, Coordinador Chile, 30 muestras válidas por escenario y un calentamiento excluido, p95 nearest-rank (muestra 29 ordenada). La huella del volumen debe coincidir con la línea base: 3 países, 50 Organizaciones, 300 Planes y 2.100 Acciones de volumen, además de los datos demo existentes. No se redujo el contenido del PDF ni se cambiaron los límites RNF.

<!-- OPTIMIZACION-FASE4 -->
| Escenario | RNF | Baseline p95 (ms) | Optimizado p95 (ms) | Límite (ms) | Estado local |
|---|---|---:|---:|---:|---|
| dashboard-chile | RNF16 | Sin p95 válido | 4011.02 | <3.000 | Pendiente |
| organizaciones | RNF14 | 2303.76 | 722.18 | ≤1.500 | Cumple |
| donaciones | RNF14 | 1753.88 | 830.80 | ≤1.500 | Cumple |
| indicadores | RNF14 | 2020.45 | 786.99 | ≤1.500 | Cumple |
| dashboard-cambio-argentina | RNF16 | 14515.02 | 5583.54 | <3.000 | Pendiente |
| PDF completo (104 páginas) | RNF17 | 8420.74 | 3513.90 | <3.000 | Pendiente |
<!-- /OPTIMIZACION-FASE4 -->

### Cambios técnicos

- `0045_indices_rendimiento_fase4.sql`: índices parciales de seguimiento por país/fecha/orden estable, acciones vigentes por Plan y Planes vigentes por país. La lectura RF05c de Organizaciones/Planes/Acciones comprueba el perfil activo con un SELECT sin correlación (InitPlan por sentencia). La función existente `puede_leer_pais` ignora expresamente su parámetro territorial desde 0011: se conserva esa lectura multipaís. No cambian políticas de escritura, cobertura temporal, auditoría ni roles. Si RF05c pasa a restringir países, habrá que adaptar estas tres políticas; no extrapolar el patrón a funciones que sí dependen de la fila.
- `reportes/queries.ts` y `reportes/lotes.ts`: los 22 lotes de Indicadores se ejecutan en hasta cuatro consultas concurrentes. Acciones y Compromisos usan el mismo límite por colección (hasta ocho peticiones sumadas en esa fase). Se conservan los lotes cortos, todas las páginas de PostgREST, el orden determinista, la deduplicación y el rechazo del reporte completo ante un error.
- `seguimiento/queries.ts` y `/app`: filtro del país seleccionado en SQL antes de paginar. Las funciones anteriores sin filtro conservan la consulta multipaís. El Dashboard sigue calculando totales y urgencia con todas las acciones del país y mostrando hasta 500 por página, con enlaces a las demás.
- `fechas.ts`: reutiliza formateadores por zona IANA con un máximo de 32 entradas; cada fecha se calcula para el instante recibido. No conserva el día de hoy ni permisos. Las pruebas cubren medianoche y zonas inválidas.
- `pdf.ts`: reutiliza formateadores puros de número, monto y fecha-hora. Helvetica y HelveticaBold se incrustan una vez por documento. El perfil de CPU encontró miles de alias redundantes creados al pasar font en cada drawText: ahora se mantiene la fuente activa por página y se cambia solo cuando corresponde, mediante setFont/drawText públicos. Se prueban los recursos de todas las páginas; no se comparten objetos PDFFont entre documentos. La corrida intermedia PDF (7.027,76 ms p95 total; compilación 1.079,37 ms) se conserva en pdf-optimizado-intermedio-2026-10-19.json.
- `middleware.ts` y `auth/contexto-peticion.ts`: getUser, perfil_actual y contexto territorial se consultan en paralelo usando el cliente de esa petición. getSession solo decide si iniciar las consultas: no autoriza ni aporta el rol. Solo se exponen rol y países tras validar identidad y perfil activo; sin fallback a app_metadata y sin caché de autorización entre peticiones. Donaciones reutiliza la capacidad de escritura ya calculada por paises_operables en esa misma petición.

### Evidencia y repetición

- Muestras base conservadas: `integracion-2026-10-19.json` y `pdf-real-2026-10-19.json`.
- Muestras optimizadas: `navegacion-optimizada-2026-10-19.json` y `pdf-optimizado-2026-10-19.json`, dentro de `docs/evidencias/rendimiento/`.
- `node scripts/consolidar-optimizacion.mjs` recalcula p95 desde las muestras, valida 30 resultados sin errores y comprueba la huella del volumen antes de actualizar esta tabla. No sumar p95 de fases para inferir el p95 total.
- Una iteración intermedia se interrumpió para corregir la llamada que aún no pasaba el país al seguimiento y aplicar la reutilización de formatos. Su salida diagnóstica parcial se conserva en `iteracion-intermedia-incompleta-2026-10-19.txt`; no constituye una corrida final ni acredita cumplimiento.
- `scripts/diagnosticar-seguimiento.sql` compara un SQL relacional autenticado con autorización por fila y por sentencia dentro de una transacción revertida. No reproduce literalmente el SQL lateral/JSON de PostgREST ni aporta percentiles de aceptación. Ejecutar separado del benchmark.

### Calidad y límites de aceptación

La suite pgTAP completa se ejecutó sobre una copia temporal de la base, con las dos filas de Plan demo marcadas eliminadas únicamente en esa copia para respetar las precondiciones del test 13 del seed: **409 comprobaciones aprobadas en 35 archivos**. En la base de volumen original ese test falla porque espera cero Planes/Acciones del seed y existen los 2 Planes y 6 Acciones demo; no es un fallo de RLS. La regresión nueva 34 pasó también en la base original: 18 comprobaciones sobre lectura real de las tres tablas, perfil desactivado con el mismo JWT, falta de identidad/perfil y reactivación. El resto de políticas y escrituras territoriales están cubiertos por la suite consolidada. La base original conserva sus datos demo y de volumen.

Los resultados son locales; no acreditan red real, recursos ni arranque frío de Vercel/Supabase Cloud. La aceptación del despliegue requiere repetir allí con condiciones de red documentadas. No se crearon commits ni se hizo push; la integración previa continúa sin commit en local.

**Cierre de la sesión:** por indicación de Diego se prioriza el funcionamiento correcto, la integridad y la seguridad; no se continúan rondas de ajuste para forzar los límites. Los umbrales RNF permanecen como referencia y cualquier exceso se registra como pendiente, sin presentarlo como cumplimiento.

**Verificación final del código:** `npm run check`: 0 errores, 0 advertencias y 8 hints existentes; `npm test -- --maxWorkers=2`: 558 pruebas aprobadas en 72 archivos (las 545 previas y 13 regresiones nuevas); `npm run build`: correcto. La prueba de volumen PDF además comprueba que solo haya dos objetos de fuente y una cantidad acotada de alias por página.

**PDF completo de la última corrida:** 30 muestras, un calentamiento excluido, mínimo 1.535,62 ms, promedio 2.411,44 ms y p95 **3.513,90 ms**. Sigue por encima de RNF17; no se considera aprobado ese umbral. Contenido verificado: 52 Organizaciones con Planes, 302 Planes, 2.106 Acciones y 104 páginas; aproximadamente 203 KB frente a 498 KB de la línea base. Se verifica el documento completo, sin recortar filas para reducir tiempos. La corrida previa sin alias dio 3.168,55 ms y queda preservada en `pdf-sin-alias-2026-10-19.json`; se informa la última corrida, no se elige el mejor resultado.

| Fase PDF | p95 baseline (ms) | p95 final (ms) |
|---|---:|---:|
| Compilación | 5.870,05 | 1.151,65 |
| Generación | 2.093,11 | 2.631,29 |
| Residual: autenticación, transporte e instrumentación | 498,00 | 565,03 |

Los percentiles de fases no se suman. El generador mantiene variabilidad en este equipo con memoria limitada; el aumento de su p95 frente a la base se conserva explícitamente, aunque el recorrido total y el tamaño del documento mejoran.

La caché de medidas de texto está acotada a 8.192 entradas por fuente y documento; no reutiliza fuentes entre PDFs. En navegación se retiraron las declaraciones de fuentes `/fonts/*.woff2` ausentes: Lato 400/700 ya se sirve desde `@fontsource` en `Layout.astro`. Se mantiene la familia de respaldo de Envolventa hasta disponer de su archivo autorizado, evitando solicitudes 404 redundantes.

**Navegación y Dashboard finales:** 30 muestras válidas por cada uno de los cinco escenarios y cero errores. RNF14 cumple en los tres listados medidos. Dashboard Chile: mínimo 1.214,20 ms, promedio 2.100,27 ms, p95 4.011,02 ms; cambio a Argentina: mínimo 1.250,75 ms, promedio 2.394,08 ms, p95 5.583,54 ms. Ya no hubo timeout SQL. Se contrastaron métricas y acciones completas contra SQL independiente: Chile, 24 Organizaciones activas, 121 Planes activos, 14% y 489 acciones de seguimiento; Argentina, 31 Organizaciones activas, 91 Planes activos, 14% y 364 acciones. Sin duplicados ni IDs de otro país. RNF16 sigue pendiente de cumplimiento formal.

**Dictamen:** cambios funcionales y verificados, preparados para revisión técnica local. RNF14 cumple en el entorno declarado; S4-T01 conserva pendiente RNF16 y S4-T02 conserva pendiente RNF17 si se exige aprobar sus umbrales estrictos. Por la prioridad funcional acordada no se realizan más optimizaciones en esta sesión. La copia temporal de validación se eliminó después de las pruebas y los cinco servicios auxiliares de Supabase se restauraron. El preview del sistema permanece disponible en http://127.0.0.1:4326/app. Sin commits ni push.

### Publicación e integración de la rama — 19 de octubre de 2026

El commit `905f64b` conserva las optimizaciones y las evidencias anteriores. Antes de publicar se incorporó el avance remoto `cb84c0a` de S4-T04: se mantienen sus pruebas E2E, tarjetas de Dashboard y consultas de responsables. El conflicto de la página principal se combinó manualmente conservando la interfaz de S4-T04 y las consultas concurrentes, filtro territorial y paginación de rendimiento. Las tablas de tiempos y huellas anteriores corresponden a la corrida registrada, previa a esta integración; no se presenta una nueva medición de rendimiento ni se reemplazan las muestras por estimaciones.

La integración pasó `npm run check` (0 errores, 0 advertencias, 9 hints) y `npm run build`. Una primera ejecución de Vitest en paralelo con esas verificaciones agotó el límite de 5 s de la prueba de respaldo de Donaciones; se repite la suite sin compilación concurrente y sin ampliar ese límite.

### Cierre Gate 4 — verificación del Product Owner, 19 de octubre de 2026

La integración de los PR 16, 17 y 18 se verificó desde la base limpia. Se
completó la paginación habitual de 50 Acciones, con opción de 500 para la carga
máxima, y se retiró la hidratación de tarjetas/listado sin controles de estado
en la página SSR. No se altera la regla de urgencia, RLS ni el conjunto de
datos del compilador PDF. Los cambios en archivos de otras parejas se detallan
en [gate-4.md](../evidencias/gate-4.md).

**Este es otro entorno de medición:** i7-12650H, 16 GB de RAM, Node 24.11.1,
Windows 10.0.26200 y PostgreSQL 17.11. Las corridas previas en el i5-1235U con
aproximadamente 8 GB se conservan con sus excesos; estos resultados no prueban
su corrección en aquel equipo ni certifican Cloud. La validación del despliegue
se repite en S5-T01.

| Recorrido | Muestras | p95 de cierre | Resultado local |
|---|---:|---:|---|
| Organizaciones (RNF14) | 30 | 346,64 ms | Cumple |
| Donaciones (RNF14) | 30 | 138,04 ms | Cumple |
| Indicadores (RNF14) | 30 | 138,76 ms | Cumple |
| Login backend (RNF15) | 100 | 24,2 ms | Cumple |
| Permisos RPC / UPDATE denegado / lectura con RLS (RNF15) | 200 cada uno | 3,3 / 3,5 / 3,3 ms | Cumple |
| Dashboard Chile, 50 filas (RNF16) | 30 | 502,10 ms | Cumple |
| Cambio a Argentina (RNF16) | 30 | 556,89 ms | Cumple |
| Cambio a Chile, 500 filas realmente visibles (RNF16) | 30 | 2.341,47 ms | Cumple |
| PDF completo, compilación + generación + recepción (RNF17) | 30 | 728,74 ms | Cumple |

La navegación usa CDP a 5 Mbps; el transporte PDF se limita también a 5 Mbps
en el arnés HTTP y su configuración se contrasta con una cabecera del servidor.
Se aplica nearest-rank y un calentamiento excluido en navegación/PDF. RNF15
usa el recorrido backend real en loopback. No se suman percentiles de fases.

La primera corrida con tamaño solicitado 500 encontró solo 306 filas de
Argentina y **no** acredita el máximo. La prueba posterior agrega 100 Acciones
«Zz E2E RNF16», verifica 555 disponibles en Chile y 500 visibles sin duplicados,
y archiva esa fixture al finalizar. El volumen original permanece en 50
Organizaciones, 300 Planes y 2.100 Acciones. El PDF incluye además la demo:
52 Organizaciones, 302 Planes, 2.106 Acciones y 103 páginas. Se verifican los
IDs del contrato y los nombres/multiplicidad de las filas del PDF.

Muestras: [navegación](../evidencias/cierre-fase-4/navegacion.json),
[500 visibles](../evidencias/cierre-fase-4/dashboard-500.json),
[PDF](../evidencias/cierre-fase-4/pdf.json),
[contenido PDF](../evidencias/cierre-fase-4/pdf-contenido.json) y
[RNF15](../evidencias/cierre-fase-4/rnf15.json).

**Dictamen de cierre:** GO técnico local de Gate 4. Batería final: 409
comprobaciones pgTAP, 559 unitarias y 99 E2E aprobadas (cinco omisiones por
ámbito de viewport), check sin errores ni advertencias y build Vercel completo.
La renumeración de la prueba de no persistencia a 35 elimina la colisión de
numeración; la última migración sigue siendo 0045.


---

## 3. Validación y Certificación Final de Rendimiento — Sprint 6 (Fase 6)

**Responsable:** Alan (Pareja 1) — Tarea S6-T05 / SCRUM (Fase 6).  
**Pareja revisora asignada:** Pareja 2 (Bastián Salas o José).  
**Fecha de ejecución:** 30 de octubre de 2026.  
**Versión y rama:** Rama `feat/fase-6-pareja-1`, commit de evaluación `d3106b6` (con filtros y reportes de S6-T06 aplicados sobre la base `f0e5a6b`).

### Alcance y conjunto de datos de prueba

Conforme a las exigencias de S6-T05 y [fases.md](fases.md), las mediciones se realizaron en un entorno de pruebas aislado (Supabase PostgreSQL 17.11 local, sin tocar el entorno Supabase Cloud ni bases demo operativas):

1. **Datos base:** `supabase/seed.sql` (22 Organizaciones, roles, países y catálogos).
2. **Datos demo:** `scripts/seed-demo.sql` (2 Planes, 6 Acciones, 3 metas/resultados, 2 Donaciones, 1 Acta, 2 Compromisos).
3. **Volumen de rendimiento de referencia:** `scripts/seed-volumen.sql` incorporando exactamente:
   - 50 Organizaciones con prefijo `Volumen %`.
   - 300 Planes de intervención.
   - 2.100 Acciones de seguimiento.
   - **Distribución territorial verificada:**
     - Chile (`CL`): 20 Organizaciones / 120 Planes / 840 Acciones.
     - Argentina (`AR`): 15 Organizaciones / 90 Planes / 630 Acciones.
     - Uruguay (`UY`): 15 Organizaciones / 90 Planes / 630 Acciones.
4. **Totales en base antes de medir:** 72 Organizaciones (50 volumen + 22 base), 302 Planes (300 volumen + 2 demo) y 2.106 Acciones (2.100 volumen + 6 demo). Las fechas aleatorias se mantuvieron idénticas entre corridas para no falsear comparativas.

### Entorno y condiciones de medición

- **Hardware:** AMD Ryzen 7 4800H (16 CPUs lógicos), 16 GB RAM física.
- **Sistema operativo:** Windows 11 Home Single Language (10.0.26200).
- **Runtime:** Node.js v24.16.0, Supabase CLI 2.122.0, PostgreSQL 17.11 local (migraciones 0001 a 0058 aplicadas).
- **Servidores de prueba:**
  - Runtime SSR Vercel optimizado local (`scripts/preview-produccion.mjs` en puerto 4326).
  - Runtime SSR PDF local (`scripts/servidor-pdf-benchmark.mjs` en puerto 4330).
  - Edge Runtime Supabase local (`auth-login` en puerto 55321).
- **Navegador:** Microsoft Edge headless (Playwright) a 1440 × 900 px, locale `es-CL`, zona horaria `America/Santiago`.
- **RNF14, RNF16 y RNF17:** Medidos sobre `d3106b6`, con árbol limpio y una muestra de calentamiento excluida por escenario. El p95 usa nearest-rank (`ceil(0,95 × N)`).
- **RNF15:** Evidencia local reutilizada de `f0e5a6b`, con cinco muestras de calentamiento descartadas. La tabla recalcula mínimo, promedio y p95 desde las muestras archivadas en milisegundos enteros. El resumen original conserva decimales que no se pueden reconstruir desde esas muestras.

---

### Resultados de la batería de pruebas oficial (Sprint 6)

| Requisito | Escenario / Ruta | N.º muestras | Mínimo (ms) | Promedio (ms) | p95 (ms) | Umbral exigido | Resultado |
|---|---|---:|---:|---:|---:|---|:---:|
| **RNF14** | `/app/organizaciones` | 30 | 94,3 | 110,9 | **131,7** | $\le 1.500$ ms | **Cumple** |
| **RNF14** | `/app/donaciones` | 30 | 97,2 | 104,5 | **130,5** | $\le 1.500$ ms | **Cumple** |
| **RNF14** | `/app/indicadores` | 30 | 97,2 | 102,3 | **116,1** | $\le 1.500$ ms | **Cumple** |
| **RNF15** | Login backend real (`POST /functions/v1/auth-login`) | 100 | 31 | 35,23 | **42** | $\le 500$ ms | **Cumple en local** |
| **RNF15** | Permisos: RPC `puede_escribir_pais` (RLS) | 200 | 4 | 5,20 | **7** | $\le 500$ ms p95 | **Cumple en local** |
| **RNF15** | Permisos: UPDATE denegado por RLS (otro país) | 200 | 4 | 5,30 | **7** | Aislamiento RLS | **Verificado** |
| **RNF15** | Permisos: Lectura de 50 Acciones territoriales (RLS) | 200 | 4 | 5,19 | **7** | Lectura RLS | **Verificada** |
| **RNF16** | Dashboard Chile habitual (50 filas, filtros de ejercicio 2026) | 30 | 149,1 | 173,7 | **237,7** | $< 3.000$ ms | **Cumple** |
| **RNF16** | Dashboard cambio de país (Argentina) | 30 | 178,5 | 199,5 | **237,1** | $< 3.000$ ms | **Cumple** |
| **RNF16** | Dashboard carga máxima (500 filas simultáneas visibles) | 30 | 259,3 | 325,7 | **401,2** | $< 3.000$ ms | **Cumple** |
| **RNF17** | Reporte PDF institucional completo (103 págs, 2.106 acciones) | 30 | 1.298,5 | 1.410,7 | **1.630,2** | $< 3.000$ ms | **Cumple** |
| **RNF18** | Carga móvil multimedia (hasta 10 MB sobre 4G / $\ge 5$ Mbps) | — | — | — | — | $\le 30$ s | **Pendiente (S6-T07)** |

#### Notas técnicas por requisito:
1. **RNF15:** El login local registró **42 ms p95**. En Cloud, la medición histórica hacia `gru1` registró **990,7 ms p95**, por encima del límite de 500 ms. La medición no separó el tiempo de red del procesamiento del servidor. Queda pendiente repetirla sobre la candidata desplegada. Las dos filas de aislamiento y lectura registran comprobaciones funcionales.
2. **RNF16 (Dashboard y 500 filas):** El renderizado del dashboard completo bajo volumen con 500 acciones desplegadas en DOM simultáneamente alcanzó **401,2 ms p95**, muy por debajo del límite estricto de 3.000 ms. Se re-midió con el volumen exacto de 302 planes y 2.106 acciones tras la incorporación de las correcciones de filtros y borrado lógico de S6-T06.
3. **RNF17 (Reporte PDF real):** El documento consolidado generó 103 páginas con 52 Organizaciones, 302 Planes y 2.106 Acciones reales (sin filas truncadas ni datos estáticos), medido sobre el código final con filtros de borrado lógico y multimoneda (S6-T06, commit `d3106b6`):
   - Compilación de datos: **150,2 ms p95**.
   - Generación binaria `pdf-lib` con fuentes Lato incrustadas y logo: **1.501,0 ms p95**.
   - Emisión / exportación HTTP: **31,1 ms p95**.
   - Total recorrido: **1.630,2 ms p95** ($< 3.000$ ms).
4. **RNF18 (Carga multimedia en dispositivo móvil real):** Asignado a Pablo (S6-T07) según el reparto formal del Sprint 6 (ver `fases.md`). Requiere prueba en teléfono real conectado a red móvil o emulada a 5 Mbps de subida midiendo la transferencia de hasta 10 MB. La infraestructura base y compresión cliente (`src/lib/compresion.ts`) están operativas, pero la acreditación empírica en hardware y red real se entrega y certifica en S6-T07.

### Evidencias archivadas

- [rnf15-fase6.json](../evidencias/rendimiento/rnf15-fase6.json): 100 muestras de login y 600 comprobaciones RLS.
- [pdf-real-fase6.json](../evidencias/rendimiento/pdf-real-fase6.json): 30 iteraciones completas de compilación y renderizado de PDF de 103 páginas (commit `d3106b6`).
- [navegacion-fase6.json](../evidencias/rendimiento/navegacion-fase6.json): 30 muestras por vista habitual y cambio territorial (commit `d3106b6`).
- [dashboard-500-fase6.json](../evidencias/rendimiento/dashboard-500-fase6.json): 30 muestras de carga masiva con 500 filas en pantalla (commit `d3106b6`).

**Resultado S6-T05 actualizado el 3 de noviembre:** RNF14, RNF16 y RNF17 quedaron dentro de sus umbrales en local sobre `d3106b6`. RNF15 local cumple el límite de Jira de 500 ms p95; la referencia anterior de 5 ms promedio del RPC no era ese criterio y se corrigió sin alterar las muestras. La repetición final de login Cloud sobre 0490a86 completó 100 accesos válidos y 100 sesiones cerradas: **909,02 ms p95**, superior a 500 ms. El usuario aceptó expresamente documentar esa desviación para el cierre; no se declara cumplido el límite. [Procedimiento, muestras y aceptación](../evidencias/rnf15-cloud-fase6-final.md).

**RNF18, ensayo real posterior:** Bastián reportó Samsung S24, Android 16, Chrome 156, red 4G y 33,8 Mbps de subida: foto JPG de 132 KB confirmada en 2,94 s, abierta completa y sin duplicados tras recargar. Cumple para esa muestra de hasta 10 MB; no se afirma haber probado un archivo cercano al máximo. Véase [ensayo Android y 4G](../evidencias/android-fase-6-2026-11-03.md). Este resultado sustituye el pendiente del punto 4 anterior y conserva el alcance de las mediciones locales.
