# Accesibilidad y compatibilidad — cierre F6, 3 noviembre 2026

Base publicada y ensayada: 0490a869fa145f007fa2d2080d7dc97c0a025747. Correcciones locales posteriores en feat/fase-6-pareja-2; no publicadas ni aprobadas por otra pareja todavía. Los timestamps UTC del final de este ensayo corresponden al 4 de noviembre; en America/Santiago siguen siendo el 3 de noviembre.

## Defectos y correcciones

El ensayo autenticado con axe-core 4.14.0 detectó blanco de 14 px sobre #199d6b: contraste 3,45:1, inferior al mínimo 4,5:1. Se reprodujo en Organizaciones y Planes, tanto móvil como escritorio en Chrome/Edge. El mismo par se usaba en otros controles y textos. Se agregaron derivados verde-accesible (#13794f) y verde-accesible-hover (#0f6240) y se aplicaron a usos de texto/controles equivalentes. El token institucional #199d6b se conserva para decoración. Cuatro pares nuevos en contraste.test.ts verifican normal, hover y texto sobre superficies; las 31 pruebas de contraste aprobaron.

La revisión manual de resultados incompletos encontró aria-label sobre el div de gráficos sin rol semántico. Se agregó role=group a GraficosDashboard.astro; la repetición focal ya no informa ese resultado incompleto. El glifo decorativo de Menú no es texto ordinario: tiene aria-hidden y el summary conserva nombre accesible «Menú». Ese resultado incompleto no se presenta como fallo automático ni como una certificación general de WCAG.

## Cobertura ejecutada

Nueve rutas: portada, login, recuperación, Inicio autenticado, Organizaciones, Planes, detalle de Plan, Reportes y Privacidad. Se probaron anchos 390 y 1365 px, sin instalar service worker ni usar datos Cloud directamente. Se utilizó la copia local recuperada, con cuenta normal; su contraseña temporal se restituyó al terminar. Ninguna credencial se incorpora a este documento.

| Navegador/motor | Versión ejecutada | Vistas |
| --- | --- | --- |
| Chrome instalado | 156.0.8078.80 | 18 |
| Edge instalado | 156.0.4314.58 | 18 |
| Firefox de Playwright | 153.0 | 18 |

Las 54 vistas, con rutas HTTP 200 y destino esperado, terminaron sin violaciones automáticas WCAG A/AA detectadas en el conjunto configurado, sin desbordamiento horizontal y sin inputs/botones/selects/textareas/summary visibles por debajo de 48 × 48 px. Se recorrieron seis pasos de Tab por vista, conservando señal de foco; esto no prueba todos los controles posibles de cada formulario. No se ensayaron todos los estados de datos ni el detalle de cada módulo.

Dos mediciones iniciales del menú no esperaban estabilización entre clics; el arnés focal las aisló sin la secuencia previa de foco, con estado inicial definido y pausas de interacción. Chrome y Edge pasaron apertura/cierre en Inicio y Planes (cuatro recorridos). No se cambió el código del menú. La repetición focal de esas cuatro vistas también confirmó cero violaciones automáticas y el rol nuevo del grupo de gráficos. No se suman las repeticiones como vistas distintas del muestreo principal.

Un servidor de desarrollo conservó módulos anteriores pese a copiar los archivos; se reinició con caché separada y se agregó comprobación explícita de bg-verde-accesible en las rutas del defecto. Se preservan los reportes anteriores y no se atribuye su resultado al código nuevo.

## Límites y entrega

Firefox de Playwright es el motor empaquetado para automatización; no acredita dos versiones comerciales estables ni Safari. **Omisión autorizada por Bastián el 3 de noviembre:** se omiten las versiones exigidas/Safari porque nadie del equipo dispone de Mac o iPhone. Se conserva como alcance no ensayado, sin contabilizarlo como éxito. La decisión del usuario actualiza el alcance de esta consolidación; no se inventan resultados de Safari ni versiones anteriores.

La instalación y privacidad Android real y la carga 4G están en [android-fase-6-2026-11-03.md](android-fase-6-2026-11-03.md). El ensayo automatizado no sustituye instalación real ni una revisión manual completa de lectores de pantalla. Los reportes JSON y herramientas están ignorados en test-results/cierre-fase-6-2026-11-03 y test-results/gate6-a11y-tools; no se agregaron dependencias al package.json/lockfile del producto.

## Revisión independiente posterior

El agente revisor separado detectó que las clases nuevas de botón dejaban de coincidir con el estilo específico de la ficha de Organización. Se agregó .bg-verde-accesible a los selectores normal/hover de detalle-organizacion.css para conservar fondo morado y ausencia de sombra en ese contexto. La segunda revisión cerró el hallazgo sin otros defectos bloqueantes confirmados. Contraste y secciones de Organización: 37 pruebas focales aprobadas. Véase [revisión independiente](revision-independiente-cierre-gate-6.md).
