# Revisión del último commit de José

Fecha: 27 de octubre de 2026. Commit remoto revisado:
`1ab60201da40816cf81cbc29cd3edc987a773349`, rama `feat/fase-5-pareja-2`, PR #23.
No apareció otro commit posterior al actualizar las referencias.

La simplificación del menú y la organización de formularios coinciden con las
observaciones docentes. No se incorpora el commit entero sobre el candidato,
porque sobrescribiría correcciones ya comprobadas de PR #25.

## Hallazgos del commit original

| Prioridad | Ubicación en `1ab6020` | Fallo y efecto | Situación del candidato |
|---|---|---|---|
| P1 | `src/pages/app/index.astro:85` y `:106` | `className` en HTML Astro provoca los dos errores de tipos observados en CI. Debe usarse `class`. | Corregido en PR #25. |
| P1 | `src/components/publico/CatalogoProgramas.tsx:24` | Consulta `/api/programas/publicos`, ruta inexistente; el catálogo no carga. | PR #25 usa el endpoint institucional real. |
| P1 | `src/components/publico/CifrasPublicas.tsx:34` | Espera un array cuando el endpoint responde `{ datos: [...] }`; convierte una respuesta válida en lista vacía. También difieren los campos esperados. | PR #25 consume el DTO real con validación. |
| P2 | `src/components/publico/manifest.json` y `src/layouts/Layout.astro:25` | El manifiesto nuevo está en componentes, pero se sirve `/manifest.json` desde `public/`, con `icons: []`. Los nombres nuevos tampoco constituyen iconos publicados de esa rama. | PR #25 entrega manifiesto/iconos reales; Diego movió el registro al layout común en `36b69b4`. |
| P2 | `src/modules/reportes/ReporteInstitucionalView.tsx:42` | Muestra «Fundación Gestión y Estrategia», nombre ajeno. El componente no se importa desde páginas ni generador; no acredita integración PDF. | PR #25 usa nombre correcto y contrato compartido con PDF. |

## Regresiones corregidas durante el cierre

### Donaciones sin recorrido de acceso completo

`navegacion.ts` elimina la entrada de Donaciones, afirmando que sus reemplazos
están en Planes/Dashboard. No existe allí un atajo equivalente. La ficha de
Organización tampoco lo resuelve: `secciones-organizacion.ts` mantiene
`FASE_ACTUAL = 2` y asigna Donaciones a fase 3 sin `disponible: true`, por lo
que presenta esa pestaña deshabilitada. La página contextual solo muestra un
listado; «Nueva Donación» está en `/app/donaciones`. Sin conocer la URL, el
personal no tenía un recorrido completo para registrar aportes en `36b69b4`.
Se habilitó la pestaña implementada y se añadieron desde ella el listado con
filtros y el alta, mostrando esta última solo con permiso de escritura.
El recorrido completo hasta el formulario aprobó en escritorio y móvil.

La corrección debe conservar la simplificación acordada: habilitar el acceso
contextual implementado y ofrecer desde él la gestión/alta, o acordar una
entrada visible alternativa. Debe mantener la matriz de roles y el permiso
territorial; no basta con dibujar un botón.

### Control de Compromiso recortado en ancho intermedio

En `src/pages/app/compromisos/[id].astro:255`, el contenedor nuevo añade
`overflow-hidden`. `CompromisoLista.tsx` conserva una columna `flex-1` sin
`min-w-0`, con contactos que pueden formar cadenas largas, y una columna de
controles `shrink-0`. La revisión visual aislada reprodujo a 768 px el recorte
de «Marcar cumplido» con un correo ficticio largo.

Límite de esa reproducción: se renderizó el componente en memoria simulando
el estado posterior a hidratar y las envolventes relevantes, con fuente de
respaldo. La sección medía 454 px y el checkbox comenzaba 14,33 px fuera de
ella. No fue un E2E de la página completa ni utilizó la fuente institucional;
el riesgo debe confirmarse en esa página antes de cerrar su diagnóstico.

La corrección debe permitir que el contenido reduzca su ancho y quiebre
palabras, y evitar ocultar el control. Debe probarse el checkbox completo y
utilizable en 768 px, móvil y escritorio, incluyendo texto largo y objetivos
de 48 px. No se modificó este problema dentro del arreglo de contraseña.

## Corrección y comprobación del control

Se retiró el recorte del contenedor, se permitió reducir el ancho de la columna
de texto y partir contactos extensos. El render aislado con Lato aprobó 28
combinaciones entre 320 y 1280 px. La prueba posterior de la página Astro real
aprobó a 390, 768 y 1280 px, comprobando controles de 48 px, ausencia de
desbordamiento, clic alcanzable y persistencia de «Cumplido» en la base.
Las cuentas y registros del ensayo fueron ficticios y locales.

## Feedback propuesto

El cambio visual necesita comprobarse contra endpoints y recorridos reales:
respuesta válida, error y vacío; navegación hasta guardar; manifiesto servido
e instalación; PDF realmente generado; teclado y controles visibles con
contenido largo. Antes de fusionar #23 se debe comparar con #25 para conservar
las correcciones del candidato y los arreglos de las dos regresiones anteriores.
La aprobación formal de P2 corresponde a P3.

Este informe no envía mensajes ni publica comentarios o aprobaciones en GitHub.
