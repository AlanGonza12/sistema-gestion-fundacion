# Dossier técnico

## Referencia de entrega al 6 de noviembre de 2026

Versión de código publicada `d3e9171dd5ae1f147537b5edb2769097081009d3`, [PR 33](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/33), con [CI y despliegue aprobados](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/42272027915). El [índice de entrega](../entrega-aws/README.md) fija el contenido y los pendientes de preparación para el referente técnico de Fundación/TDT.

Fundación/TDT confirmó destino definitivo AWS y asume selección de servicios, adaptación, migración y despliegue. El equipo universitario entrega las fuentes, documentos y explicación técnica y acompaña consultas puntuales. El [mapa de servicios](../entrega-aws/servicios-y-migracion.md) incorpora el diagrama, las tres Edge Functions y las dependencias de RLS, RPC, Auth, Storage y PostgREST. El [inventario de configuración](../entrega-aws/configuracion-y-accesos.md) registra los nombres de variables y secretos por consumidor.

El modelo Organización–Plan–Programa, RF103 y las migraciones hasta 0060 corresponden a las fuentes de esta candidata. 0060 retira privilegios anónimos de cifras y multimedia; las tres rutas Astro correspondientes y `publicar-multimedia` responden HTTP 410. Se conservan catálogo institucional, acceso interno autorizado, consentimientos y firma privada auditada. Gate 6 se cerró con las decisiones del expediente. La recuperación Cloud del 3 de noviembre aprobó en 49 min 20 s y la corrección del restaurador está publicada. El [paquete de estructura y datos base](../../entrega/base-inicial/README.md) conserva su referencia ensayada hasta 0059 e incorpora la actualización incremental 0060 para esta versión. La recepción institucional, el administrador y la adaptación/pruebas AWS continúan en preparación por sus responsables. El catálogo comercial, carrito, formulario de cotización y bandeja interna forman parte de la entrega. La configuración de correo y los productos operativos se validan en el entorno de destino.

## Antecedentes de la candidata de Fase 6

Actualización: 3 de noviembre de 2026. Consolidación: Salas. Destinatarios: Fundación Gestionar Esperanzas y TDT Media Tech. Candidata publicada: `0490a869fa145f007fa2d2080d7dc97c0a025747`, PR #30, con CI aprobado y Vercel READY. Véase [publicación F6](../evidencias/publicacion-fase-6-2026-11-02.md). Esta actualización no acredita recepción institucional ni cierre de Gate 6. Las secciones fechadas de Fase 5 conservan su alcance histórico.

## Arquitectura implementada

Monolito modular con Astro SSR e islas React. `src/actions/` y `src/pages/api/` adaptan peticiones; `src/modules/` valida y consulta; PostgreSQL y Storage aplican RLS. La sesión se resuelve en servidor con cookies httpOnly. El cliente del navegador usa la clave pública; las operaciones que requieren identidad pasan por servidor. Debe verificarse expresamente que el recorrido de recuperación respete el mismo modelo.

El adaptador HTTP compartido de visibilidad se ubica en `src/lib/visibilidad-http.ts`; los DTO y la matriz permanecen en `src/modules/visibilidad/`, sin dependencia de HTTP. Cada dueño integra el contrato en sus módulos. La entrega del martes no implica que todos los endpoints ya lo estén consumiendo.

## Versiones del lockfile inspeccionado

| Dependencia | Versión |
| --- | --- |
| Astro / adaptador Vercel | 7.4.2 / 11.0.8 |
| React | 19.2.8 |
| Tailwind CSS | 4.3.3 |
| TypeScript | 6.0.3 |
| Zod | 4.6.7 |
| supabase-js / SSR | 2.112.4 / 0.12.5 |

El lockfile es la referencia para las restantes dependencias. Las CLI del CI son Supabase 2.121.0 y Vercel 64.7.0; Node.js del runner es 24.15.0. `npm ci` instala sin regenerar el lockfile. La compilación usa `npm run build`, `output: 'server'` y el adaptador configurado en `astro.config.mjs`.

## Servicios y dependencias reales

