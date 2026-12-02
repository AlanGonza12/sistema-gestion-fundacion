# Despliegue inicial de Cloud — S5-T01

Fecha: 19 de octubre de 2026 (America/Santiago).

## Versión y destinos

- Commit publicado: `6ddd2adcedcc40ce5f5f5ca5bfaf2b3efb723d5f`, cierre de Fase 4.
- Vercel: `proyecto-fundacion-01`, entorno Production, Node.js 24, Astro.
- URL: https://proyecto-fundacion-01.vercel.app
- Deployment: `dpl_93rXT6DG3364EbomtXW5PrTTJfXy`, estado `READY`.
- Supabase: `ncairbgkkyjtsuiknors`, región `sa-east-1`.

## Operaciones realizadas

Se vinculó la CLI al proyecto de Fundación. Se revisó `db push --dry-run` y se aplicaron las 45 migraciones existentes, desde `0001` hasta `0045`, sin cargar el seed de desarrollo. Se inicializaron Chile, Argentina y Uruguay; las migraciones incorporan los catálogos institucionales y los buckets.

Se desplegó `auth-login`, versión 1, estado `ACTIVE`, con `verify_jwt = false` conforme a la configuración existente: la función recibe las credenciales antes de que exista una sesión y comprueba el perfil activo.

Se creó y confirmó la cuenta inicial en Supabase Auth mediante intervención del titular; se vinculó a un perfil de administrador activo. La contraseña se configuró directamente en Supabase y no se incorporó al repositorio. La cuenta pertenece al equipo de desarrollo: esto no acredita el traspaso a Fundación/TDT.

