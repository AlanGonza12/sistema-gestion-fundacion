# S5-T09 — Publicaciones dinámicas y consentimiento vigente

Responsable: Bastián Salas. Jornada: miércoles 21 de octubre de 2026, America/Santiago. Tarea: [SCRUM-75](https://proyecto-fge.atlassian.net/browse/SCRUM-75). Se completa la entrega del miércoles del [plan](plan-fase-5-salas.md), sin declarar cerrada toda la tarea ni Gate 5.

Los resultados siguientes conservan su fecha, versión y autoría. La integración de los contratos en cotizaciones, Invitados y Reportes se comprueba con la evidencia correspondiente a cada módulo.

## Implementación

- Se agregan `GET /api/publico/cifras`, `GET /api/publico/multimedia` y `GET /api/publico/multimedia/[id]/firma`, dinámicos y sin caché. Los handlers son delgados; el adaptador HTTP mantiene validación y errores genéricos.
- El cliente público no hereda cookies ni Authorization del visitante. Consulta dos RPC con campos mínimos; las cifras se agrupan únicamente por país activo y la multimedia devuelve ID/tipo. No se devuelve texto libre, nombres de archivo, rutas originales, contactos o declaraciones.
- La firma pasa por `publicar-multimedia`: autoriza en SQL mediante un RPC reservado a `service_role`, registra acceso público sin perfil y solicita a Storage exactamente 300 segundos. Astro usa únicamente la clave pública.
- El bucket conserva su privacidad y no se concede SELECT a anon sobre Evidencias, Consentimientos ni Storage. El acceso directo a firmar con otro plazo queda denegado.
- Se excluyen evidencia no publicable/eliminada, consentimiento ausente/revocado, PDF y otros MIME, país inactivo, Organización histórica/eliminada y origen/Plan eliminado. El acta vinculada a una Acción eliminada tampoco habilita publicación.
- La revocación de consentimiento exige personal activo con escritura en el país real; fecha la retirada, conserva la declaración y retira la publicación atómicamente. El trigger impide republicar con autorización revocada. Es idempotente y utiliza los triggers de auditoría existentes.

El contrato, paginación y puntos de integración se detallan en [contratos-visibilidad.md](../tecnica/contratos-visibilidad.md). La revisión editorial del contenido visual y la interfaz de gestión de solicitudes conservan sus responsables.

## Migraciones y titularidad

Se actualizaron las referencias remotas y se inspeccionó `supabase/migrations/` y `supabase/tests/` en todas las ramas locales y remotas mediante `git ls-tree`. La última migración era 0045 y la última prueba 35. Antes de agregar 0047 se repitió fetch e inspección.

- `0046_publicaciones_dinamicas.sql`: consultas públicas mínimas y autorización/auditoría para la firma en Edge.
- `0047_revocacion_consentimiento.sql`: estado de revocación, guarda de publicación, comprobación vigente y RPC territorial de revocación. La 0046 ya se había aplicado localmente al identificar esta necesidad; se agregó otra migración sin reescribirla.
- `36_publicaciones_dinamicas.sql`: 47 aserciones sobre tablas y roles reales.

Salas mantiene los nuevos auxiliares HTTP, cliente público y Edge Function como parte de S5-T09. No se modificaron generadores de Reportes, cotizaciones, Invitados, componentes de José ni tipos comunes de Diego. Se informa al equipo de la reserva de 0046/0047 mediante el mensaje de entrega; Diego regenera los tipos al integrar. La extensión local de tipos cubre únicamente los dos RPC usados por las consultas públicas.

## Entorno y resultados

Windows, Node.js 24.11.1, Astro 7.2.8, Vitest 4.1.11, Playwright 1.62.1, Deno 2.9.5 y Supabase CLI 2.121.0. Stack descartable `FGE_Miercoles_21`, PostgreSQL 17, puertos temporales 554xx porque Windows reserva el intervalo 553xx. La configuración y `.env` originales se respaldaron para restaurarlos al terminar. El stack anterior `Proyecto_Fundacion_01` se conservó mediante el respaldo normal de `supabase stop`.

| Comprobación | Resultado |
| --- | --- |
| Aplicación desde cero de las 47 migraciones y seed | Correcta en el stack descartable. |
| pgTAP completo, antes de poblar fixtures E2E | 456 aserciones, 36 archivos, sin fallos. La nueva prueba aporta 47. |
| Vitest completo | 723 pruebas, 76 archivos, sin fallos; 37 nuevas de HTTP/Edge. |
| Playwright completo, `E2E_AUTH=1`, dos workers y `TZ=America/Santiago` | 103 aprobadas y 5 omitidas por las condiciones ya definidas en los specs; 4 nuevas de publicaciones, sin fallos. |
| `npm run check` | 0 errores, 0 warnings y 8 hints preexistentes. |
| Build de producción Astro/Vercel | Completo. |
| `deno check --no-config --no-lock supabase/functions/publicar-multimedia/index.ts` | Correcto. Se usa configuración independiente del tsconfig de Astro. |

Una primera corrida completa de pgTAP sobre el stack anterior encontró dos aserciones del seed alteradas por datos de volumen preexistentes. Se repitió sobre el stack limpio, sin cambiar esos tests ni borrar los datos anteriores. El primer fixture de la prueba nueva omitía `archivada_en` al convertir una Organización a histórica; se corrigió el fixture conforme a la restricción real y se volvió a ejecutar la batería.

## Qué prueba el recorrido HTTP

`e2e/publicaciones.spec.ts` crea datos identificados como `Zz E2E Publicaciones…` mediante una cuenta local real y RLS, sin `service_role`. Sube archivos a Storage, registra consentimiento y consulta los endpoints sin sesión.

Se comprueban campos exactos de salida y cabeceras `no-store`, parámetros manipulados, métodos no permitidos, RPC privilegiado directo, evidencia privada/PDF, firma utilizable por HTTP 200 y token con `exp - iat = 300`. Tras retirar la marca y revocar otro consentimiento, los listados excluyen las evidencias y tanto Astro como la invocación directa de Edge rechazan nuevas firmas con 404. El acceso público autorizado deja un registro de auditoría; los rechazos no generan accesos exitosos.

La URL emitida previamente sigue sirviendo durante su vigencia; no se promete revocación retroactiva instantánea. Se verificó la duración codificada del token, sin esperar cinco minutos en la prueba. Los fixtures registrados se retiran mediante borrado lógico, conservando sus antecedentes y archivos conforme al modelo.

## Pruebas que detectan la retirada de la protección

Las mutaciones SQL se ejecutaron dentro de transacciones revertidas al finalizar. No se editaron las migraciones aplicadas.

| Mutación temporal | Resultado esperado y observado |
| --- | --- |
| Omitir `e.publicable` del helper de publicación | Fallan 2 aserciones: retirada en listado y nueva firma. |
| Omitir `c.revocado_en is null` | Fallan 2 aserciones: consentimiento revocado con marca heredada y firma denegada. |
| Omitir `puede_escribir_pais` en la revocación | Fallan 2 aserciones: ID de otro país y ausencia de cambios parciales. |
| Cambiar duración de Edge de 300 a 301 | Falla la prueba que inspecciona el cuerpo enviado a Storage. Se restaura el archivo inmediatamente. |

Después de las mutaciones se ejecutaron pgTAP y Playwright completos con las protecciones restauradas. Los logs quedan localmente en `test-results/visibilidad/`, ignorados por Git; no se publican credenciales ni respuestas con tokens firmados.

## Publicación en Cloud — posterior al push inicial del miércoles

El Product Owner autorizó expresamente subir las migraciones y la función. El proyecto comprobado fue `Proyecto Fundación 01`, referencia `ncairbgkkyjtsuiknors`, región `sa-east-1`, estado ACTIVE_HEALTHY. La CLI confirmó en dry-run únicamente 0046/0047 pendientes; se aplicaron mediante `db push --project-ref ncairbgkkyjtsuiknors --skip-vault --yes`, sin seed ni roles adicionales. El historial remoto registra ahora 47 migraciones con los mismos números/nombres del repositorio.

Se desplegó `publicar-multimedia` mediante `functions deploy` con `--use-api`; quedó ACTIVE, versión 1, `verify_jwt=false`. Conserva autorización SQL antes de la firma, sin requerir identidad para un contenido público. `auth-login` permanece en su versión 2.

| Comprobación en Cloud | Resultado |
| --- | --- |
| Conteos antes/después | 2 Organizaciones, 3 Planes, 9 Acciones, 2 Evidencias, 1 Consentimiento y 2 usuarios, sin cambios. Se agrega un acceso auditado por la descarga de comprobación. |
| Columna `consentimientos.revocado_en` | Presente, timestamptz; ningún consentimiento existente se revocó. |
| RPC de cifras con clave pública | HTTP 200, tres países. |
| RPC de multimedia con clave pública | HTTP 200, una imagen vigente; campos exclusivamente `id`/`tipoArchivo`. |
| Lectura anónima de tabla Evidencias | HTTP 200 con cero filas, sin rutas internas. |
| RPC privilegiado de firma con clave pública | HTTP 401. SQL confirma EXECUTE solo para `service_role`, no anon/authenticated; el helper completo tampoco es ejecutable por anon. |
| Edge sin sesión sobre la imagen ya publicable y consentida | HTTP 200, respuesta mínima y `Cache-Control: no-store`; el archivo firmado devuelve HTTP 200 y el token cumple `exp - iat = 300`. No se guardan token ni URL en la evidencia. |
| Auditoría del acceso público | Un acceso, ámbito público, usuario/rol nulos conforme al contrato. |
| Evidencia existente excluida / ID inexistente | HTTP 404 en ambos casos. |
| Duración añadida al cuerpo / ID inválido / método GET | HTTP 400 / 400 / 405. |

Los advisors se consultaron antes/después. Los avisos nuevos corresponden a los dos RPC deliberadamente públicos y al RPC autenticado de revocación; se verificaron sus campos y permisos. Los avisos previos de search_path, tablas sin políticas y protección de contraseñas siguen pendientes de su revisión específica, sin atribuirlos a estas migraciones. Referencias: [funciones públicas SECURITY DEFINER](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [funciones autenticadas SECURITY DEFINER](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

Esta comprobación usa los datos ya autorizados para publicación. No se retiró publicación ni se revocó un consentimiento de negocio para ensayar el despliegue; esos recorridos siguen comprobados localmente y su repetición Cloud con datos ficticios corresponde a la integración del jueves.

## Pendiente de integración

José integra el consumo dinámico y excluye estas respuestas de caché PWA. Diego regenera tipos; los dueños de Reportes/Invitados/cotizaciones integran sus contratos. La interfaz que llama a la revocación sigue con su titular.

El push de la rama de pareja ejecuta CI, pero no publica los handlers Astro en Vercel. Las dependencias Supabase ya quedaron publicadas por separado. El procedimiento y orden están en [instalacion-traspaso.md](../operacion/instalacion-traspaso.md). El recorrido completo de integración del jueves permanece pendiente; la firma directa de Edge no sustituye la prueba del sitio consumidor en producción.
