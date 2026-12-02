# Bandeja de Cotizaciones — verificación local

Fecha: 14 de noviembre de 2026. Rama de trabajo: `refactor/ui-reworks`. Amplía la verificación histórica de [Cotizaciones](verificacion-cotizaciones.md); no acredita despliegue Cloud ni entrega real de correo.

## Cambios

- Icono propio de navegación, bandeja compacta y detalle desplegable con contacto, mensaje, productos, organizaciones y cantidades de la solicitud.
- Búsqueda por referencia, nombre, correo o producto sobre todas las solicitudes autorizadas, filtros de estado y país para Administrador, contadores reales y paginación de 20 registros.
- El Coordinador conserva la lectura de su país asignado. La nueva RPC no concede acceso a visitantes o Invitados, ni amplía el acceso mediante coberturas.
- Guardado con última persona gestora y fecha. Conserva filtros y solicitud abierta; el estado puede excluirla del filtro activo. Las páginas que dejan de existir se corrigen al último resultado disponible.
- Actualización contenida con skeleton, recuperación tras fallo de red y formularios funcionales sin JavaScript. Cambiar el estado no envía una propuesta comercial.
- Los enlaces y formularios mejorados excluyen el ClientRouter general para evitar dos navegaciones simultáneas. El ensayo adicional con datos locales confirmó el guardado desde la página 2 conservando búsqueda, país, estado y detalle abierto. La regresión de enlaces se comprueba conservando un marcador de documento al limpiar filtros.
- Estilo basado en `DESIGN.md`: Lato, panel blanco, bordes suaves, controles de 48 px, radios de 12/8 px, estados con texto y botón verde accesible.

## Comprobaciones ejecutadas

| Comprobación | Resultado |
| --- | --- |
| `npm test -- --maxWorkers=2` | 170 archivos y 1.469 pruebas aprobados. |
| `npm run check` | 0 errores, 0 advertencias y los 12 hints informativos existentes. |
| `npm run build` | Compilación de producción y empaquetado Vercel correctos. |
| Playwright: `cotizaciones.spec.ts` y `cotizaciones-bandeja.spec.ts`, proyecto Edge, un worker | 12 casos aprobados: flujo público, menú, permisos, guardado sin navegación completa, filtros conservados, vacío, fallo de red, móvil y formularios sin JavaScript. |
| `supabase/tests/46_bandeja_cotizaciones.sql` | 18 aserciones aprobadas: paginación, búsqueda fuera de la primera página, conteos, exclusión de eliminadas, detalle de varias organizaciones y permisos. Datos ficticios revertidos al finalizar. |
| `npx supabase test db` | 605 aserciones ejecutadas. 598 aprobadas; siete fallos en `12_programas_institucionales.sql` y `13_seed_organizaciones_actuales.sql`, que esperan los datos exactos del seed. La base de trabajo tiene programas, organizaciones, planes y acciones adicionales. Las pruebas de Cotizaciones y seguridad pasan. Se conservaron los datos locales, sin reset. |
| `node entrega/base-inicial/verificar.mjs` | Integridad correcta en 15 archivos, incluida la actualización 0063. |

La inspección visual final abarcó 1440, 768, 390 y 320 px. Se corrigió un recorte de estado y chevron en tablet debido al espacio de la sidebar, y la tabla móvil conserva encabezados legibles. No se detectaron errores JavaScript ni desbordamiento horizontal de página. Los pares de texto y fondo medidos cumplen AA: contraste mínimo 4,58:1 en el estado ámbar. Los controles verificados miden al menos 48 px y la animación se desactiva con movimiento reducido.

El detector de Impeccable señala avisos de escala tipográfica (metadatos de 12/13 px) y radio de pills, ambos admitidos expresamente por el texto de `DESIGN.md`; también conserva avisos del shell existente, fuera del cambio de icono. No se utiliza el detector como sustituto de la inspección renderizada.

Después del ajuste del ClientRouter, la ejecución final aprobó once casos y el caso del Coordinador agotó el tiempo de login mientras el servidor de desarrollo se recargaba. Se repitió únicamente ese caso y pasó (12,9 s). Los doce casos tienen resultado aprobado; este reintento no sustituye una ejecución estable de CI.

Para reproducir la prueba de navegador con el servidor local y datos ficticios:

```powershell
$env:E2E_AUTH = '1'
$env:PLAYWRIGHT_BASE_URL = 'http://127.0.0.1:4321'
$env:PLAYWRIGHT_CROSS_BROWSER = '1'
npx playwright test e2e/cotizaciones.spec.ts e2e/cotizaciones-bandeja.spec.ts --project=edge --workers=1 --reporter=list
```

## Dependencia de despliegue y pendientes externos

La migración `0063_bandeja_cotizaciones.sql` está aplicada únicamente en Supabase local. Debe aplicarse en el entorno de destino junto a esta versión de la aplicación. El paquete para TDT incorpora la misma definición en `08-bandeja-cotizaciones.sql`, después de las actualizaciones anteriores; esto no cambia la responsabilidad de Fundación/TDT sobre AWS.

El entorno local no tiene `RESEND_API_KEY` configurada. Las pruebas no acreditan recepción de avisos ni acuses en un buzón. Esa verificación requiere configuración y destinatarios autorizados. El catálogo definitivo y su procedimiento de administración conservan el alcance descrito en la evidencia anterior.
