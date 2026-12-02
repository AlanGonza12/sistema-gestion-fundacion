# S5-T08 - Evidencia de respaldo y restauración local

Fecha: 25 de octubre de 2026.

## Objetivo
Comprobar que un respaldo local de Supabase puede
verificarse y restaurarse en una base de datos aislada.

## Respaldo
- Resultado: completado correctamente.
- Duración de generación: 31,71 segundos.
- Nueve archivos SQL verificados.
- Integridad del manifiesto: correcta.
- Buckets: evidencias, legal y programas.
- Objetos de Storage: 0.

## Restauración
- Resultado: completada correctamente.
- Destino: contenedor PostgreSQL temporal sin red.
- Contenedor: fge-restore-test-1792950072276.
- Base de datos principal: no modificada.

## Comparación de datos
- 65 tablas comparadas por cantidad de registros.
- Diferencias de recuentos: ninguna.
- Usuarios Auth: 5 en ambas bases.
- Migraciones Auth: 82 registros.
- Migraciones Storage: 75 registros.
- Contenido de ambas tablas de migraciones: idéntico.
- Buckets Storage: 3 en ambas bases.
- Objetos Storage: 0 en ambas bases.

## Pruebas del proyecto
- 804 pruebas unitarias aprobadas.
- Astro/TypeScript: 0 errores.
- Compilación de producción: correcta.

## Limitaciones
Esta evidencia corresponde exclusivamente al entorno local.
La coincidencia de recuentos no demuestra igualdad de
contenido de todas las tablas.

No se ha probado la recuperación de archivos reales de Storage,
porque los tres buckets estaban vacíos.

Pendiente: respaldo cifrado Cloud, restauración en entorno
Cloud aislado, comprobación funcional de permisos y archivos,
y medición del tiempo total de recuperación (RTO).