La integración había creado variables `NEXT_PUBLIC_*`. Se agregaron las variables que consume Astro: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` y `PUBLIC_SITE_URL`, para Production. No se agregaron claves privilegiadas a la aplicación.

## Comprobaciones efectuadas

- Historial remoto: 45 migraciones.
- Tablas en `public` sin RLS: 0.
- Buckets `evidencias` y `legal`: privados; `programas`: público, según las migraciones.
- `GET/HEAD /login`: HTTP 200.
- Acceso sin sesión a `/app`: HTTP 302 hacia `/login?redirect=%2Fapp`.
- `POST auth-login` con objeto vacío: HTTP 401.

Estas comprobaciones no certifican el login con credenciales válidas ni el recorrido de archivos.

## Pendientes de configuración y validación

La lista siguiente registra los pendientes detectados en la instalación inicial. La actualización del 20 de octubre al final de este documento sustituye los puntos que ya cuentan con evidencia posterior.

- Completar el traspaso del administrador y la titularidad de servicios al receptor designado. La cuenta inicial ya existe; no se publicaron las cuentas ni las contraseñas del seed local.
- Configurar y verificar Site URL y las redirecciones de recuperación en Supabase Auth con la URL HTTPS publicada.
- Verificar login válido, cierre de sesión, permisos por rol y país, y subida/descarga de archivos en Cloud.
- Repetir las mediciones RNF14–RNF17 en Cloud. Los resultados locales de Gate 4 no certifican este entorno.
- Ejecutar el CI en GitHub y comprobar el despliegue condicionado de futuros cambios de `main`. Los workflows están preparados localmente y los secretos necesarios se guardaron en GitHub; todavía no se publicaron ni se ejecutaron. El despliegue inicial se creó desde el commit indicado mediante la API de Vercel.
- Revisar los avisos del asesor de seguridad antes del cierre S5-T01: seis funciones sin `search_path` fijo y las concesiones de ejecución de funciones `SECURITY DEFINER`. El asesor también informa tablas con RLS sin políticas, varias reservadas para funciones aún pendientes. No se modificaron permisos a ciegas para silenciar avisos.

Referencias: [migraciones](https://supabase.com/docs/guides/deployment/database-migrations), [asesor de search_path](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable), [ejecución anónima](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable).

## Contraste con Jira S5-T01

Se revisó [SCRUM-67](https://proyecto-fge.atlassian.net/browse/SCRUM-67) el 19 de octubre de 2026. La tarea permanece pendiente de cierre; el despliegue inicial y el CI constituyen un avance.

| Criterio de Jira | Evidencia actual y falta por resolver |
| --- | --- |
| HTTPS, independencia de Docker local, continuidad multipaís, límites y recuperación RNF35 | URL HTTPS y servicios Cloud publicados. Falta el ensayo multipaís, revisión de límites y recuperación. |
| Migraciones RF103, integridad, RLS y privilegios | Aplicadas 0001–0045; sin tablas públicas con RLS desactivada. Existen resultados locales de Gate 4; el nuevo CI no se ha ejecutado y quedan avisos de seguridad por revisar. |
| Auth, redirecciones, sesión, auth-login y Storage; Playwright con login, consulta y carga autorizada | Función y buckets desplegados; primer administrador creado. Faltan configuración/verificación de redirecciones y ensayo autenticado de punta a punta en Cloud. El Playwright preparado en CI usa Supabase local, por lo que no sustituye esa prueba Cloud. |
| Variables externas y ausencia de claves privilegiadas en build/respuestas | Variables configuradas externamente. Falta registrar una inspección explícita de los artefactos publicados y las respuestas al cliente. |
| Datos y archivos ficticios separados de cuentas y catálogos necesarios | No se cargó el seed de desarrollo; países y administrador inicializados. Falta el inventario y ensayo de demostración. |
| Retirada de demostración y carga inicial mediante formularios | Pendiente de procedimiento probado y evidencia de registros y archivos afectados. |
| Titularidad y recuperación del receptor Fundación/TDT | Pendiente de receptor designado y ensayo de accesos/recuperación; la cuenta personal del equipo no satisface el criterio. |
| Dossier de versiones, instalación, entornos y servicios reales | Existen evidencia inicial y guía de CI. Faltan `docs/instalacion-traspaso.md` y `docs/dossier-tecnico.md` con alcance completo. |

## Actualización verificada — 20 de octubre de 2026

- PR [#19](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/19) integrado: los workflows ya están publicados en `main`.
- La [ejecución inicial de producción](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39352810557) aprobó tipos/build/Vitest, migraciones/pgTAP, Playwright y despliegue en Vercel. Esto acredita el CI local del runner y la publicación, no el recorrido autenticado completo contra Cloud.
- La [consulta mínima inicial](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39352811128) terminó correctamente. La inspección del 20 de octubre también encontró [actividad programada aprobada](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39502418566) y [verificación de main aprobada](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39459724306) sobre `ed5da30`.
- La cuenta de administrador se recreó a petición del titular con el correo compartido de demostración del equipo y la contraseña definida directamente por él. Se asignó el perfil al usuario nuevo; el identificador anterior se eliminó. Se mantiene un único administrador activo. No se declara un traspaso institucional.
- Cloud conserva 45 migraciones y tres países. El inventario agregado del martes encontró dos Organizaciones, tres Planes y dos Evidencias. Esos conteos no clasifican los datos como ficticios ni autorizan su retirada.
- Se verificaron solo los nombres de variables de Vercel, sin descifrar valores. Además de las tres variables `PUBLIC_*` de Astro, la integración añadió variables de PostgreSQL y claves privilegiadas (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`). No se encontró consumo del helper privilegiado desde `src`; siguen pendientes la revisión de variables innecesarias y la inspección de artefactos/respuestas.
- Se iniciaron [instalación y traspaso](../operacion/instalacion-traspaso.md) y [dossier técnico](../tecnica/dossier-tecnico.md), con implementado/configurado/pendiente separados. No se presentan como documentos finales recibidos por FGE/TDT.

Continúan pendientes el ensayo Cloud con login/consulta/carga, recuperación/redirecciones, mediciones Cloud, límites/continuidad, revisión de avisos de seguridad, separación/retirada de demostración, restauración aislada y traspaso al receptor designado. S5-T01 permanece en curso.
