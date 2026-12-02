# Pareja 2 — permisos y accesibilidad del Dashboard

Fecha: 18 de octubre de 2026. Responsable: Bastián Salas.
Base revisada: `1b0ec51`, rama `feat/fase-4-pareja-2`.

## Alcance para el PR a integracion/fase-4

La rama incorpora S4-T09 (pgTAP 33, fallos de permisos, E2E de login y
peticiones directas, medicion local RNF15) y el indicador de S4-T10. Los
commits `a088ec4` y `1b0ec51`, de José, agregan tarjetas y seguimiento
(S4-T11/T12); se incorporaron por avance directo, sin mezclar otras parejas.

El cierre de accesibilidad agrega Playwright con los componentes React y el
CSS reales. La fixture vive en `e2e/fixtures/dashboard-accesibilidad.tsx` y
su documento HTML se sirve exclusivamente mediante `page.route` de la prueba.
No crea una pagina de produccion ni requiere acceso a Supabase.

Se propone abrir el PR **en borrador** y solicitar revision de la pareja 3.
Los pendientes de integracion siguientes impiden cerrar S4-T10/S4-T11/T12 y
aprobar Gate 4 solo con estas pruebas.

## Verificacion del cierre de accesibilidad

| Comprobacion | Resultado |
|---|---|
| Tres urgencias calculadas para Acciones En desarrollo; etiquetas legibles sin color e iconos decorativos | Pasa |
| Tab recorre todos los enlaces; foco visible; Enter solicita la ruta del origen | Pasa |
| Controles de al menos 48 × 48 px, sin superposicion | Pasa |
| Nombres largos completos y fechas legibles, sin desbordamiento horizontal a 320, 393, 768 y 1280 px; alto 568 px | Pasa |
| Contraste de texto en etiquetas y enlaces medido con estilos del navegador, al menos 4,5:1 | Pasa |
| Estados vacios sin enlaces a registros inexistentes | Pasa |
| Errores con role alert y recuperacion por teclado | Pasa |
| Regresion: al restaurar truncate en el nombre de la Accion, la prueba falla | Comprobado; componente restaurado |

Comandos ejecutados:

```powershell
$env:PLAYWRIGHT_PORT="4327"
npx playwright test e2e/dashboard-accesibilidad.spec.ts --reporter=line --workers=2
npx vitest run src/components/dashboard src/styles/contraste.test.ts src/components/ui/SelectorLineaAccion.test.tsx
npm run check
npm run build
```

Resultado: 12 pruebas Playwright en verde (seis escenarios en escritorio y
movil), 50 pruebas Vitest en verde y check sin errores ni advertencias
(ocho hints preexistentes). Build completo, con avisos por las fuentes locales
Envolventa-Regular.woff2 y Lato-Regular.woff2 referenciadas en globals.css y
ausentes en public/fonts. El detector mecanico de Impeccable no encontro
hallazgos en los dos componentes modificados.

Se instalo el Chromium correspondiente a Playwright porque no estaba
disponible en el equipo. El servidor de prueba se levanto en el puerto 4327.
No se ejecuto la bateria pgTAP ni el E2E completo con Auth en esta sesion;
Docker estaba detenido y los cambios de hoy no modifican la base de datos.

La prueba de Enter intercepta la respuesta del destino: demuestra la ruta
solicitada y la activacion por teclado, no la carga de una ficha desde la BD.
La fixture incluye una Accion verde deliberadamente para verificar el
componente; las proximas reales deben seguir limitadas a quince dias.

## Correcciones en archivos de José — aviso pendiente al equipo

- `ListadoSeguimiento.tsx`: enlace a la ruta implementada
  `/app/planes/<planId>/acciones/<accionId>`; eliminacion del truncamiento y
  salto de palabras largas (RF60, RNF11).
- `ListadoSeguimiento.test.tsx`: expectativa de la ruta real.
- `TarjetasDashboard.tsx`: salto de linea del encabezado de avance; nombres
  largos de organizaciones sin desbordar y enlaces sin encogerse (RNF11).
