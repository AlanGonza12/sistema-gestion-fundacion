# S5-T10 — Inventario y evidencia de seguridad

Verificación: 22 de octubre de 2026, America/Santiago. Responsable: Diego. Base integrada: `4275263` (PR #20), más cambios locales de T02/T10 sin publicar. Guía: [seguridad-accesos.md](../operacion/seguridad-accesos.md).

| Comprobación | Evidencia inspeccionada | Estado |
| --- | --- | --- |
| Roles/país/coberturas | Matriz, módulos auth/paises, migraciones 0011/0012/0021/0023 y pruebas de permisos | Código y referencias contrastados. |
| Auth real | Edge `auth-login`, `session.ts`, `contexto-peticion.ts`, cliente SSR y recuperación de navegador | Flujo documentado sin atribuir a recuperación el modelo exclusivo httpOnly. Ensayo Cloud de recuperación pendiente. |
| Auditoría | 0013/0017/0016/0020/0043/0046; privilegios, triggers y preparación de acceso | Se distingue autorización previa a firma de una descarga terminada. |
| Storage y publicación | 0036/0039–0043/0046/0047 y contrato público | Bucket privado, proyección, consentimiento y límite de firmas documentados. |
| RF103 | 0035/0044, pgTAP 28/33 y scripts de migración/concurrencia | Referencias contrastadas; no se reejecutó una migración destructiva en un entorno con datos. |
| Privacidad/conservación | 0041, módulo privacidad, decisiones pendientes del requisito | Se distingue registro/resolución de solicitud de eliminación efectiva. |
| Invitados | Módulo T02, migración 0048, pgTAP 37, ensayo de concurrencia y `contratos-invitados.md` | 41 comprobaciones SQL y consumo con dos conexiones aprobados en stack aislado; ensayo Cloud pendiente. |
| Cifrado/traspaso/respaldos | Documentos de S5-T01 y dependencias de S5-T08 | Requieren evidencia de configuración/ensayo y receptor institucional; no se certifican desde inspección del código. |

La revisión del PR #20 comprobó CI aprobado para `287df16` y repitió las 723 pruebas unitarias del PR en una copia aislada. Ese resultado corresponde a la base revisada, no acredita automáticamente los cambios locales posteriores de T02.

Resultados locales de esta entrega: `npm run check`, 0 errores/0 warnings/8 hints preexistentes; suite unitaria, 758 pruebas aprobadas en 82 archivos, más repetición de las 35 propias tras la corrección de Referer; build Astro/Vercel completado; pgTAP, 497 aprobadas en 37 archivos; concurrencia con dos conexiones aprobada; Playwright de Invitados, 16 aprobadas en escritorio y móvil, incluidas persistencia y correo controlado. Detalle y alcance en [s5-t02-invitados.md](s5-t02-invitados.md).

Los RPC se aplicaron localmente con las 48 migraciones. Se verificaron privilegios, secreto original distinto del hash almacenado, proyección sin contactos, consumo único, 24 horas desde primer uso, auditoría sin secretos y denegación tras revocación. El resultado final de la batería pgTAP completa y del recorrido de navegador se registra en la evidencia de T02. La guía queda preparada para el dossier de Salas; no declara Gate 5 ni entrega institucional aprobados.

## Ajuste aprobado y verificado el 22 de octubre de 2026

La propuesta fue aprobada por Diego tras contrastar el contexto del equipo anterior. El Invitado consulta identificación/descripción de organizaciones, objetivos y avance de planes, sin nombres/fechas/estados de acciones. La matriz del requisito y del servidor se actualizaron; 0049 redefine la consulta y añade un resumen agregado con validación de sesión. El cálculo del avance no cambia y el personal mantiene el detalle operativo. La base local habitual está actualizada a 0049; no se modificó Cloud.

La interfaz utiliza un layout de consulta con logo, paleta y tipografía de la home, menú reducido, selector de país, resumen con cuatro organizaciones y directorio paginado, buscador de las tarjetas visibles, estados legibles, barras de avance y migas de navegación. El menú y la portada de administración incluyen Invitados. La aprobación distingue revisión, envío, vigencia y revocación.

Verificaciones de esta revisión: 758 unitarias aprobadas en 82 archivos; 151 focalizadas aprobadas al verificar permisos de personal/invitado; Astro check sin errores ni warnings y 8 hints preexistentes; build SSR/Vercel completo; pgTAP de Invitados, 43 aprobadas. La revisión automatizada real de escritorio y Pixel 7 comprobó resumen, navegación a planes, búsqueda y ausencia de enlaces operativos, sin desborde horizontal ni errores JS; se inspeccionaron capturas. Los fixtures visuales se retiraron al terminar. Se actualizó el spec del flujo completo; los 16 casos de correo de la revisión anterior no se reejecutaron en esta pasada. El correo real sigue pendiente de configurar.
