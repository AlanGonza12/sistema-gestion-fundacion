# Evidencia S5-T03 y S5-T04

## Estado

Implementación local preparada en la rama `feat/fase-5-pareja-3`. Las migraciones `0051`, `0052` y `0053` se aplicaron y probaron en el Supabase local con Docker. La integración con Supabase Cloud y el envío real a destinatarios externos siguen pendientes.

## S5-T03 — Cotizaciones

- `/cotizacion` presenta el catálogo público con filtro territorial, sugerencia de país por zona horaria y carrito persistente en el navegador.
- `/cotizacion/carrito` permite revisar cantidades y retirar productos; `/cotizacion/solicitud` recoge los datos finales.
- `src/pages/cotizacion/` ofrece el catálogo, carrito y formulario público sin sesión.
- `src/modules/cotizaciones/` centraliza schemas, RPC, permisos HTTP y correo idempotente.
- `src/pages/app/cotizaciones/index.astro` ofrece la bandeja interna y actualización de los cinco estados permitidos.
- La migración limita la tabla y expone solo RPC: el formulario consulta organizaciones activas sin datos de contacto; el envío valida país, organización, contacto y cantidad; el listado limita al Coordinador a su país.
- Una solicitud pública no crea sesión ni entrega permisos internos.
- El correo usa Resend solo si están configurados `RESEND_API_KEY`, `EMAIL_FROM` y `COTIZACIONES_DESTINATARIOS`. Un fallo de correo no elimina la solicitud guardada.
- `0052_catalogo_cotizacion.sql` agrega el catálogo y el detalle de carrito.
- `0053_catalogo_demo_existente.sql` agrega productos demo a las organizaciones ya presentes en la base local. El `seed.sql` también fue ajustado para que el catálogo demo se cargue después de las organizaciones.

## S5-T04 — Auditoría

- `src/modules/auditoria/queries.ts` ofrece consulta paginada y filtros por usuario, país, operación, tabla, registro y fechas.
- `src/pages/admin/auditoria/index.astro` exige rol Administrador y es de solo lectura; no incluye formularios de modificación o eliminación.
- La base continúa siendo la única responsable de escribir y proteger la tabla `auditoria` mediante sus triggers y RLS existentes.

## Pruebas

- `npm test -- --run`: 767 pruebas Vitest aprobadas; las nuevas pruebas cubren validación de cotización, correo y rango de fechas de auditoría.
- `npm run check`: 0 errores, 0 warnings y 38 hints informativos de Astro sobre scripts inline existentes.
- `npm run build`: correcto.
- `npm run types:db`: correcto contra la base local.
- `npm run db:test`: 37 archivos y 499 comprobaciones pgTAP aprobadas.
- `e2e/cotizaciones.spec.ts` con `E2E_AUTH=1`: 6 pruebas aprobadas en escritorio y móvil, incluyendo catálogo, filtro, carrito, solicitud, bandeja y auditoría.
- La suite E2E completa fue intentada mientras el contenedor `supabase_edge_runtime_Proyecto_Fundacion_01` estaba detenido (`Exited (15)`): los casos globales quedaron en `/login` y `auth-login` devolvió `name resolution failed`/503. Al iniciar nuevamente ese contenedor, una corrida de recuperación de `auth.spec.ts` y `e2e/cotizaciones.spec.ts` pasó 9/9 en Chromium. Esto confirma un bloqueo de infraestructura local compartida, no un fallo reproducido en el flujo de cotizaciones.

## Pendiente para cerrar la evidencia

Los pasos siguientes identifican los pendientes de publicación y correo de esta evidencia local. Su ejecución requiere comprobar la versión, el entorno y las autorizaciones correspondientes.

1. Aplicar las migraciones y configurar las variables equivalentes en Supabase Cloud, sin subir secretos al repositorio.
2. Configurar una clave real de Resend y un remitente autorizado; el destinatario de prueba sigue limitado al buzón autorizado del equipo.
3. Repetir el envío real solo con datos ficticios y confirmar la recepción en el buzón autorizado.
4. Confirmar que el Edge Runtime esté activo antes de ejecutar la suite E2E completa y repetir esa suite para cerrar la evidencia global.