- `SelectorLineaAccion.tsx`: restauracion del sufijo «(historica)» (con tilde
  en la interfaz), cuyo cambio rompia la prueba existente de RF103. Se
  conserva la ayuda agregada por José.
- `src/pages/app/index.astro`: tipado explicito de los arreglos y correccion
  de media/alta a amarillo/rojo. No convierte los datos de ejemplo en reales.
- `contraste.test.ts`: comprobacion del titulo de vencidas y del boton
  Reintentar con los tokens que realmente usan.

Estos ajustes se documentan para que José pueda revisar los cambios en sus
archivos. No se enviaron mensajes externos desde la sesion.

## Pendientes antes de marcar como terminado

1. José debe sustituir las cifras, identificadores y fechas de ejemplo de
   `/app` por las consultas de pareja 1, una vez integradas y revisadas.
2. La pagina aun calcula el pais desde `?pais=CL` y ofrece Peru/Colombia.
   Debe consumir `Astro.locals.paisActivoId` y `Astro.locals.paises`, con el
   selector y cookie oficiales de Chile, Argentina y Uruguay. Los enlaces de
   tarjetas deben conservar ese mecanismo; el parametro `pais` no lo sustituye.
3. Se debe repetir el recorrido sobre `/app` autenticado, verificar cambio
   territorial, datos reales y carga de las fichas de origen. Esta fixture
   no demuestra esos puntos y no sustituye el E2E de Zamora.
4. La medicion RNF15 existente es local; su aprobacion en las condiciones de
   red previstas requiere repetirla en el despliegue.

## Revision del PR 16 — pareja 1

PR revisado: https://github.com/Slevi9/Proyecto-Fundacion-01/pull/16
Head: `a4b1943`, base: `integracion/fase-4` en `8de0c9b`.

Se revisaron los contratos y consultas de metricas, seguimiento y reportes,
y la entrada del generador PDF. No se ejecuto esa rama ni se acredita una
revision exhaustiva de las 8.941 lineas agregadas. No se aprobo ni se envio
una review remota. No habia otros PR abiertos; el diff de este PR no modifica
migraciones, RLS, Storage, funciones de acceso ni auditoria.

Hallazgos para resolver antes de integrar:

- **P1 — Dependencia del PDF ausente.** `src/lib/pdf.ts:9` importa `pdf-lib`,
  pero el PR no cambia package.json ni package-lock.json y la dependencia
  no existe en esos archivos en su head. La rama remota de pareja 3 tampoco
  la declara. Diego debe integrar la dependencia y repetir instalacion
  limpia, check, build y pruebas PDF antes de fusionar.
- **P1 — Resultados truncados.** `src/modules/seguimiento/queries.ts`,
  `consultarAccionesSeguimiento`, y `src/modules/reportes/queries.ts` hacen
  consultas sin paginacion. `supabase/config.toml:18` fija max_rows=1000.
  Con 2.100 Acciones de referencia se puede descartar parte del universo y
  producir listados, totales y PDF incompletos sin error. Pablo/Alan deben
  paginar de forma estable o agregar en SQL, y probar mas de 1.000 filas.
- **P2 — Acordar el filtro territorial al integrar.** Las funciones publicas de
  seguimiento solo reciben cliente e instante y consultan todos los paises.
  RLS permite lectura multipais; no aplica el filtro del Dashboard. Se debe
  acordar y pasar paisId desde el servidor y filtrar antes de paginar, o
  filtrar en el consumidor despues de obtener todas las paginas. Un
  Coordinador de Chile consultando Chile no debe ver acciones argentinas en
  las tarjetas. Este filtro funcional no cambia la autorizacion de RLS.

La numeracion pgTAP tiene dos archivos 33 (uno en esta rama y otro en el PR
16). Los nombres distintos permiten ejecutarlos, pero se debe acordar la
renumeracion del test de no persistencia al integrar para mantener la
convencion del equipo.
