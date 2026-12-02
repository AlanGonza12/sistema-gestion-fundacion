---
name: FGE — Interfaz de gestión
description: Estilo aprobado de Inicio y Reportes para continuar la interfaz de Fundación Gestionar Esperanzas.
colors:
  marca-primario: "#4c4688"
  marca-primario-hover: "#383165"
  marca-primario-suave: "#f3f2f8"
  marca-secundario: "#251c42"
  sidebar: "#2f2753"
  accion-principal: "#12734f"
  accion-principal-hover: "#0e6041"
  verde-decorativo: "#199d6b"
  cian-decorativo: "#1baac1"
  cian-texto: "#08758a"
  amarillo-decorativo: "#ffc04c"
  fondo: "#fafafa"
  superficie: "#ffffff"
  borde-suave: "#e9e6f0"
  borde-campo: "#bdc8da"
  texto: "#1a1a1a"
  texto-secundario: "#706e78"
  urgencia-rojo: "#b91c1c"
  urgencia-rojo-fondo: "#fee2e2"
  urgencia-amarillo: "#a16207"
  urgencia-amarillo-fondo: "#fef9c3"
  urgencia-verde: "#15803d"
  urgencia-verde-fondo: "#dcfce7"
typography:
  page-title:
    fontFamily: "Lato"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
  section-title:
    fontFamily: "Lato"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Lato"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: "8px"
  container: "12px"
  inicio-card: "16px"
spacing:
  small: "8px"
  control-gap: "12px"
  group-gap: "16px"
  panel-padding: "20px"
  section-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accion-principal}"
    textColor: "{colors.superficie}"
    rounded: "{rounded.control}"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.accion-principal-hover}"
    textColor: "{colors.superficie}"
  input:
    backgroundColor: "{colors.superficie}"
    textColor: "{colors.marca-secundario}"
    rounded: "{rounded.control}"
    height: "48px"
---

## Overview

Referencia aprobada: **Inicio (`/app`) y Reportes (`/app/reportes`)**. La interfaz debe verse limpia, cálida y operativa: superficies blancas, sombras discretas, color institucional en controles y acentos de color con un propósito. Fecha de referencia: 14 de noviembre de 2026.

La plataforma gestiona organizaciones, programas, planes, acciones y sus antecedentes en distintos países. Conserva las autorizaciones, el territorio, los datos reales y las reglas de cada módulo al modificar su presentación. Las cifras de ejemplo o de una captura no son valores para incorporar al código.

El manual de marca y las maquetas iniciales sirven de inspiración. El diseño implementado y aprobado en las rutas anteriores es la referencia para continuar. El trabajo de estilo conserva la estructura funcional, salvo una petición explícita de cambiarla.

Fuentes para otro chat:

| Fuente | Qué consultar |
| --- | --- |
| `src/styles/globals.css` | Tokens CSS/Tailwind, fuentes y semáforos. Es la fuente ejecutable de los valores globales. |
| `src/pages/app/index.astro` | Paneles, filtros, pestañas y transiciones de Inicio. |
| `src/components/dashboard/ResumenDashboard.astro` | KPI, sombras, acentos e iconos. |
| `src/components/dashboard/SelectorPeriodo.astro` | Selector, fondo superpuesto y animaciones del período. |
| `src/styles/reportes.css` | Aplicación reciente y aprobada del estilo a formularios y vista previa. |
| `src/pages/app/reportes/_FiltrosReporte.tsx` | Plantillas, selección, actualización automática y exportación. |
| `src/components/reportes/PrevisualizacionReporte.tsx` | Tipografía y tablas de la vista previa. |
| `src/components/acciones/presentacion.ts` | Etiquetas de estado y seguimiento. |
| `docs/README.md` | Arquitectura, alcance y documentación funcional vigentes. |

Esta guía describe decisiones visuales; no acredita ejecuciones de pruebas, despliegues ni el estado de una PR. Si aparecen divergencias entre archivos, comprueba el estilo renderizado de Inicio y Reportes y conserva los tokens globales en lugar de añadir valores alternativos.

## Colors

Los valores normativos están en el encabezado YAML y sus equivalentes `--color-*` en `globals.css`. En Tailwind se consumen con clases como `bg-superficie`, `bg-fondo`, `text-marca-primario` o `border-borde-suave`.

- El morado institucional identifica acciones secundarias, foco, selección y enlaces.
- El verde accesible corresponde a crear, guardar o exportar. Conserva el verde de los botones aprobados.
- Los verdes y cian decorativos aportan color en iconos y fondos; para texto utiliza sus variantes accesibles.
- El color de cabeceras de tablas es **el de la sidebar**, token `--color-paleta-morado-300`, con letras blancas. No sustituirlo por una gradación más oscura ni por lavanda.
- Fondo general muy claro y paneles blancos. El morado suave se reserva a selecciones, pestañas y botones secundarios; no convertir toda una zona de trabajo en un gran panel lavanda.
- Los separadores usan `--color-borde-suave`; los campos usan `--color-borde-campo`. El gris global `--color-borde` no es el borde inferior de los inputs de este estilo.

