# Revisión de PR #22 — Pareja 1

Revisor: Bastián Salas, Pareja 2. Jornada: 22 de octubre de 2026. Se aplica la rotación de revisión de `docs/fases.md` y la revisión adicional de seguridad. Se inspeccionó el [PR #22](https://github.com/Slevi9/Proyecto-Fundacion-01/pull/22), cabeza `28d7911a0bb93a0ef86a121b528c1054f3f56cfa`, contra `integracion/fase-5` en `61489e3071ce89d298758e63abac152007f0e3d2`.

**Resultado: requiere correcciones.** No se fusionó ni se emitió una aprobación. Este informe conserva la revisión local; no supone que se haya publicado un comentario en GitHub.

## Hallazgos

### P1 — La salida de error del respaldo revela la contraseña de PostgreSQL

En [scripts/respaldo-supabase.mjs:168](https://github.com/Slevi9/Proyecto-Fundacion-01/blob/28d7911a0bb93a0ef86a121b528c1054f3f56cfa/scripts/respaldo-supabase.mjs#L168), `ejecutar()` incorpora `argumentos.join(' ')` al error. `argumentosConexionDb()` incluye `--db-url` con `SUPABASE_DB_URL`; un fallo del comando termina imprimiendo las credenciales en la consola y en cualquier registro que capture esa salida. El stderr tampoco se sanea.

Se reprodujo ejecutando el cuerpo real de `ejecutar()` con `spawnSync` sustituido por un fallo y una URL con una contraseña ficticia: el marcador de contraseña aparece en `error.message`. No se utilizaron ni mostraron credenciales reales. Corresponde ocultar valores sensibles de argumentos y stderr, y agregar una prueba con marcadores ficticios que falle si llegan al error público.

### P1 — El procedimiento de respaldo aborta siempre contra Cloud

En [scripts/respaldo-supabase.mjs:476](https://github.com/Slevi9/Proyecto-Fundacion-01/blob/28d7911a0bb93a0ef86a121b528c1054f3f56cfa/scripts/respaldo-supabase.mjs#L476), `respaldarMetadatosMigracionesAuth()` lanza incondicionalmente cuando el modo es distinto de `local`. Aunque la interfaz admite `linked`, el recorrido Cloud no puede generar un respaldo completo y el manejo del error retira el destino parcial. El resultado local no cubre S5-T08 para la instalación Vercel/Supabase Cloud.

Corresponde implementar la obtención compatible de esos metadatos en Cloud y demostrar respaldo y restauración en un destino aislado, incluyendo archivos. La programación diaria también debe quedar acreditada antes de cerrar la tarea. No se ejecutó un respaldo remoto para confirmar una rama que aborta explícitamente por código.

### P2 — La descarga oficial usa filtros distintos de la previsualización

En [src/pages/app/reportes/index.astro:157](https://github.com/Slevi9/Proyecto-Fundacion-01/blob/28d7911a0bb93a0ef86a121b528c1054f3f56cfa/src/pages/app/reportes/index.astro#L157), el enlace copia la query original. La previsualización resuelve fechas predeterminadas y país activo, pero esos valores no llegan al exportador. Al abrir `/app/reportes` sin query, el enlace generado es `/app/reportes/exportar?` y devuelve HTTP 400, `FILTROS_INVALIDOS`, por fechas ausentes. Además, con `paisId=` la previsualización toma Chile del contexto mientras el exportador interpreta todos los países.

Se reprodujeron los casos con navegador real, sesión local y un Plan propio `Zz E2E`, retirado por borrado lógico al terminar. Corresponde construir el enlace con los filtros normalizados y acordar una sola interpretación del país vacío; la descarga debe representar exactamente la selección mostrada.

### P2 — El E2E busca un encabezado que la página no contiene

En [e2e/reportes.spec.ts:40](https://github.com/Slevi9/Proyecto-Fundacion-01/blob/28d7911a0bb93a0ef86a121b528c1054f3f56cfa/e2e/reportes.spec.ts#L40), el selector requiere un `h2` llamado «previsualización». Ese texto pertenece a otro elemento y el encabezado real tiene el título del reporte. El navegador devuelve cero coincidencias incluso con datos propios válidos. Los escenarios también dependen de que existan Planes dentro del intervalo fijo, sin preparar fixtures propios.

Corresponde seleccionar el encabezado accesible real y preparar/retirar datos propios por escenario. Las comprobaciones de PDF y auditoría deben verificar su contenido y registro, además de la descarga. La [ejecución de CI inspeccionada](https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/39876663325) mantiene Playwright fallido en escritorio y móvil; tipos/unitarias y pgTAP están aprobados.

## Comprobaciones y límites

- Se inspeccionaron las fuentes del PR en una copia descartable; no se editaron los archivos de Alan/Pablo.
- La migración 0050 y la prueba 38 se aplicaron únicamente al stack local aislado `FGE_S5_J22`: 507 aserciones pgTAP, 38 archivos, aprobadas. Cloud permanece en 0049.
- El ensayo de Reportes se ejecutó mediante Astro en el puerto local 4362 y Supabase en 55421. El enlace oficial devolvió 400 y el selector de encabezado tuvo cero coincidencias.
- La copia aislada produjo avisos de Vite para recursos cliente resueltos desde las dependencias de la raíz. Los hallazgos de descarga y encabezado se comprobaron sobre la respuesta SSR y la petición HTTP directa; el ensayo no se presenta como certificación de hidratación o estilos del PR.
- Los resultados locales no acreditan un envío real de correo, un respaldo Cloud ni una restauración institucional. El PR no debe considerarse listo por sus pruebas unitarias o por la existencia de scripts.
- Los artefactos temporales permanecen fuera del control de versiones, en `test-results/revision-pr22/`; no se incorporan contraseñas, sesiones, enlaces de acceso ni firmas al informe.
