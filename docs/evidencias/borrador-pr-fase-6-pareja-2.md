# Borrador de PR de Pareja 2 — Fase 6

**Título:** fix(seguridad): exigir firma auditada de documentos privados

**Origen propuesto:** `codex/fase-6-jueves-viernes` (actualmente solo local).
**Destino:** `integracion/fase-6` (`c98bba8`).
**Revisión:** Pareja 3; sin autoaprobación. No se ha abierto el PR.

## Descripción preparada

Un Coordinador podía obtener una URL directamente en Storage sin pasar por el RPC que registra el acceso. La migración 0059 restringe las lecturas de binarios y firmas directas de los buckets evidencias/legal. La aplicación solicita ahora una Edge Function que valida Auth, ejecuta el RPC auditado con el JWT real y firma únicamente la ruta autorizada. Se conservan los TTL de evidencias (300 s) y legal (60 s), la carga directa, los metadatos y la limpieza territorial.

Se incorporan las pruebas y evidencias pendientes del miércoles y los casos de cobertura concedida/revocada, UPDATE de cero filas, identificadores manipulados y descargas auditadas. La aserción de autorización reconoce el nuevo Inicio integrado. La revisión de P1 se adjunta sin publicar comentarios externos.

Validación local: 1.001 unitarias, 568 aserciones pgTAP y 16 E2E focales, sin reintentos. Retirar la política hace fallar ocho aserciones de regresión. Tipos y build verificados con la configuración Astro original. Los fixtures activos se comprobaron en cero. Evidencia completa: `docs/evidencias/s6-jueves-viernes-salas.md`.

La publicación requiere desplegar primero la función Edge y la aplicación consumidora, y aplicar después 0059. Esta rama no modifica Cloud ni acredita el cierre institucional de H6-CIERRE. Se mantienen seis avisos preexistentes de advisors documentados. No se incluyen entornos, claves ni logs privados.