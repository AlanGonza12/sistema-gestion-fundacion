# Configuración y accesos de entrega

Inventario de nombres y finalidad del código revisado al 6 de noviembre de 2026. Los titulares reponen los valores en los gestores del destino. La referencia de cada secreto custodiado, su propietario, fecha y verificación se registran en el acta o registro institucional protegido.

## Aplicación actual

| Nombre | Clasificación y ubicación | Finalidad y destino de migración |
| --- | --- | --- |
| `PUBLIC_SUPABASE_URL` | URL pública en aplicación | Raíz del backend actual. TDT adapta clientes y endpoints al nuevo backend. |
| `PUBLIC_SUPABASE_ANON_KEY` | Clave pública, autorizada por RLS | Cliente anónimo y clientes del servidor asociados a la sesión. Validar el modelo equivalente de API. |
| `PUBLIC_SITE_URL` | URL pública en aplicación | Dominio canónico, enlaces de Invitado y redirección de recuperación. Reponer con la URL institucional HTTPS. |
| `RESEND_API_KEY` | Secreto de servidor | Envío transaccional. Titular repone una clave de la cuenta acordada. |
| `EMAIL_FROM` | Configuración del servidor | Remitente autorizado de Resend. Verificar dominio y DNS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Secreto privilegiado para scripts y Edge | Operaciones autorizadas de administración técnica. Existe un helper en `src/lib/supabase/admin.ts`; el dossier registra que no se encontraron consumidores. Revisar de nuevo antes del empaquetado final. |
| `COTIZACIONES_DESTINATARIOS` | Configuración de servidor | Mapa JSON de código de país a correo destinatario para avisos de cotización. Se utiliza junto con `RESEND_API_KEY` y `EMAIL_FROM`. El acuse al solicitante usa su correo registrado y no depende de ese mapa. Si falta la configuración o falla un envío, la solicitud permanece registrada en la bandeja. |

Los prefijos públicos se usan exclusivamente para parámetros publicables. Sesiones, claves privilegiadas y secretos de correo se custodian en servidor.

## Edge Functions actuales

- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_ANON_KEY` son necesarios en `auth-login` y `firmar-documento`.
- `publicar-multimedia` responde HTTP 410 sin leer variables, crear clientes ni usar credenciales. Su configuración es `verify_jwt=false` para devolver esa respuesta pública.
- Los equivalentes de permisos de AWS se definirán junto con cada servicio de destino.

## GitHub Actions actuales

| Workflow | Nombres | Ubicación |
| --- | --- | --- |
| `verificacion.yml` | `VERCEL_TOKEN` | Secret del entorno `production`. |
| `verificacion.yml` | `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | IDs fijados en el YAML. Cambiar publicación cuando TDT adopte AWS. |
| `respaldo-diario.yml` | `SUPABASE_DB_URL`, `SUPABASE_ACCESS_TOKEN`, `BACKUP_ENCRYPTION_KEY` | Secrets de Actions. La URL PostgreSQL incluye credenciales. |
| `respaldo-diario.yml` | `SUPABASE_PROJECT_REF`, `BACKUP_RETENTION_DAYS` | Variables de Actions. Destino y plazo de retención. |
| `supabase-actividad.yml` | `SUPABASE_PUBLIC_KEY` | Secret consumido como clave pública por el chequeo de actividad. La URL de la demo está fijada en el YAML. |

El respaldo usa internamente `SUPABASE_BACKUP_MODE` y `SUPABASE_BACKUP_DIR`. La contraseña PostgreSQL se obtiene de `SUPABASE_DB_URL` dentro del proceso cuando corresponde.

La restauración aislada acepta `SUPABASE_RESTORE_IMAGE`, `SUPABASE_SOURCE_DB_CONTAINER` y `SUPABASE_RESTORE_KEEP_CONTAINER`. Sus requisitos se explican en [respaldos](../operacion/respaldos-recuperacion.md). Los parámetros `FGE_BENCH_*`, `FGE_CLOUD_*` y los de fixtures pertenecen a ensayos, con documentación en sus scripts y evidencias.

## Parámetros que deben quedar definidos fuera del código

| Parámetro | Decisión pendiente de Fundación/TDT |
| --- | --- |
| Titularidad | Organización GitHub, cuenta AWS y administradores de Resend, DNS y dominio. |
| Identidad | Proveedor, correspondencia con perfiles, administrador inicial, recuperación, roles y contexto de base. |
| Dominios | URL canónica, redirección de recuperación actual `/restablecer-password/nueva`, orígenes CORS y proxy HTTPS. |
| Almacenamiento | Buckets/contenedores, región, permisos, tamaños, MIME, firmas, cifrado y ciclo de vida. |
| Continuidad | Frecuencia y retención de copias, RPO y RTO acordados, restauración y alertas. |
| Operación | Monitoreo, responsables, presupuesto, canal de incidentes y ventana de despliegue. |

## Entrega de accesos

1. El referente técnico de Fundación/TDT confirma las cuentas institucionales receptoras y los permisos requeridos.
2. Los titulares conceden acceso nominal al repositorio y servicios que se acuerde traspasar. La continuidad de la demo se coordina por separado.
3. Cada titular configura secretos nuevos o transfiere su custodia mediante el gestor y canal institucional acordados. Para respaldos conservados se debe identificar también la clave capaz de abrir cada copia.
4. El receptor demuestra acceso, compilación, envío de prueba y recuperación en los entornos correspondientes. Registrar verificación y responsable.
5. Al formalizar el traspaso, revisar permisos del equipo y el tratamiento de sus accesos temporales de acompañamiento.

El archivo de entrega excluye `.env` con valores, sesiones, contraseñas de cuentas de prueba, tokens y enlaces de acceso. La clave de un respaldo debe estar custodiada fuera del repositorio y verificarse por el titular.
