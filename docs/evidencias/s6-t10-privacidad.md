# S6-T10 — Privacidad, revocación y conservación

Ejecución local: 29 de octubre de 2026. Responsable: Diego (P3). Base: `d08486a`, rama `feat/fase-6-pareja-3`. Revisión independiente pendiente: Alan o Pablo.

## Alcance y cambios

- El middleware aplica `no-store` en navegador y CDN a respuestas dinámicas, incluidas redirecciones y errores. Las páginas públicas prerenderizadas conservan su comportamiento. Se añade `nosniff` y exclusión de indexación a las respuestas dinámicas.
- Las pantallas de gestión y consulta de Invitado ocultan su documento cuando abandonan la pestaña. Al recuperar foco, visibilidad o una entrada de la caché de navegación, consultan al servidor antes de mostrarlo. Solo una denegación confirmada (401/403) redirige al acceso. Una desconexión, timeout o indisponibilidad temporal muestra un aviso y conserva el documento y los valores de sus formularios en memoria, sin recargar. El nuevo control no almacena identidad ni secretos en localStorage, sessionStorage o BroadcastChannel.
- `/api/sesion` devuelve únicamente 204/401 para personal con perfil vigente. `/invitado/sesion` consulta la sesión opaca en base en cada petición y retira la cookie de sesiones ausentes, vencidas o revocadas. Una caída temporal responde 503 y conserva la cookie para no destruir una sesión de uso único válida.
- Logout elimina las cookies de Supabase del navegador, incluidas sus partes fragmentadas, aunque falle Auth o el registro de auditoría. Se comprobó con ambos servicios simulando error; no se eliminan cookies de preferencias ajenas a la sesión.
- No se cambian los DTO de Reportes, la matriz/RLS, la conservación, las migraciones ni el contrato público: se verifican sus implementaciones existentes. Las resoluciones RF99 documentan medidas; no ejecutan purgas automáticas.

### Ajuste acordado con Diego: pérdida de conexión

Ante una caída temporal se muestra «Esperando conexión», con explicación de qué se conserva y que nada pendiente se ha enviado al servidor. El contenido privado queda cubierto mientras no se puede revalidar la sesión. Se conserva el formulario en la pestaña y los módulos que ya usan `useAutoguardado` intentan guardar inmediatamente sus campos permitidos, sin esperar el intervalo de 30 segundos; se mantienen las exclusiones de adjuntos y campos sensibles. No se extiende localStorage indiscriminadamente a otros formularios.

El aviso pide mantener abierta la pestaña y esperar. Permite comprobar manualmente; también reintenta al volver la conexión y cada 15 segundos mientras la pestaña está visible. La consulta tiene timeout de 10 segundos. Tras revalidar correctamente se recupera el formulario sin modificar sus valores, con aviso de conexión restablecida y recordatorio de revisar y guardar: no se envían cambios automáticamente. Los envíos del formulario se bloquean mientras se conoce la desconexión. Se distingue una caída de Auth/permisos en servidor (503) de una identidad realmente denegada (401); el primer caso no provoca la redirección.

El formulario mantenido en memoria se pierde al cerrar o recargar la pestaña si su módulo no dispone de borrador local. Los archivos no se guardan como borrador ni se promete su carga automática.

## Entorno

Stack descartable `FGE_S5_T02`, API `127.0.0.1:55421`, PostgreSQL 17 y migraciones 0001–0058, Supabase CLI 2.120.0. Sitio Astro en `localhost:4362`. Se habilitó Storage reiniciando solo este stack y conservando sus datos. Sin cambios a Cloud, al stack habitual ni a `.env`. Un worker; cuentas, contactos y consentimientos ficticios.

## Matriz de evidencia

| Caso | Evidencia y resultado |
| --- | --- |
| Reportes externos sin contactos, documentos ni identidades | `src/modules/reportes/externo.test.ts` y `src/lib/pdf.test.ts` pasaron en la regresión completa. El PDF se genera y su texto se inspecciona buscando marcadores privados de organizaciones, personas, donantes, acciones y planes. |
| Invitado: categorías y escritura directa | pgTAP 37 y E2E: categoría Acciones rechazada; lectura de tablas internas denegada/filtrada y escritura anónima denegada. El secreto de Invitado no concede identidad de Supabase Auth. |
| Enlace único, 24 horas y revocación | pgTAP 37 y E2E: enlace consumido no puede reutilizarse; sesión vencida o revocada falla también por RPC directo. El ensayo de vencimiento modifica únicamente el reloj de la fila ficticia propia; pgTAP contrasta el límite de 24 horas. |
| Logout, atrás, recarga y otra pestaña | `e2e/privacidad-sesion.spec.ts`: personal e Invitado; cookies retiradas, endpoints/RPC denegados, navegación a gestión redirigida. Escritorio Chromium y Pixel 7. |
| Pérdida temporal de conexión | El mismo E2E desconecta el navegador, conserva un formulario sin enviarlo, muestra el aviso y retoma los valores al reconectar. También simula 503, reintento correcto y una sesión retirada (401). Los cuatro casos adicionales, dos por dispositivo, aprobaron. Capturas inspeccionadas en escritorio y móvil sin desborde. |
| RF99 y conservación | El mismo E2E registra una solicitud ficticia de eliminación, la resuelve con evidencia escrita y comprueba versión 2 y permanencia del registro. pgTAP 31 verifica responsable, auditoría, permisos y concurrencia. No se afirma una eliminación material por registrar una resolución. |
| Publicaciones y consentimiento | `e2e/publicaciones.spec.ts`: contrato mínimo, respuestas sin caché, retirada de publicable y revocación bloquean nuevas firmas tanto en Astro como en Edge; la declaración de consentimiento se conserva con fecha de revocación. |
| Archivos privados | Firma mediante la API de la aplicación con sesión real y permiso; token de hasta 300 segundos. Tras logout la misma API rechaza nuevas firmas; la anterior continúa funcionando hasta expirar. |
| Expiración real | Ensayo lento explícito con reloj real de Storage para URL pública y privada: **PASS**. Ambas pasan de HTTP 200 a HTTP 400 con fallo de la marca temporal `exp`, sin modificar el token ni adelantar el reloj. |