Las referencias Cloud de esta tabla conservan sus fechas y versiones. La migración 0060 y el reemplazo de la función retirada requieren su publicación coordinada en el destino.

| Servicio | Uso comprobado y ubicación | Estado |
| --- | --- | --- |
| PostgreSQL / PostgREST | Esquema, consultas por dominio, RLS, triggers, restricciones, funciones y RPC; `supabase/migrations/`, `src/modules/` | La candidata añade 0060. Historial Cloud hasta 0059 comprobado el 2 de noviembre; no se afirma aplicación Cloud de 0060. 0052 se aplicó sin su bloque demo y 0053 se registró como carga omitida; no ejecutar el lote histórico literalmente. |
| Supabase Auth | `src/modules/auth/session.ts`, `contexto-peticion.ts`, `src/middleware.ts` | Login y cookie httpOnly/Secure cuentan con ensayo Cloud; recuperación completa confirmada el 27 de octubre. No se atribuye esa prueba histórica a una repetición en F6. |
| Edge Function `auth-login` | `supabase/functions/auth-login/index.ts`; invocada por el servidor Astro antes de establecer sesión | Publicada; valida credenciales/perfil y registra intentos. |
| Edge Function `firmar-documento` | `supabase/functions/firmar-documento/`; consumidores `src/lib/storage-privado.ts`, Evidencias y legal | Publicada el 2 de noviembre. Valida Auth y ejecuta RPC con JWT del solicitante antes de firmar mediante credencial de servicio en Edge; TTL Evidencias 300 s y legal 60 s. 0059 impide firma directa autenticada que omita auditoría. |
| Edge Function `publicar-multimedia` — retirada en la candidata | `supabase/functions/publicar-multimedia/` | HTTP 410 para todos los métodos, sin credenciales, RPC, acceso a Storage ni nuevas firmas. Su reemplazo en Cloud requiere una operación de despliegue separada y autorizada. |
| RPC de acceso | `perfil_actual`, `puede_escribir_pais`, `paises_operables` y otras funciones en SQL | Contexto real consultado; lectura multipaís y escritura por país/cobertura. |
| RPC de archivos | `preparar_acceso_evidencia` y `preparar_descarga_documento_legal` | Autorización y auditoría previas a la firma; listados no auditan accesos a binarios. |
| Storage | `evidencias` y `legal` privados, `programas` público; módulos de evidencias, legal, donaciones y programas | Subida de Evidencia por interfaz y firma/descarga pública Cloud comprobadas. No acredita todos los recorridos del bucket legal. |
| Vercel | Astro SSR, Actions, endpoints y assets estáticos | Antecedente de publicación F6: commit 0490a86, despliegue dpl_Bxyu4JA1oPib7vPuUyCFYHhVEwV7 READY en `https://proyecto-fundacion-01.vercel.app`. La publicación se ejecuta por GitHub Actions al integrar en main; el despliegue automático por Git de Vercel se deshabilitó. No se atribuye ese despliegue a esta candidata. |
| GitHub Actions | Verificación, despliegue tras checks y consulta de actividad cada seis horas | Comprobado mediante ejecuciones enlazadas en la evidencia de despliegue. |
| Resend / correo | `src/modules/invitados/correo.ts` envía enlaces de acceso con clave de idempotencia | Recepción de Invitado comprobada el 24 de octubre; llegó a Spam y el enlace funcionó. Envíos limitados al destinatario autorizado de Resend mientras no exista dominio verificado. Recuperación de contraseña usa Auth, con ensayo histórico separado del 27 de octubre. |
| Realtime | Sin consumidores `channel()` encontrados en `src` | No se declara como servicio requerido por el comportamiento actual. |

## Modelo y seguridad

Las migraciones aplicadas incluyen Organización ← Plan → Programa, línea de Acción opcional de RF103 y retirada de las asociaciones puente en 0044. La 0045 agrega índices de rendimiento. El dossier describe el esquema implementado, aunque otros documentos históricos todavía expliquen una adaptación como pendiente. Alan aporta la revisión consolidada de `docs/tecnica/esquema-base-datos.md`.

