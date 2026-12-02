# S3-T02 / SCRUM-44 — Donaciones

Implementación local de Pareja 3, 9 de octubre de 2026. Requiere las
migraciones 0034, 0036, 0037 del PR #11 y la nueva 0038. No se ha desplegado
en Cloud ni aplicado a la base local de trabajo. No acredita el cierre de
SCRUM-44: la carga/descarga de Alan y los recorridos Playwright integrados
siguen pendientes.

## Datos y concurrencia

`schemas.ts` es la validación compartida entre formulario, Actions y módulo.
Admite los cinco tipos y cuatro estados del catálogo sin transiciones
añadidas; normaliza vacíos a NULL y exige unidad con cantidad y moneda/método
con valor, también para cero. No convierte monedas.

`queries.ts` implementa listado de 20 filas con total, filtros, orden estable,
detalle, opciones globales de Programas y lectura de respaldos. Las consultas
usan el cliente de sesión y RLS de 0034. La búsqueda del donante escapa los
comodines y no construye expresiones `or` desde la URL. Los respaldos nunca
serializan `ruta_storage` hacia la interfaz.

`mutations.ts` deriva el país de la Organización receptora y recibe el autor
desde la sesión de la Action. La 0038 agrega `version`, reutiliza el trigger
`incrementar_version()` y refuerza los límites numéricos y la valorización.
Sus CHECK NOT VALID conservan antecedentes, pero se aplican a nuevas
escrituras. No reescribe RLS, auditoría ni tablas puente.

El UPDATE compara la versión leída y no reintenta conflictos. Una relectura
distingue edición concurrente de rechazo de permisos. La auditoría sigue en
el trigger de 0017, dentro de la misma transacción; las ediciones fallidas
no agregan un registro de auditoría.

Se puede corregir la Organización antes de asociar archivos. Si ya existen
respaldos o evidencias, se conserva su contexto: no se reubican binarios
desde Donaciones. La base bloquea la fila del padre al asociar un respaldo o
evidencia y rechaza el cambio de receptor con archivos. Estas funciones son
SECURITY INVOKER, con search_path vacío y sin EXECUTE público.

## Actions y pantallas

`src/actions/donaciones.ts`: crear, actualizar y asociarRespaldo. Solo valida
sesión/cuenta interna, recibe Zod y delega. El registro compartido incorpora
únicamente el import y la propiedad `donaciones`; Zamora puede integrarlos
sin reemplazar su índice. El menú incorpora una entrada que usa la matriz
existente de identidad del donante; José conserva el resto de su navegación.

Rutas: `/app/donaciones`, `/app/donaciones/nueva`,
`/app/donaciones/[id]` y `/app/donaciones/[id]/editar`.

Los listados muestran estados como texto, filtros, paginación, errores y
vacíos. El formulario tiene etiquetas asociadas, errores por campo, foco
en el primer error, controles táctiles y una columna en móvil. Mantiene
los datos después de un fallo de conexión y ofrece recargar al detectar
conflicto. Las páginas verifican rol interno antes de leer; la autorización
territorial permanece en RLS. La UI oculta edición donde no hay permiso.

## Contrato de respaldos para Alan y Salas

La tabla existente `donacion_respaldos` ya permite múltiples respaldos
inmutables. La nueva Action recibe **donacionId, evidenciaId y tipoRespaldo**,
nunca una ruta ni un autor suministrados por el navegador.

`respaldos.ts` comprueba que la evidencia corresponda a esa Donación,
sea privada, siga disponible y tenga la ruta canónica
`<pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>`. `storage.ts` usa
`storage.from('evidencias').info()` con la sesión para confirmar que el
objeto existe y coincide en tamaño y MIME, antes de insertar el respaldo.
No descarga binarios ni emite enlaces públicos o firmados. Un fallo impide
la asociación y no altera los datos, versión o estado de la Donación.

El detalle lista los respaldos y permite asociar evidencias privadas
existentes. No ofrece subida/descarga mientras `api/storage/sign.ts`
responda 501. Para completar RF56, Alan debe entregar firma y confirmación
de carga y acceso auditado. Se necesita mantener privadas las evidencias
usadas como respaldo también en sus operaciones posteriores; la validación
de Donaciones garantiza esa condición al asociar, y no modifica el contrato
de publicación ni las políticas Storage de Salas.

## Verificación reproducible

```powershell
npm run check
npm run test
npm run build
$env:FGE_RF103_TEST_DB = 'fge_rf103_clean'
node scripts/test-migracion-rf103.mjs
```

El último comando reconstruye solamente una copia cuyo nombre comienza
por `fge_rf103_`, aplica todas las migraciones, comprueba la actualización
0035, ejecuta pgTAP y repite la carga de volumen. Nunca usarlo sobre la base
de trabajo. `29_donaciones_integridad_concurrencia.sql` añade 31 comprobaciones
de referencias, límites, auditoría, contexto de archivos y compare-and-swap.
Las pruebas de mutaciones también ejercitan una carrera entre SELECT y
UPDATE, un rechazo silencioso de RLS y la ausencia de reintento automático.

Los componentes se verifican con jsdom: etiquetas, validación, recuperación
de red y conflicto. Esto no sustituye Playwright ni demuestra por sí solo
el recorrido de Storage en navegador.

Resultados locales: `npm run test` aprobó **347 pruebas en 50 archivos**;
`npm run check` terminó con **0 errores, 0 warnings y 7 hints preexistentes**
fuera de Donaciones; `npm run build` completó el empaquetado de Vercel.
La reconstrucción QA aprobó **346 comprobaciones pgTAP en 29 archivos**,
incluidas las 31 nuevas de Donaciones y la regresión de RLS/Storage existente.
La revisión SQL confirma que las dos funciones nuevas son invoker, tienen
search_path vacío y no conceden EXECUTE a anon/authenticated. El advisor de
la CLI no pudo conectarse: el contenedor local no expone el puerto 54322;
no se presenta esa revisión manual como una ejecución exitosa de advisors.
