# S6-T03 — Indicadores, Donaciones y avance

**Responsable:** Bastián Zamora (P3)
**Fecha de verificación:** 31 de octubre de 2026
**Estado:** comprobado en la candidata local; preparado para revisión independiente e integración.

## Alcance comprobado

- El catálogo de Indicadores mantiene las cinco definiciones y unidades institucionales.
- Una asociación exige una meta no negativa, valida el catálogo en servidor y rechaza duplicados mediante la restricción de la base.
- El resultado se guarda por separado, puede quedar pendiente (`NULL`) y registra su fecha solamente cuando existe.
- Las Donaciones conservan país, moneda, valorización, estado y Organización; sus consultas aplican RLS, filtros, orden estable y paginación.
- Las mutaciones de Donaciones validan Organización y Programa, traducen permisos y conflictos de concurrencia y no escriben auditoría desde JavaScript.
- El avance reutiliza la fórmula aprobada: Plan sin Acciones o solo con Acciones canceladas = 0%; las canceladas no penalizan; todas cumplidas = 100%.
- El resumen de Indicadores distingue resultado pendiente de resultado igual a cero y limita el porcentaje mostrado a 100%.
- Las Actions de Indicadores y Donaciones exigen sesión y rol interno antes de delegar al módulo; RLS sigue siendo la frontera definitiva.

## Pruebas ejecutadas

```text
Vitest enfocado: 7 archivos, 54 pruebas aprobadas
Vitest completo: 1.022 pruebas aprobadas
E2E T03/T04: edición de Indicadores, Donaciones y paginación — 6 casos aprobados en Chromium y móvil
pgTAP: 42 archivos, 557 pruebas aprobadas
Astro check: 0 errores, 0 warnings, 15 hints
Build: aprobado
```

La cobertura específica quedó en:

- `src/modules/indicadores/mutations.test.ts`
- `src/components/indicadores/resumen.test.ts`
- `src/modules/planes/avance.test.ts`
- `src/modules/planes/metricas.test.ts`
- `src/modules/donaciones/queries.test.ts`
- `src/modules/donaciones/mutations.test.ts`
- `src/pages/app/donaciones/_FormularioDonacion.test.tsx`
- `e2e/s6-t03-t04-indicadores-donaciones.spec.ts`

La base local tuvo pendientes de migración hasta 0053. Se aplicaron únicamente 0050 y 0054–0058 con `supabase db push --local --include-all`; no se hizo reset ni se borraron volúmenes. La batería se repitió después de incorporar las cinco regresiones nuevas de mutaciones de Indicadores.

## Pendiente de cierre

La implementación y su evidencia quedan preparadas para revisión independiente. El único cierre que permanece fuera de esta tarea es la revisión de otra pareja, la integración de la rama candidata y la repetición sobre el destino integrado o Cloud cuando corresponda.