RLS es la autorización real. El país de consulta no concede escritura. El rol se obtiene del perfil activo de la petición; los JWT o metadatos editables no sustituyen esa consulta. La auditoría la generan triggers y las operaciones de acceso previstas; no se inserta desde el navegador.

La serialización por lista de campos complementa RLS: [contratos-visibilidad.md](contratos-visibilidad.md). Rechaza categorías no autorizadas antes de consultar y elimina campos desconocidos, incluso anidados. El endpoint público institucional continúa con proyección explícita y cliente anónimo independiente de la sesión. Cifras y multimedia dejaron de ofrecerse en la candidata por decisión de Diego del 5 de noviembre: rutas Astro/Edge 410 sin caché y privilegios anónimos revocados en 0060. Las migraciones 0046/0047 y el ensayo Cloud del 21–22 de octubre se conservan como antecedentes; no habilitan el antiguo servicio público. Revocar consentimiento sigue conservando la declaración y requiere autorización territorial.

Las migraciones 0048/0049 incorporan acceso de Invitados: sesión opaca de un uso inicial, sin usuario Auth externo, consulta proyectada de Organizaciones y objetivos/avance de Planes. El detalle de Acciones permanece restringido. El ensayo Cloud comprobó cookie httpOnly/Secure, exclusión de marcadores personales, rechazo directo de Acciones y revocación de sesión; no reemplaza el ensayo de envío real por Resend. La [evidencia de integración](../evidencias/s5-t09-integracion-cloud.md) identifica versión, datos ficticios y límites.

Existe un helper privilegiado en `src/lib/supabase/admin.ts`, pero la búsqueda no encontró imports desde consumidores de `src`. La política del proyecto limita las credenciales privilegiadas a scripts autorizados y Edge Functions. La integración de Vercel agregó variables privilegiadas; su presencia requiere revisión y no permite afirmar que se expongan al cliente. Tampoco basta una búsqueda en fuentes para certificar el build: la inspección de artefactos/respuestas permanece pendiente.

## Archivos

La subida es directa con URL firmada; el navegador comprime imágenes/video y el servidor valida el origen, ruta y autorización. PDF máximo 10 MB, con validación de cabecera. El formato de Evidencias es `<pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>`.

Las URLs de descarga **privada** de Evidencias duran 300 segundos y las legales 60 segundos, tras autorización y auditoría. El sitio público ya no entrega firmas ni multimedia; sus rutas retiradas usan `no-store` y no se almacenan en la PWA. Una URL pública emitida por una versión anterior puede servir hasta vencer; la retirada no promete invalidación retroactiva instantánea.

## Instalación, operación y continuidad

La guía operativa es [instalacion-traspaso.md](../operacion/instalacion-traspaso.md). Los valores de las credenciales no se incorporan al dossier. Desarrollo, CI, demostración y entrega institucional tienen propósitos distintos. No se ejecuta el seed de desarrollo ni se usa reset contra Cloud.

Los resultados de Gate 4 son locales. La repetición de login y permisos en Cloud se registra por separado en [rnf15-cloud.md](../evidencias/rnf15-cloud.md), incluyendo muestras, red y ejecución del proveedor. No acredita todavía navegación/PDF con todos los módulos ni continuidad/recuperación. Un plan gratuito y una consulta programada no prueban RNF35. La entrega debe identificar límites y condiciones reales de servicio, sin atribuir al proveedor garantías que no se hayan contratado/verificado.

El ensayo Cloud del jueves deja permisos con p95 de 91,3–102,0 ms y login con p95 de 990,7 ms. RNF15 Cloud no se aprueba; los logs de ejecución de Edge también superan el objetivo. Se conserva la incidencia para diagnóstico con el titular de autenticación, sin retirar controles ni excluir muestras lentas. Los fixtures activos quedaron retirados y las tres cuentas ficticias bloqueadas; los registros previos de demostración se conservaron.

