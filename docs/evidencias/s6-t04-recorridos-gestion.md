# S6-T04 — Recorridos de gestión y pruebas E2E

**Responsable:** Bastián Zamora (P3)
**Fecha de verificación:** 31 de octubre de 2026
**Estado:** comprobado en la candidata local; preparado para revisión independiente e integración.

## Recorridos comprobados

Se ejecutaron en Chromium y Pixel 7 los recorridos de Dashboard, Organizaciones, Planes y Organizaciones mediante Planes:

- país principal al iniciar sesión;
- separación entre estado y urgencia;
- acciones verdes, amarillas, rojas, vencidas, cumplidas y canceladas;
- métricas reproducibles sin duplicar Organizaciones ni Planes;
- cambio de país y conservación del modo de solo consulta;
- enlaces que conservan Organización, Programa, Plan y Acción;
- creación de Plan sin Acciones y avance 0%;
- Organización sin Planes;
- múltiples Planes para un mismo Programa;
- Programa cerrado con antecedentes consultables;
- filtros por Programa;
- formularios de Organización;
- nombres, controles táctiles y ausencia de desbordamiento en móvil.

## Resultado

```text
Suite enfocada: 22 casos programados
19 casos aprobados
3 casos omitidos intencionalmente por condiciones específicas del proyecto
Suite completa local (`npm run test:e2e`): 206 casos programados, 179 aprobados y 27 omitidos por condiciones de entorno o pruebas condicionadas.
```

Comando reproducible utilizado:

```powershell
$env:E2E_AUTH='1'
npx playwright test e2e/dashboard.spec.ts e2e/organizaciones.spec.ts e2e/organizaciones-planes.spec.ts e2e/planes.spec.ts --project=chromium --project=mobile --workers=1
```

Se usó un trabajador para que los fixtures locales que crean y archivan datos no compitan entre sí. Los casos no modifican pruebas de otras tareas ni hacen borrado físico; archivan sus registros de prueba.

## Correcciones y soporte de entorno

- Se agregaron regresiones de mutaciones de Indicadores en `src/modules/indicadores/mutations.test.ts`.
- Se añadieron E2E independientes para edición de Indicadores, edición de Donaciones y paginación del Inicio en `e2e/s6-t03-t04-indicadores-donaciones.spec.ts`.
- `playwright.config.ts` admite `PLAYWRIGHT_BASE_URL` para Cloud y `PLAYWRIGHT_CROSS_BROWSER=1` para habilitar Firefox, WebKit y Edge; el servidor local solo se levanta cuando no se proporciona una baseURL externa.
- Se actualizaron las claves ignoradas de `.env` para que coincidieran con el Supabase local actual; no se modificó el archivo versionado ni se subieron secretos.
- Se levantó el contenedor `supabase_edge_runtime_Proyecto_Fundacion_01`, que estaba detenido y provocaba 503 en `auth-login`.
- Después de levantar Edge y sembrar las cuentas locales, `auth-login` respondió 200 y los recorridos pudieron ejecutarse.

## Cierre técnico de la tarea

La suite enfocada queda reproducida con **19 aprobados y 3 omitidos intencionalmente**. Los tres omitidos corresponden a variantes condicionadas por el proyecto y no a fallos. La integración con las demás ramas, la revisión independiente y la repetición del H6-CIERRE quedan como pasos del cierre transversal, fuera de la ejecución local de esta tarea.
