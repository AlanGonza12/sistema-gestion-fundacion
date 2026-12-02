# RF02: recuperación de contraseña y revisión posterior

Fecha: 27 de octubre de 2026. Base revisada: `36b69b4` de PR #25.

## Configuración Cloud

Se confirmó por lectura de Vercel que `PUBLIC_SITE_URL` de producción ya era
`https://proyecto-fundacion-01.vercel.app`. No se modificó esa variable ni se
requirió un redeploy por configuración.

El CLI de Supabase pudo leer la configuración, pero rechazó su actualización
con HTTP 403. El responsable guardó los dos campos desde el panel y una nueva
comparación remota confirmó cero diferencias en los cambios solicitados:

- `Site URL`: `https://proyecto-fundacion-01.vercel.app`.
- Se añadió `https://proyecto-fundacion-01.vercel.app/restablecer-password/nueva`
  a las redirecciones autorizadas, conservando las anteriores.

No se cambiaron contraseñas, claves, políticas, migraciones ni datos Cloud.

## Fallo reproducido y corrección

Con un correo real capturado en Mailpit, el enlace abrió «Nueva contraseña»,
pero la prueba no obtuvo confirmación del cambio. El cliente SSR inicia PKCE y
guarda el verificador en cookies httpOnly. La pantalla anterior no intercambiaba
el código en el servidor; delegaba `updateUser` al cliente del navegador, que
no podía leer esas cookies. La prueba del recorrido completo falló antes del
arreglo, incluso con la redirección local correctamente autorizada.

La pantalla ahora consume el código mediante `exchangeCodeForSession` en el
servidor, incluyendo `sb_flow_id` cuando existe, y redirige a una URL limpia.
La actualización se envía mediante un formulario POST de Astro Actions; Auth
valida al usuario antes de modificar su contraseña. Se cierra únicamente la
sesión del navegador que completó el cambio. Si el cierre falla, se informa
que debe cerrarse antes de volver a entrar, sin ocultar que el cambio ocurrió.

Se retiró la isla `PasswordUpdateForm`, cuyo cliente anónimo no corresponde a
este flujo. Las cookies conservan httpOnly; la pantalla establece no-store y
no-referrer. No se registran códigos, enlaces ni nuevas contraseñas.

La corrección afecta `src/modules/auth/session.ts`, `src/actions/index.ts`,
`src/pages/restablecer-password/nueva.astro` y la isla retirada. Se registra la
intervención en archivos compartidos de autenticación para revisión de P3.
No modifica `/app/privacidad`, el alcance comercial ni la tipografía acordada.

## Verificación local

Se utilizó exclusivamente `FGE_GATE5_20261026`, API 55521 y Mailpit 55524.
Las pruebas finales crean una cuenta ficticia distinta por ejecución mediante
el Administrador normal y `crear_coordinador`, sin `service_role`. Al terminar
se desactiva esa cuenta mediante RLS y se comprueba que se afectó una fila.
No se cambian las contraseñas de las cuentas semilla compartidas.

- Cuatro casos Playwright aprobados en escritorio/móvil: rechazo sin sesión,
  código inventado y POST directo; correo → enlace → cambio → login real.
- La misma suite aprobó con JavaScript desactivado: el envío POST no depende
  de la hidratación de una isla.
- La regresión cercana de login, roles, permisos y recuperación aprobó
  **46 casos** en escritorio/móvil.
- Se confirma que la contraseña anterior deja de autenticar y que el token
  de sesión no es legible mediante `document.cookie`.
- Trazas, capturas y vídeo desactivados en esta suite para no conservar secretos.
- 957 unitarias aprobadas; check sin errores/advertencias y build aprobado.

Logs ignorados: `test-results/recuperacion-antes.log`,
`recuperacion-despues.log`, `recuperacion-unitarias.log`,
`vitest-recuperacion.log`, `check-recuperacion.log`, `build-recuperacion.log`.

## Comprobación en producción — 27 de octubre de 2026

El arreglo se integró mediante los PR #25/#26 y se publicó en el commit
`a555e8b2b7ff68e7326fc1bd6cee7faaaa845138`, despliegue Vercel
`dpl_8yLL2KWGpKNdxqkA8aV7VDX49Cfv`. Bastián Salas confirmó en el chat que,
tras solicitar un correo nuevo desde el dominio público, pudo abrir «Nueva
contraseña», cambiarla e iniciar sesión con ella. La confirmación manual
acredita el recorrido funcional de ese ensayo; no se presenta como prueba
automatizada ni se conservaron contraseña o enlace.

El resultado no acredita por sí solo la caducidad efectiva del correo de
producción, el rendimiento RNF15 ni la entrega formal a la Fundación.