Pablo aporta el respaldo de base **y archivos**, automatización diaria y restauración en un destino aislado dentro de cuatro horas. La existencia de migraciones no respalda los datos ni los objetos. La revisión de ese ensayo se incorpora antes de cerrar S5-T01/S5-T08; no se declara aquí como realizada.

El workflow de respaldo diario está en `main`: genera/verifica el respaldo integral y conserva un `.tar.gz.gpg` cifrado mediante `BACKUP_ENCRYPTION_KEY` en GitHub Actions. Hubo ejecuciones diarias aprobadas del 28 de octubre al 1 de noviembre y un fallo de token el 2. El custodio actualizó token y clave el 3; el run 41573723999 aprobó y su copia fue descifrada y recuperada funcionalmente en un destino local separado en 49 min 20 s. Se verificaron Auth, Plan, once archivos, UI, permisos y 78 aserciones pgTAP. El restaurador necesitó neutralizar defaults adicionales del destino; esa corrección está local, pendiente de revisión/publicación. La [evidencia completa](../evidencias/respaldo-cloud-fase-6-2026-11-03.md) delimita el RTO y la recepción aún pendiente por FGE/TDT. Las copias anteriores necesitan su clave original.

## Traspaso y migración posterior

FGE/TDT deben designar al receptor y comprobar titularidad, recuperación y operación de Vercel, Supabase y la cuenta de Administrador. La cuenta compartida de demo no es una cuenta institucional entregada. Se inventarían también registros y objetos a conservar o retirar antes de la carga inicial mediante formularios.

La migración posterior a infraestructura propia AWS es responsabilidad de TDT/Fundación después de esta entrega. TDT deberá evaluar sustitución/portabilidad de Auth, sesión, Storage, URLs firmadas, PostgREST/RPC y Edge Functions, además de PostgreSQL y ejecución SSR. El equipo no promete una equivalencia de servicios AWS ni una fecha de esa migración.

## Evidencias y pendientes

- [Despliegue inicial y contraste con Jira](../evidencias/despliegue-cloud-inicial.md).
- [Plan de trabajo de Salas](../evidencias/plan-fase-5-salas.md).
- [Pruebas de contratos del martes](../evidencias/s5-t09-contratos.md).
- [Endpoints, firmas y revocación del miércoles](../evidencias/s5-t09-publicaciones.md).
- [Integración y recorridos Cloud del jueves](../evidencias/s5-t09-integracion-cloud.md).
- [Rendimiento Cloud](../evidencias/rnf15-cloud.md).
- [Revisión del PR #22](../evidencias/revision-pr22-salas.md): respaldo Cloud y Reportes requieren correcciones.
- [Preparación, continuidad y traspaso del viernes](../evidencias/s5-t01-cierre-documental.md): tres E2E de formularios aprobados, retirada local verificada y matriz de recepción pendiente.
- [Revisión de pantallas de José](../evidencias/revision-jose-pantallas.md): pruebas de años/viewports, incidente de claves y guía de arranque local.
- [Publicación F6](../evidencias/publicacion-fase-6-2026-11-02.md) y [ensayo Android](../evidencias/android-fase-6-2026-11-03.md).
- Estado final de QA: RNF18 reportado en 4G (JPG 132 KB, 2,94 s, completo sin duplicados); [login Cloud final](../evidencias/rnf15-cloud-fase6-final.md), 100/100 válidos y p95 909,02 ms frente a 500 ms, desviación aceptada expresamente por Bastián. Versiones exigidas/Safari omitidos por falta de equipos por instrucción del usuario, sin inventar ensayos. [Revisión técnica independiente](../evidencias/revision-independiente-cierre-gate-6.md) completada con un hallazgo de estilo corregido y verificado, sin defectos bloqueantes confirmados.
- Pendientes de consolidación: publicar las correcciones autorizadamente y registrar decisión formal/cuentas/recepción institucional. No se atribuye la revisión por agente a una firma humana de P3 o PO/SM. Los ensayos históricos de correo y recuperación conservan su fecha y alcance. El catálogo, el registro de solicitudes y el correo conservan la evidencia y los pendientes de integración documentados en S5-T03.
