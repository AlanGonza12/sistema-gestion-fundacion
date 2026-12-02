# S5-T01 / S5-T09 — Integración y ensayo Cloud del jueves

Responsable: Bastián Salas, Pareja 2. Jornada: jueves 22 de octubre de 2026, America/Santiago. Tareas: [SCRUM-67](https://proyecto-fge.atlassian.net/browse/SCRUM-67) y [SCRUM-75](https://proyecto-fge.atlassian.net/browse/SCRUM-75). La evidencia cubre el alcance integrado; las tareas y Gate 5 conservan sus pendientes.

## Versión y destinos

- Base: `integracion/fase-5` en `61489e3071ce89d298758e63abac152007f0e3d2`, con PR #20 y #21 integrados. La rama de Pareja 2 se actualizó por avance directo. El script `scripts/verificar-cloud.mjs` es una incorporación de esta jornada, todavía sin commit durante el ensayo.
- Supabase: `ncairbgkkyjtsuiknors`, región `sa-east-1`. Con autorización explícita del Product Owner se aplicaron `0048_acceso_invitados.sql` y `0049_consulta_avances_invitados.sql`. El historial llegó a 49 migraciones, sin reset ni seed de desarrollo.
- Vercel: preview `dpl_F9bU7r2z8DMy4nPWB5vGPtD3w2FF`, commit integrado exacto, región `iad1`: https://proyecto-fundacion-01-x2n3vdvjh-bastian-salas-projects.vercel.app.
- Se configuraron únicamente las tres variables públicas de Astro para previews de `integracion/fase-5`. El acceso de prueba usó un enlace temporal de ese despliegue, sin desactivar la protección general. Su secreto no forma parte de esta evidencia.
- La URL estable de producción conserva la versión de `main`. El ensayo de integración en preview no equivale a una publicación de estos handlers en producción.

## Preparación autorizada

Se identificó el ensayo con `a87f7978-e75f-4ec8-9e3d-3c1ba453333c`. Se prepararon tres cuentas ficticias de Coordinador —Chile, Argentina y Uruguay—, 50 Organizaciones, 300 Planes y 2.100 Acciones, con nombres `Zz E2E Jueves…`. El volumen supera las 2.000 Acciones de referencia. Los datos base de la demostración y el Administrador del equipo se conservaron.

Las altas de Organizaciones/Planes/Acciones se realizaron con los JWT de los Coordinadores y RLS. La clave privilegiada se limitó al script para cuentas, fixtures de cobertura/Invitado y retirada. Las pruebas de publicación usaron imágenes de un píxel y un PDF sintético; no contienen datos personales reales. Se insertó un marcador ficticio de contacto para detectar filtraciones.

Los intentos iniciales del arnés detectaron dos supuestos incorrectos del ensayo: reducir una cobertura vigente viola una restricción de negocio, y seleccionar el archivo antes del montaje de la isla pierde el evento. Se corrigieron los fixtures y la espera del navegador, manteniendo las reglas de la aplicación. Los reintentos reutilizaron las mismas tres cuentas y el mismo volumen; no se crearon lotes adicionales.

## Recorridos comprobados en Cloud

| Frontera | Comportamiento observado |
| --- | --- |
| Coordinador multipaís | Lee una Acción argentina; el UPDATE chileno sin cobertura devuelve cero filas. Se comprueba la cantidad afectada. |
| País/identificador manipulado | Insertar una Acción declarada chilena bajo un Plan argentino falla con 42501. |
| Cobertura territorial | Una cobertura que termina hoy permite editar. Una cobertura vencida vuelve a denegar. La escritura en el país principal se conserva. |
| Visitante directo | REST de Acciones sin sesión devuelve cero filas. |
| Publicación dinámica | El handler Vercel devuelve DTO mínimo, sin el marcador privado, y `Cache-Control: no-store`. |
| Firma y archivo | Vercel → Edge → SQL → Storage devuelve una firma con `exp - iat = 300`; el archivo responde HTTP 200. |
| Retirada sin rebuild | Quitar la marca publicable a una imagen y revocar el consentimiento de otra las excluye del listado. Las nuevas firmas devuelven 404 en ambos casos. |
| Login del personal | El formulario real de Vercel inicia sesión con cookie httpOnly/Secure y abre `/app`. |
| Subida y persistencia | La interfaz sube un PDF sintético desde el selector de archivos y muestra la Evidencia persistida en Supabase Cloud. |
| Invitado | El enlace de un uso se consume por el formulario real; se emite una cookie opaca httpOnly/Secure con alcance `/invitado`. HTML y RPC de Organizaciones excluyen el marcador de contacto/dirección. |
| Categoría restringida | El RPC directo de Invitado rechaza `acciones` con 22023. Consulta objetivos y avance de Planes, sin desglose operativo. |
| Revocación de sesión | La retirada del acceso ficticio invalida el RPC con 42501; recargar la página redirige a la entrada de Invitado. |

El fixture de Invitado se preparó como solicitud aprobada/emisión enviada para comprobar consumo, consulta y revocación. **No se envió un correo real ni se certifica su entrega.** La acción administrativa de aprobación, el proveedor de correo y la recuperación de contraseña conservan su ensayo específico pendiente. Tampoco se inició sesión como el Administrador compartido: la matriz de ese rol se comprobó localmente en pgTAP y Vitest.

Una firma emitida antes de la retirada puede servir hasta vencer. Se inspeccionó su duración y se descargó el archivo; no se afirma revocación retroactiva ni se esperaron cinco minutos para demostrar su expiración física.

## Regresión local de la versión integrada

Stack descartable `FGE_S5_J22`, API `127.0.0.1:55421`, PostgreSQL 17; Astro local en 4363. Windows 11, Node.js 24.11.1, Supabase CLI 2.121.0, Vitest 4.1.11 y Playwright 1.62.1. No se modificó `.env` ni la configuración local original.

| Comprobación | Resultado |
| --- | --- |
| pgTAP de las 49 migraciones integradas | 499 aserciones, 37 archivos, aprobadas. |
| Vitest focalizado: visibilidad, publicaciones, Invitados y permisos | 206 pruebas, 11 archivos, aprobadas. |
| Vitest completo | 758 pruebas, 82 archivos, aprobadas. |
| Playwright completo, `E2E_AUTH=1`, dos workers, escritorio/móvil | 115 aprobadas, 9 omitidas, sin fallos. Cuatro omisiones pertenecen al flujo de correo condicionado por `E2E_INVITADOS`; las demás son selecciones de viewport definidas en los specs. |
| `npm run check` | 0 errores, 0 warnings, 8 hints preexistentes. |
| `npm run build` | Completo, adaptador Vercel. |
| `node --check scripts/verificar-cloud.mjs` | Correcto. |

El primer intento de Vitest completo quedó bloqueado por EPERM de la caché temporal del sandbox y no ejecutó pruebas. Se repitió fuera de ese aislamiento y aprobó. Las pruebas de Reportes del PR #22 se revisaron por separado: sus 0050/prueba 38 llegaron a 507 aserciones locales, pero el PR conserva defectos documentados en [revision-pr22-salas.md](revision-pr22-salas.md). No se aplicó 0050 en Cloud ni se fusionó ese PR.

La corrida inicial de 499 aserciones usó las 49 migraciones integradas. Después se añadió 0050 únicamente al stack descartable para la revisión del PR; Playwright local se ejecutó sobre ese esquema ampliado. El recorrido Cloud usa exclusivamente las 49 migraciones publicadas. También se probaron tres guardas previas a escritura del arnés: falta de confirmación/claves, URL ajena y cantidad de muestras inválida, con valores ficticios y sin red.

## Medición y retirada

La corrida de rendimiento y su retirada se registran en [rnf15-cloud.md](rnf15-cloud.md), con [700 muestras](rnf15-cloud-muestras.json). Las muestras HTTP incluyen red desde el equipo y se distinguen de los logs de ejecución del proveedor. Los permisos cumplen con p95 de 91,3–102,0 ms; el login alcanza 990,7 ms y **RNF15 Cloud no queda aprobado**. El agregado complementario de ejecución de Edge también supera 500 ms.

El arnés conserva un manifiesto privado de identificadores en `test-results/cloud/<ensayo>/fixtures.json`. Se retiraron lógicamente Evidencias, Acciones, Planes y Organizaciones propios, se revocaron coberturas y accesos de Invitado y se desactivaron/bloquearon únicamente las tres cuentas ficticias. La consulta independiente confirmó 2 Organizaciones, 3 Planes, 9 Acciones y 2 perfiles activos, iguales al estado previo; cero fixtures activos y cero coberturas/accesos propios sin revocar. No se borraron auditoría, archivos ni catálogos base.

La corrida conservó un aviso de limpieza por actualizar una cobertura ya revocada. La retirada estaba completa; se corrigió el arnés para no reescribir esas fechas y la repetición filtrada afectó cero filas, sin error. Se revocó además el acceso temporal del preview y se detuvo/retiró el stack local descartable. La evidencia de rendimiento mantiene el aviso original y la comprobación posterior, sin ocultar el código de salida 1 del ensayo.

## Integración y pendientes por titular

- Se actualizó [contratos-visibilidad.md](../tecnica/contratos-visibilidad.md) al comportamiento integrado: Invitado usa sesión opaca y no consulta detalle de Acciones. El contrato anterior todavía describía acceso a esa categoría.
- José integra sitio público y PWA; quedan por verificar sus consumidores y exclusión de caché. El handler y la descarga Cloud no certifican todavía esa interfaz.
- Alan/Pablo corrigen el PR #22 antes de integrar Reportes/respaldo. La existencia de scripts locales no acredita continuidad Cloud ni restauración.
- Zamora integra cotizaciones/auditoría; no se declara ensayado un módulo que no forma parte del commit usado.
- Diego recibe la evidencia de seguridad/rendimiento para su consolidación. No se editaron sus módulos ni su guía.
- S5-T01 conserva recuperación, revisión de credenciales/artefactos, respaldo/restauración, carga institucional y receptor FGE/TDT. S5-T09 conserva la verificación de los módulos pendientes. Gate 5 permanece abierto.