## Typography

**Lato**, cargada localmente, con pesos 400 y 700. La pila display contempla Envolventa, pero utiliza Lato mientras no exista el archivo institucional autorizado. No introducir una fuente adicional para este rework.

| Rol | Medida | Uso |
| --- | --- | --- |
| Título de página | 24px / 700 | Inicio, Reportes y equivalentes. |
| Título de sección | 18px / 700 | Configuración, seguimiento, vista previa. |
| Leyenda de formulario | 15px / 700 | Separar grupos relacionados. |
| Texto y controles | 14–16px / 400 | Reportes utiliza 14px; otros formularios admiten 16px. |
| Etiquetas y títulos de filas | 14px / 700 | Identificar el contenido sin competir con el título de página. |
| Ayuda y metadatos | 12–13px / 400 | Unidades, contadores y contexto secundario. |
| Cifra principal de KPI | 32px / 700 | Métrica real con contexto y enlace útil. |

Mantener interlineado de 1.4–1.5 en textos y controles. Evitar reglas de escritorio que reduzcan la información a 11px, o mezclen tamaños sin jerarquía. Las cifras de tablas y contadores usan `font-variant-numeric: tabular-nums`. Los textos largos pueden envolver; no truncar títulos de acciones arbitrariamente.

## Layout

Ritmo de 8, 12, 16, 20 y 24px. Relleno habitual de panel: 20px. Separación entre paneles: 24px. Agrupar los controles relacionados y dejar una separación clara antes del siguiente grupo.

- Bajo **768px**, el contenido de trabajo y los campos se organizan en una columna. Los atajos compactos pueden seguir en dos columnas si sus textos caben; en Reportes pasan a una bajo 380px.
- En Reportes, configuración y vista previa aparecen lado a lado desde **1280px**: columna izquierda de 420–480px y derecha flexible. Desde **1600px**, izquierda de 480–520px.
- En esa vista de escritorio, los paneles pueden desplazarse internamente hasta `calc(100dvh - 11rem)`. En móvil, dejar el desplazamiento natural de la página y el acceso «Ver vista previa».
- Usar `min-width: 0` en hijos de grid/flex, controles al ancho disponible y comprobar tablas con textos reales. Evitar desbordamiento horizontal de la página.
- Botones y campos interactivos: mínimo 48px de alto; atajos de icono: objetivo de 48 × 48px. Una pill informativa no tiene que medir 48px.

## Elevation & Depth

La profundidad se obtiene con sombra suave y desplazada, con poco contraste:

| Papel | CSS |
| --- | --- |
| Panel o tarjeta | `0 4px 24px rgb(47 39 83 / 5%)` |
| Campo | `var(--shadow-campo)` = `0 6px 18px rgb(15 23 42 / 5%)` |
| Botón verde | `var(--shadow-accion-principal)` = `0 5px 14px rgb(25 157 107 / 18%)` |
| Pestaña activa blanca | `0 2px 8px rgb(47 39 83 / 8%)` |

Los paneles principales no necesitan un contorno gris además de su sombra. Si un panel contiene otro componente, evitar apilar sombras sobre la misma superficie. Los bordes finos se reservan a campos, tablas y divisiones que ayudan a leer.

## Shapes

Contenedores nuevos de 12px y controles de 8px, con los tokens `--radius-lg` y `--radius-md`. Las tarjetas existentes de Inicio conservan su radio de 16px. No homogeneizar todo a forma de pill; esa silueta corresponde a estados breves.

En tablas, las esquinas superiores de la cabecera y las inferiores del conjunto deben quedar redondeadas. Asegurar que la envolvente o las celdas de esquina recorten el fondo; aplicar radio al `table` por sí solo puede no hacerlo.

## Components

### Paneles, KPI y accesos

Superficie blanca, sin borde exterior marcado, sombra de panel y relleno de 20px. Los iconos de KPI/accesos usan un solo estilo de SVG de trazo, con acento verde, cian, morado o amarillo sobre una base tenue. No usar emoji como sustituto de los iconos.

Los KPI y gráficos de Inicio conservan sus redirecciones al módulo correspondiente. Los números deben proceder de los datos autorizados y mantener la explicación del período. Organizaciones activas, planes activos, acciones pendientes y avance son conceptos distintos: no reutilizar el mismo contador con otra etiqueta.

### Inputs, selects y botones

Campos blancos con borde claro de 1px, sombra de campo, radio de control y altura mínima táctil. Borde homogéneo en los cuatro lados; foco verde visible de 2px con separación de 3px en Reportes. Etiqueta persistente por encima, ayuda asociada y errores legibles.

```css
/* Aplicar dentro del ámbito del módulo; reutilizar clases existentes si las hay. */
.campo {
  min-height: 48px;
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radius-md);
  background: var(--color-superficie);
  color: var(--color-marca-secundario);
  box-shadow: var(--shadow-campo);
  padding: .625rem .75rem;
}
.campo:focus-visible {
  border-color: var(--color-accion-principal);
  outline: 2px solid var(--color-accion-principal);
  outline-offset: 3px;
}
```

