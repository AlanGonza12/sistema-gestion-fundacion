# Publicación candidata F6 — 2 noviembre 2026

Publicación autorizada por Bastián para preparar pruebas Android. No declara cierre de Gate 6.

- Servicio `firmar-documento` publicado mediante CLI en `ncairbgkkyjtsuiknors`; POST sin sesión devuelve 401 y «No autorizado».
- PR https://github.com/Slevi9/Proyecto-Fundacion-01/pull/30 integrado en main: `0490a869fa145f007fa2d2080d7dc97c0a025747`.
- CI https://github.com/Slevi9/Proyecto-Fundacion-01/actions/runs/41568040783: éxito en aplicación, pgTAP, Playwright y despliegue.
- Vercel producción READY: `dpl_Bxyu4JA1oPib7vPuUyCFYHhVEwV7`, commit coincidente; URL pública responde HTTP 200.
- Inspección Cloud: historial ya contiene `0059 descarga_privada_auditada`; política restrictiva `documentos_solo_firma_auditada` coincide con el archivo revisado. No se reaplicó migración. Este ensayo no determina cuándo ni quién la aplicó previamente.
- Pendiente: comprobar flujo autenticado de apertura de archivos en la versión publicada y ejecutar pruebas reales Android/PWA. HTTP 200 y rechazo anónimo no prueban ese flujo.

Los cambios locales previos de configuración y .claude se conservaron. Este registro queda local, sin commit ni push adicional.