## Ejecución reproducible

Con el servidor y las variables de proceso apuntando **solo** al stack aislado 55421:

```powershell
$env:E2E_AUTH = '1'
$env:E2E_PRIVACIDAD = '1'
$env:PLAYWRIGHT_PORT = '4362'
npx playwright test e2e/privacidad-sesion.spec.ts --workers=1 --reporter=line
npx playwright test e2e/publicaciones.spec.ts --project=chromium --workers=1 --reporter=line
npm run test -- --maxWorkers=1
npm run check
npm run build
```

El ensayo de vencimiento de Invitado requiere Docker local y admite exclusivamente `supabase_db_FGE_S5_T02`; los identificadores se generan en la propia prueba. El ensayo lento de archivos está bloqueado para destinos distintos de 55421 y tarda unos cinco minutos. No utiliza un reloj falso para validar tokens de Storage. Los secretos de prueba no se imprimen y las trazas de Invitado se deshabilitan.

Las pruebas SQL ejecutadas en el workdir aislado son 31, 36, 37, 38 y 40 (**5 archivos / 129 aserciones, PASS**) y 25, 26, 30 y 32 (**4 archivos / 56 aserciones, PASS**): total **185 aserciones aprobadas**. Todas usan transacciones con rollback. La batería focal de servidor aprobó diez casos: cuatro de revalidación (sesión válida, ausente, revocada y servicio no disponible), cinco de cabeceras y uno de logout ante fallo simultáneo de Auth y auditoría.

Tras el ajuste de conexión, la regresión final aprobó **1.017 pruebas en 106 archivos**. La batería focal aprobó **38 pruebas** de autoguardado, contexto de sesión, revalidación, cabeceras y logout. El navegador aprobó **14 casos** de sesión, conectividad y RF99 (siete escenarios en Chromium y Pixel 7), sin reintentos ni omisiones.

### Incidencias del ensayo

- El primer intento de Vitest bajo restricciones de subprocesos no cargó los tests; se interrumpió y se ejecutó con permisos de proceso. Las dos regresiones completas posteriores aprobaron.
- Storage no se añadía con el stack ya iniciado. Se reinició únicamente el stack descartable, conservando datos y habilitando ese servicio.
- La primera corrida de expiración aprobó el rechazo HTTP al vencimiento. Al reforzar el test con el motivo de error, se detectó que Storage responde `InvalidJWT` con `"exp" claim timestamp check failed`, en lugar de usar la palabra `expired`. Se ajustó la expectativa a ese contrato, manteniendo el requisito de HTTP 400 y el reloj real.
- El primer caso simulado de 401 mantenía una sesión válida en servidor: el acceso redirigía correctamente a Inicio. Se corrigió la preparación retirando también las cookies para representar una sesión realmente finalizada. La repetición completa de los catorce casos aprobó.

## Límites de esta evidencia

Validación local; no acredita ejecución en Vercel/Cloud, otros motores de navegador ni revisión independiente. La caché PWA mantiene su lista cerrada existente de recursos estáticos; el nuevo control de sesión no añade almacenamiento de gestión. Los ensayos de navegador usan el servidor de desarrollo, donde el service worker de producción no se registra. Cerrar sesión elimina las cookies de ese navegador; no pretende borrar archivos ya descargados ni invalidar retroactivamente las URLs firmadas que todavía no vencen. No se cambió la semántica de cierre local de Supabase Auth frente a otros dispositivos.

La última comprobación `npm run check` terminó con **0 errores, 0 advertencias y 15 hints preexistentes**. `npm run build` completó correctamente la salida SSR/Vercel de esta versión.

## Cierre

La corrida final de publicaciones y archivos aprobó **2 casos**, incluida la expiración real, en 5,2 minutos. Junto a los catorce casos de sesión/conexión/RF99, quedan **16 casos de navegador aprobados**, reutilizando el ensayo de archivos anterior al ajuste de conectividad. Se detuvo únicamente `supabase_storage_FGE_S5_T02`, añadido para ese ensayo. El servidor 4362 y los seis servicios que ya estaban en uso para la revisión manual permanecen disponibles; no se detuvieron otros proyectos Docker. Los cambios quedan locales, listos para la revisión independiente.

No se realizaron commit, push, PR, mensajes al equipo ni cambios en Jira para S6-T10.