Botón principal verde accesible, texto blanco y sombra verde funcional; hover con `--color-accion-principal-hover`. Botón secundario morado sobre fondo morado suave, sin borde oscuro. Los botones de consulta de Inicio pueden usar el morado institucional. Estados disabled y cargando deben seguir siendo reconocibles.

`src/components/ui/estilos.ts` conserva clases antiguas que algunas vistas corrigen con su CSS local. No tomar `rounded-xl`, `border-slate-300` o `bg-paleta-verde` de ese archivo como referencia final sin contrastarlos con la vista aprobada.

### Pestañas, períodos e indicadores seleccionables

Barra tenue y elemento seleccionado blanco con sombra discreta, como las pestañas de seguimiento de Inicio. En Reportes, períodos rápidos sin numeración decorativa y con `aria-pressed` para la selección. Las plantillas y los indicadores seleccionados emplean el morado suave. Evitar grandes fondos de color detrás de los contadores.

Las pestañas de detalle de Organización usan subrayado inferior plano; mantener el mismo tratamiento en todos los accesos.

### Tablas y estados

Cabecera del color de la sidebar, texto blanco, cuerpo blanco, separadores suaves y filas de altura coherente. Números alineados a la derecha, etiquetas a la izquierda y acciones agrupadas. Los atajos de tabla son iconos con un único estilo visual y nombres accesibles o tooltip («Ver detalle», «Editar», etc.); ofrecer solo operaciones reales para esa fila.

Pills informativas compactas y sin dividir su texto. Si hace falta una variante breve, conservar el significado y una etiqueta accesible completa. Estado de ejecución y urgencia son datos diferentes:

| Situación | Seguimiento | Color |
| --- | --- | --- |
| Fecha de término pasada en una acción pendiente | Vencida | Rojo |
| Vence en 0–5 días | Vence pronto | Rojo |
| Vence en 6–15 días | Próxima a vencer; variante breve «Por vencer» | Amarillo |
| Fuera de esos umbrales | A tiempo | Verde |

Las acciones cumplidas o canceladas no muestran urgencia pendiente. Usar la lógica del módulo y `src/components/acciones/presentacion.ts`; no decidir una urgencia solo por la pestaña desde la que se consulta.

### Movimiento, carga y navegación

Transiciones de color, fondo, borde y sombra de 160–180ms. Inicio conserva el aumento ligero de sus KPI (`scale(1.015)` y 220ms), **sin agrandar las filas/tiles de acciones**. No añadir aumentos a todas las tarjetas por defecto.

El selector de período de Inicio conserva animación de apertura/cierre y fondo negro al 20%. «Más filtros» tiene cursor y respuesta de hover, animación al desplegarse, contador de filtros activos y limpieza accesible.

Skeleton con barrido de izquierda a derecha dentro de sus formas, alrededor de 1.6s, sin mover el panel completo. Ocultar temporalmente todo el bloque que se actualiza para evitar mezclar cifras anteriores con resultados nuevos. Respetar `prefers-reduced-motion`; usar `aria-busy`, estado de carga y bloqueo temporal de operaciones sobre datos anteriores.

Conservar filtros, pestañas y paginación en la URL. Inicio usa SSR con query params y `#panel-trabajo`; Reportes actualiza su vista previa automáticamente y conserva sus filtros en la URL. Mantener la distinción interno/externo y la auditoría al exportar. Estilizar la previsualización no implica cambiar la plantilla del PDF descargado.

## Do's and Don'ts

- Reutilizar los tokens y confirmar el resultado renderizado en Inicio y Reportes antes de introducir otro estilo.
- Mantener textos con contraste AA, foco visible, etiquetas y objetivos táctiles. Medir el contraste de cualquier combinación nueva.
- Revisar escritorio y móvil con contenido real, selecciones largas, carga, vacío y error.
- Preferir superficies blancas con sombra discreta a paneles delineados por muchos bordes grises.
- Mantener el verde aprobado de crear/guardar/exportar y el morado de la identidad.
- Evitar comprimir textos o esconder ayudas solo para que todo quepa en el primer pantallazo.
- No inventar métricas, opciones, permisos ni relaciones entre entidades por razones visuales.
- No ampliar una tarea de estilo a modificar rutas, base de datos o despliegues.

Texto de arranque para otro chat:

> Lee `DESIGN.md` y los archivos de referencia que enumera. Continúa el diseño del apartado que te indique con el estilo aprobado de Inicio y Reportes: Lato, superficies blancas con sombra suave, campos de borde claro y sombra, botones principales verdes, acentos morados y tablas con cabecera del color de la sidebar. Conserva la estructura y comportamiento existentes, salvo que te pida cambiarlos. Comprueba el resultado en escritorio y móvil y ejecuta las comprobaciones pertinentes del proyecto. Revisa la rama y el estado de Git antes de editar; la guía no autoriza crear ramas, hacer push, merge ni desplegar por sí sola.
