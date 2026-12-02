# S5-T09 — Contratos de visibilidad, entrega inicial

Fecha: 20 de octubre de 2026, America/Santiago. Responsable: Salas.

## Alcance

Se implementó la guarda de categorías en tiempo de ejecución, siete DTO compartidos con campos explícitos y una respuesta de servidor que autoriza antes de consultar. Se limitan las páginas a 500 registros; no se entregan páginas parciales ante filas inválidas ni detalles de errores internos. Las respuestas de éxito y error evitan caché.

## Comprobaciones

- Vitest focalizado: **124 pruebas aprobadas** en tres archivos.
- Vitest completo: **686 pruebas aprobadas** en 75 archivos, sobre la base actualizada desde `origin/main` (`ed5da30`).
- Astro Check: **0 errores, 0 advertencias, 8 hints** existentes fuera del módulo de visibilidad.
- Build completo con adaptador Vercel: **aprobado**. El contrato permanece sin publicar hasta su integración; este build local no se presenta como un despliegue de la entrega del martes.
- Mutación de la proyección anidada: al cambiar temporalmente el esquema de país a `passthrough`, **dos pruebas fallaron** al filtrarse correo/perfiles. Se restauró el archivo.
- Mutación de la guarda previa a consulta: al retirarla temporalmente del adaptador de respuesta, **cinco pruebas fallaron**. Se restauró el archivo.
- Después de ambas restauraciones se repitieron las 124 pruebas focalizadas, todas aprobadas.
- El adaptador HTTP se separó en `src/lib/visibilidad-http.ts` para mantener los módulos de negocio sin transporte HTTP. Después del traslado se repitieron las 124 pruebas, el check y el build, todos aprobados.

Las mutaciones no forman parte del código entregado. Los logs locales están en `test-results/visibilidad/` y no contienen datos reales.

## Límites

Los consumidores integrarán la capa en sus propios handlers. Hoy no se añadieron endpoints públicos, firmas nuevas ni migraciones. No se ejecutaron pgTAP ni Playwright para este cambio, que no modifica SQL ni rutas. La retirada de publicaciones, vigencia de firmas y respuestas HTTP reales se prueban en las próximas entregas de S5-T09. No se declara cerrada la tarea ni aprobado Gate 5.

Guía de integración: [contratos-visibilidad.md](../tecnica/contratos-visibilidad.md). Plan de la semana: [plan-fase-5-salas.md](plan-fase-5-salas.md).
