# Integración continua y despliegue

## Verificaciones por cambio

El workflow `.github/workflows/verificacion.yml` se ejecuta en cada push y pull request, y admite ejecución manual. Ejecuta:

1. Tipos con Astro, pruebas Vitest y build de Vercel.
2. Reconstrucción de Supabase local desde las migraciones y el seed, seguida de pgTAP.
3. Playwright en escritorio y móvil, con `E2E_AUTH=1`, dos workers y un Supabase local independiente. El job usa `TZ=America/Santiago` porque los fixtures de actas corresponden a Chile. Esto evita depender del día UTC del runner; no reemplaza las pruebas de zonas horarias distintas.
4. Despliegue en Vercel Production únicamente para pushes a `main`, después de aprobar los tres trabajos anteriores.

Los trabajos de pruebas usan bases descartables en los runners; no usan credenciales ni datos de Cloud. El workflow no aplica migraciones a Cloud. Cuando un cambio las incluya, el encargado de producción debe revisar y ejecutar `supabase db push --dry-run` y `supabase db push` sobre el proyecto correcto antes de publicar la aplicación que las necesita. Las Edge Functions también requieren publicación explícita.

El archivo `vercel.json` desactiva los despliegues automáticos de la integración Git para que no publiquen antes de las verificaciones. La CLI del workflow conserva la capacidad de desplegar. Esta configuración entra en vigor cuando se publique el archivo; los despliegues manuales desde Vercel siguen siendo posibles.

## Configuración de GitHub

En Settings → Secrets and variables → Actions se configura:

| Secret | Uso |
| --- | --- |
| `SUPABASE_PUBLIC_KEY` | Clave pública `anon` o publishable del proyecto Fundación; consulta programada. Ya se configuró el 19 de octubre de 2026. |
| `VERCEL_TOKEN` | Token creado por el titular de Vercel, con acceso al equipo del proyecto. Debe guardarse directamente en GitHub, sin enviarlo al chat ni incluirlo en archivos. |

El job de producción utiliza el environment `production`. Puede alojarse `VERCEL_TOKEN` en ese environment o como secret del repositorio. Se recomienda restringir el environment a `main`; los requisitos de aprobación y las reglas de protección disponibles dependen del plan del repositorio privado. Los checks que deben exigirse para integrar son `Tipos, build y pruebas unitarias`, `Migraciones y pgTAP` y `Playwright escritorio y móvil`.

Los identificadores de equipo/proyecto de Vercel y la URL de Supabase están fijados al proyecto Fundación. No son credenciales. Las variables de producción de Astro siguen administradas en Vercel y se descargan únicamente en el job de despliegue. Los tokens no se exponen a pull requests ni a los jobs de pruebas.

Se fijaron las acciones por SHA y las CLI por versión: Supabase `2.121.0`, Vercel `64.7.0`, Node.js `24.15.0`. Las actualizaciones deben revisarse expresamente.

## Actividad programada de Supabase

`.github/workflows/supabase-actividad.yml` ejecuta `scripts/comprobar-supabase.mjs` cada seis horas, al minuto 23, según UTC; también admite ejecución manual. Realiza una consulta `GET /rest/v1/paises?select=id&limit=1`, con clave pública, respetando RLS. Acepta una lista vacía, no registra datos, no modifica filas y falla ante errores HTTP o una respuesta inesperada. No usa `service_role`, cuentas de usuario ni nuevas políticas.

El schedule solo funciona cuando el workflow existe en la rama predeterminada (`main`). GitHub puede retrasar las ejecuciones programadas; no constituye un servicio con disponibilidad garantizada. El cron genera actividad, pero no garantiza que Supabase Free nunca pause el proyecto: Supabase evalúa si la actividad de la semana resulta suficiente. El plan de pago excluye la pausa por inactividad.

Referencia: [pausas de Supabase](https://supabase.com/docs/guides/platform/free-project-pausing), [configuración Git de Vercel](https://vercel.com/docs/project-configuration/git-configuration).

## Estado de validación inicial

El 19 de octubre de 2026 se validaron el parseo YAML de ambos workflows y la sintaxis JavaScript del script. La consulta mínima se ejecutó contra Cloud y finalizó correctamente. El CI completo y el despliegue desde Actions quedan pendientes de publicar estos archivos y configurar `VERCEL_TOKEN`; no se presentan como checks aprobados hasta contar con la ejecución real en GitHub.

## Activación comprobada

El PR [#19](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/19) publicó los archivos en `main`; `SUPABASE_PUBLIC_KEY` y `VERCEL_TOKEN` quedaron configurados. La [ejecución de producción](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39352810557) terminó con los cuatro trabajos aprobados y la [consulta mínima](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39352811128) también aprobó. La inspección del 20 de octubre confirmó ejecuciones programadas posteriores aprobadas. Estos resultados sustituyen el estado pendiente de la validación inicial anterior.

La primera corrida de Playwright detectó una dependencia del día UTC en los fixtures de actas de Chile; el job fija `TZ=America/Santiago`. Una prueba de navegación necesitó un reintento en el PR antes de la ejecución de producción. No se excluyeron pruebas para aprobar el pipeline.
