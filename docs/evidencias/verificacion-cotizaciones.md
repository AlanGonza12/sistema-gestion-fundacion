# Verificación de catálogo y cotizaciones

Revisión local del 13 de noviembre de 2026. Base de trabajo `2e79e72`, rama `refactor/ui-reworks`, con cambios locales de navegación, correo, pruebas y documentación. Estos resultados no acreditan una publicación en Cloud.

## Comportamiento comprobado

- La portada ofrece **Ver catálogo y cotizar**; la navegación y el pie público incluyen **Catálogo y cotizaciones**.
- El catálogo presenta cinco productos ficticios, **Producto 1** a **Producto 5**, con una imagen grande de muestra. La imagen y el nombre abren su detalle; catálogo y detalle comparten la operación de añadir al carrito. El filtro muestra inicialmente todos los países y permite acotar la selección.
- Los detalles con un identificador inválido o inexistente responden 404 y no permiten añadir el producto al carrito.
- Administrador y Coordinador encuentran **Cotizaciones** en su menú. Visitante e Invitado no reciben ese acceso; una petición anónima directa a la bandeja conduce al login.
- El visitante selecciona un producto, modifica la cantidad y registra su solicitud sin crear cookies de sesión. La confirmación muestra la referencia y tanto el carrito como su contador quedan en cero.
- El Administrador encuentra la solicitud por su contenido, cambia su estado a Cerrada y la recupera con ese filtro. El Coordinador puede abrir su bandeja desde el menú.
- El servidor guarda la solicitud antes de intentar los correos. Aviso al destinatario del país y acuse al solicitante tienen destinatarios y claves de idempotencia independientes.
- Vitest comprueba envío de ambos mensajes, fallo de uno o ambos, falta de credenciales, mapa de destinatarios ausente o inválido y fallo previo del registro. Los dos puntos de entrada de solicitud comparten este comportamiento.
- La confirmación solo anuncia que se envió el acuse si el proveedor lo acepta. Si no puede enviarse, conserva la referencia y explica que no hace falta repetir la solicitud.

## Entorno y resultados

Supabase local `Proyecto_Fundacion_01`, migraciones hasta 0060 y cinco productos activos de prueba (dos de Chile, dos de Argentina y uno de Uruguay). Se aplicó únicamente el bloque de catálogo de `supabase/seed.sql`, conservando las nueve solicitudes y diez detalles que ya existían. Repetirlo mantuvo cinco productos activos, sin duplicar productos ni borrar solicitudes. Se utilizó el contenedor de funciones local para autenticación. La instancia web de ensayo desactiva el correo real; los casos del proveedor se verifican con dobles en Vitest.

| Comprobación | Resultado |
| --- | --- |
| `npm test -- --maxWorkers=2` | 138 archivos y 1.182 pruebas aprobadas. |
| `npm run check` | 0 errores, 0 advertencias y 12 hints informativos. |
| `npm run build` | Compilación y empaquetado Vercel correctos. |
| Playwright: `e2e/cotizaciones.spec.ts` y `e2e/sitio-publico.spec.ts` | 32 pruebas aprobadas: Chromium de escritorio y perfil móvil Pixel 7; incluye cinco productos, imágenes, filtro, detalle, carrito y rechazo 404. |
| `node entrega/base-inicial/verificar.mjs` | Integridad correcta en los 12 archivos del paquete. |

Para reproducir Playwright contra una instancia local con datos ficticios:

```powershell
$env:E2E_AUTH = '1'
$env:PLAYWRIGHT_BASE_URL = 'http://localhost:4364'
npx playwright test e2e/cotizaciones.spec.ts e2e/sitio-publico.spec.ts --workers=1 --reporter=list
```

El primer intento de Playwright no pudo iniciar Chromium porque faltaba el ejecutable de su versión. Se instaló con `npx playwright install chromium --only-shell`; la ejecución final aprobó los 32 casos.

La portada compilada se inspeccionó a 1440, 768 y 390 px. Conserva el sistema visual existente y los tres accesos se adaptan al ancho disponible. La confirmación, el menú y la bandeja se revisaron en escritorio y móvil; las mediciones de confirmación y bandeja no detectaron desbordamiento horizontal ni errores JavaScript. El detector mecánico de Impeccable no emitió hallazgos en los archivos revisados. El inspector general de estilo señala convenciones del diseño existente —sombras, tamaños de texto, ausencia de fotografías y movimiento—; no constituye un resultado visual global sin observaciones.

Catálogo y detalle se capturaron y revisaron a 1440, 768 y 390 px, sin desbordamiento horizontal ni errores JavaScript. El placeholder es un recurso SVG local compartido, identificado como imagen de muestra; no representa productos reales de la Fundación.

## Configuración y verificaciones de entrega

- Configurar `RESEND_API_KEY`, `EMAIL_FROM` y `COTIZACIONES_DESTINATARIOS` con los valores autorizados del entorno de entrega. El mapa asocia códigos de país con sus destinatarios.
- Comprobar la recepción real del aviso y del acuse con un buzón de prueba acordado. El entorno local revisado no tiene Resend configurado; las pruebas con dobles no acreditan entrega a un buzón.
- Validar los productos y responsables definitivos con la Fundación. El esquema y los permisos están implementados; la carga de productos utiliza un procedimiento técnico autorizado y no dispone de pantalla administrativa propia.

La [revisión de bandeja del 14 de noviembre](bandeja-cotizaciones-2026-11-14.md) documenta el rework de gestión, la migración 0063 y sus comprobaciones posteriores. Los resultados anteriores conservan su fecha y alcance.
