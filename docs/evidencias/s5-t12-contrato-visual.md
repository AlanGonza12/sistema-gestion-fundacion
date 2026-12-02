# S5-T12: contrato visual e integración PDF

Fecha: 26 de octubre de 2026.

Se comparte una plantilla pura entre los generadores PDF interno/externo y
`PrevisualizacionReporte`. Define los colores institucionales `#4c4688`,
`#251c42` y `#199d6b`, la tipografía Lato y las medidas de página, logo y tablas.

El PNG original `public/brand/logo-fge.png` se mantiene intacto. Se encuadra su
marca mediante clipping vectorial en PDF y un viewBox en la previsualización.
El fondo oscuro permite leer sus letras blancas. Los bytes del PNG y de Lato
400/700 WOFF locales están empaquetados en un módulo estático regenerable con
`node src/components/reportes/generar-activos-pdf.mjs`. La generación productiva
funciona en memoria, sin filesystem ni solicitudes de red.

Las cabeceras de tabla tienen separación respecto de la primera fila, se
mantienen junto a ella cuando cabe en una hoja y se repiten al continuar.
Una fila de texto más alta que una página se divide por líneas. Los indicadores
externos se muestran exclusivamente por unidad; cero y resultado pendiente
mantienen significados distintos y no se suman magnitudes heterogéneas.

## Tipografía acordada y límite de la evidencia

Envolventa no está disponible en el repositorio. El 27 de octubre se comunicó
la decisión del equipo de mantener Lato. La integración conserva esa decisión
y no exige incorporar Envolventa como condición nueva. El uso/incrustación de
Lato está comprobado; esto no acredita por sí solo recepción o aprobación
formal de documentos por la Fundación.

## Comprobaciones

Se ejecutaron las tres suites focales de PDF, contrato visual y previsualización
con Node 24.22.1: 35 pruebas aprobadas. Inspeccionan documentos reales, XObjects
de imagen, fuentes incrustadas, mapas Unicode, operadores de color, privacidad
externa, agrupación por unidad y límites de página con nombres extensos.

Se renderizaron fixtures sintéticas con Poppler y se revisaron las páginas del
reporte interno/externo y continuaciones de tablas y unidades. Los PDF y PNG
de inspección se conservan en `test-results/pdf-s5-t12/`, directorio ignorado.

La página `src/pages/app/reportes/index.astro` conecta la previsualización por SSR.
El componente acepta `{ tipo: 'interno', reporte: ReporteCompilado }` o
`{ tipo: 'externo', reporte: ReporteExterno }`; la variante externa únicamente
presenta cifras agregadas. Es una previsualización resumida de la identidad,
no una reproducción exacta de las páginas y tablas del PDF.

La valorización se presenta por moneda, sin sumar CLP, ARS, UYU u otras denominaciones ni aplicar conversiones. Cero y valor pendiente permanecen diferenciados. La licencia de las fuentes incrustadas se conserva en `src/components/reportes/LICENCIA-Lato.txt`.
