# Aportes de Salas para revisión y documentación final

Fecha: 30 de octubre de 2026. Mensajes preparados, no enviados.

## Para Pareja 3

La candidata local codex/fase-6-jueves-viernes está basada en integración c98bba8. S6-T09 reproduce y corrige una firma directa de Storage que omitía auditoría: nueva 0059, Edge firmar-documento y consumidores de Evidencias/Legal. Se adjuntan 1.001 unitarias, 568 pgTAP y 16 E2E; la mutación sin política provoca ocho fallos. Se solicita revisión independiente del permiso bajo JWT real, de la política restrictiva, del TTL y del orden Edge/aplicación/migración. No se aplicó nada en Cloud ni se integró ee4c79b. Las pruebas T10 de privacidad/consentimiento/TTL se reutilizan solo con sus límites documentados y no se afirman como repetidas aquí.

## Para José

La evidencia S6-T02/T09 se consolida en docs/evidencias/s6-jueves-viernes-salas.md. La recuperación Cloud confirmada el 27 se conserva como evidencia histórica vigente; producción todavía está en a555e8b. La nueva corrección de firma auditada está solo local y debe reflejarse como pendiente de revisión/publicación. Manual, instalación y dossier deben identificar la misma candidata final, la función Edge y el orden de publicación. Continúan pendientes la instalación PWA real, receptor institucional, restauración Cloud/RTO y medición Cloud; no se completan casillas H6-CIERRE por esta prueba local.

## Para Pareja 1

La revisión local de 72017e9 conserva las 132 unitarias y el check del código d3106b6, que no cambió en el último commit documental. Se reconoce el nuevo pendiente RNF18 y las mediciones actualizadas. Se solicitan únicamente precisión/reutilización de muestras RNF15 y retirar la causa categórica no acreditada del resultado Cloud. El detalle está en docs/evidencias/revision-fase-6-pareja-1-salas.md. No se registró aprobación propia ni comentarios externos.