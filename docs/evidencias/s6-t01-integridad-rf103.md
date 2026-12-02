# S6-T01 / SCRUM-79 — Migraciones, integridad y RF103

Fecha de ejecución: 29 de octubre de 2026, America/Santiago. Responsable: Diego (P3).
Base: `c98bba8`, integración de Fase 6, más los cambios de esta tarea en `feat/fase-6-pareja-3`.
Entrega preparada para revisión independiente por Alan o Pablo; no equivale a aprobación en Jira ni a H6-CIERRE.

## Destinos y alcance

- Se reutilizó el stack local descartable `FGE_S5_T02`, API `127.0.0.1:55421`, DB `55422`, PostgreSQL 17. No se aplicaron cambios a Cloud ni a `Proyecto_Fundacion_01`.
- La reconstrucción limpia usa `postgres` **dentro de ese stack de pruebas**, con las 58 migraciones y el seed vigente.
- El recorrido incremental usa otra base, `fge_rf103_s6_incremental`, en el mismo contenedor `supabase_db_FGE_S5_T02`. El script exige el prefijo `fge_rf103_*`, contrasta `current_database()` y verifica bootstrap de Auth/Storage antes de reconstruir.
- Node 24.19.0, Supabase CLI 2.120.0, Playwright 1.62.1. El workflow del repositorio fija CLI 2.121.0; no se presenta esta ejecución local como una ejecución de CI.
- El servidor de navegador utilizó puerto 4362 y variables de proceso apuntando al stack descartable. No se sustituyó `.env`. Se limitó la concurrencia: un worker para la regresión final y el navegador; SQL y E2E se ejecutaron por fases separadas.
- Se utilizaron cuentas y registros ficticios. Las capturas de prueba y los dumps de bootstrap permanecen fuera de los archivos de entrega.

## Defectos reproducidos y correcciones

1. **Antecedente con línea archivada.** `actualizarAccion()` rechazaba cualquier línea archivada, incluida la referencia histórica que la fila ya conservaba. La prueba del módulo reprodujo un fallo y seis aprobaciones antes de corregirlo. Ahora la excepción se toma de `accion.linea_accion_id` leída en servidor; siguen comprobándose existencia, Programa y versión. Crear o cambiar a otra archivada continúa denegado. SQL ya conservaba correctamente el antecedente, por lo que no se alteró 0035.
2. **Corrección manual del Programa desde interfaz.** El detalle del Plan no ofrecía el recorrido de cambio que exige T01. Se añadió un formulario nativo y la Action `planes.cambiarPrograma`, con IDs/versión validados, permiso territorial actual y actualización condicionada a versión. El trigger existente rechaza referencias incompatibles: no se borran ni limpian automáticamente. El rechazo explica que hay que quitar las referencias explícitamente. Se comprobó rechazo, ausencia de cambios parciales y éxito después de quitarlas.
3. **Ensayo incremental desactualizado.** Intentaba ejecutar el seed vigente sobre 0034, antes de existir `productos_cotizacion` (0052). Se incorpora un fixture histórico identificado, extraído de `905f64b:supabase/seed.sql`, para ese punto de partida. El seed vigente se verifica por separado con la reconstrucción completa. El ensayo verifica la compatibilidad del seed con el esquema completo, incluidas las tablas del catálogo comercial.
4. **Tipos incompletos.** La generación desde el esquema reconstruido detectó dos RPC ausentes en el contrato central: `catalogo_institucional_publico` y `registrar_exportacion_reporte`. Se regeneró el archivo, con seis líneas añadidas, sin inventar firmas ni cambiar las migraciones.
5. **Auditoría de la transición NULL → línea.** Se amplió pgTAP 28 a 32 aserciones para comprobar expresamente alta y retirada de referencia mediante UPDATE con valores anteriores/nuevos. Se actualizó el conteo descriptivo en `docs/esquema-base-datos.md`, manteniendo su carácter documental.

No se encontró un defecto de estructura SQL que exigiera una migración nueva. No se reescribió ninguna migración publicada ni se reservó numeración innecesariamente.

## Matriz de aceptación

| Criterio | Comprobación y resultado |
| --- | --- |
| Instalación limpia | CLI `db reset --local --yes` dirigido al workdir descartable: 0001–0058 y seed vigente aplicados. Batería completa: **42 archivos, 557 aserciones, PASS**. |
| Actualización con datos previos | `scripts/test-migracion-rf103.mjs`: reconstruye 0001–0034, carga fixture histórico, crea Plan/Acción previos, aplica 0035 y el resto hasta 0058. Compara todos los campos y versión del antecedente tanto tras 0035 como al final; `linea_accion_id` queda NULL. **42 archivos, 557 aserciones, PASS**. |
| Seed, volumen y tipos | Seed actual y fixture histórico comprobados por sus respectivos recorridos. Carga doble de volumen en ambos destinos: **50 Organizaciones, 300 Planes y 2.100 Acciones**, sin duplicación, con/sin línea. Generación de tipos desde el destino aislado y comprobación TypeScript. |
| NULL, alta, cambio, retirada y auditoría | pgTAP 28 y Playwright comprueban las operaciones y eventos de UPDATE, con registro/identidad y valores anteriores/nuevos de la misma Acción. |
| Referencias inválidas e históricas | pgTAP: inexistente 23503, ajena/archivada nueva 23514. Vitest del módulo y navegador: conservar archivada al editar otro campo; ocultarla en nuevas asignaciones; quitarla expresamente. |
| Borrado físico restringido | pgTAP 28 intenta DELETE de línea referenciada, recibe 23503 y conserva la referencia. |
| Programa incompatible | SQL y navegador: rechazo sin modificación parcial del Plan/Acción; retirada explícita de referencia; cambio de Programa aprobado después. |
| Concurrencia y retirada de puentes | **12 carreras** con dos conexiones, en READ COMMITTED, REPEATABLE READ y SERIALIZABLE. La segunda escritura espera y se rechaza con 23514/40001; ninguna deja relación incompatible. Se contrasta ausencia de tablas/funciones puente y de referencias en cuerpos de funciones de aplicación. |
| Regresión de aplicación | **997 unitarias en 103 archivos, PASS**; 17 focalizadas en módulos y selector, PASS. `npm run check`: **0 errores, 0 advertencias**, 15 hints preexistentes. `npm run build`: **PASS**, salida SSR/Vercel. |
| Interfaz real | `e2e/rf103.spec.ts`: **4 casos aprobados**, Chromium y Pixel 7, sin omisiones ni reintentos. Capturas del rechazo inspeccionadas; formulario adaptable, mensaje legible y sin desborde horizontal. |

Los resultados de T01 no acreditan T10, recuperación institucional ni la batería Cloud completa. El estado remoto de Jira no se consultó: el conector carece de acceso al sitio.

## Reproducción

Usar un workdir separado con `project_id = "FGE_S5_T02"`, puertos 55420–55429 y funciones/copias de migraciones, tests y seed de esta versión. Mantener apagados los servicios auxiliares no necesarios. **No ejecutar estos resets contra el workdir habitual ni Cloud.**

### Reconstrucción limpia

```powershell
$qa = '<workdir descartable FGE_S5_T02>'
npx supabase --workdir $qa db reset --local --yes
npx supabase --workdir $qa test db
# Generación equivalente a types:db, apuntando explícitamente al destino aislado:
npx supabase --workdir $qa gen types typescript --local > "$env:TEMP/fge-tipos-candidata.ts"
```

Comparar el archivo generado con `src/types/database.types.ts` y actualizarlo solo desde el esquema comprobado. No ejecutar `types:db` contra el destino por defecto sin identificarlo.

### Bootstrap y actualización incremental

Después de un reset del stack se debe recrear esta copia: Supabase puede recrear el clúster completo, no solo su base `postgres`.

```powershell
docker exec supabase_db_FGE_S5_T02 pg_dump -U postgres -d postgres -Fc -f /tmp/s6-bootstrap.dump
docker exec supabase_db_FGE_S5_T02 createdb -U postgres fge_rf103_s6_incremental
docker exec supabase_db_FGE_S5_T02 pg_restore -U supabase_admin -d fge_rf103_s6_incremental --no-owner --exit-on-error /tmp/s6-bootstrap.dump
$env:FGE_TEST_CONTAINER = 'supabase_db_FGE_S5_T02'
$env:FGE_RF103_TEST_DB = 'fge_rf103_s6_incremental'
node scripts/test-migracion-rf103.mjs
node scripts/test-concurrencia-rf103.mjs
```

Parar ante cualquier error de preparación. El restore necesita el rol administrativo local para funciones bootstrap de Supabase; restaurar con un rol insuficiente no acredita una copia completa.

### Navegador

Inyectar solo en los procesos de prueba la URL `http://127.0.0.1:55421`, su clave pública, `E2E_RF103=1`, `PLAYWRIGHT_PORT=4362` y `PUBLIC_SITE_URL=http://localhost:4362`. Preparar las identidades locales con `scripts/seed-auth-users.mjs` y la clave de servicio **del destino descartable**, sin imprimirla ni guardarla en Git. Edge `auth-login` debe responder.

```powershell
npx playwright test e2e/rf103.spec.ts --workers=1 --reporter=line
```

El spec crea fixtures propios, comprueba datos y auditoría por API con sesión real y los retira lógicamente. No acepta Cloud ni el puerto de la demo. En CI se habilita con `CI` + `E2E_AUTH=1` sobre el stack efímero 55321 del workflow, sin modificar el pipeline de otros frentes. No ejecutar pgTAP del seed al mismo tiempo que E2E: sus conteos requieren ausencia de fixtures activos de navegador.

### Aplicación y entrega

```powershell
npm run test -- --maxWorkers=1
npm run check
npm run build
```

## Incidencias de ejecución

- El primer restore de bootstrap con `postgres` falló al crear una función de Realtime que requiere permisos administrativos. La copia incompleta se recreó con `supabase_admin` y el ensayo incremental posterior aprobó.
- Se reprodujo el fallo del seed actual contra 0034; el fixture histórico corrige el ensayo sin debilitar la instalación limpia.
- Una corrida SQL coincidió con fixtures E2E activos y fallaron conteos del seed. Se separaron las fases, se reconstruyó el destino y la corrida limpia final aprobó las 557 aserciones. No se modificaron las expectativas para aceptar esos datos adicionales.
- El primer spec de creación usaba coincidencia exacta con el texto del label obligatorio (incluido su asterisco) y agotó tiempo. Se cambió a nombres accesibles/roles y las dos corridas completas posteriores aprobaron cuatro casos.
- La primera regresión general detectó el conteo documental 30 → 32 y un timeout de 5 s en un test PDF bajo carga. Se actualizó la documentación, sin cambiar la prueba PDF ni ampliar su timeout. La repetición final con un worker aprobó las **997 pruebas**.

## Cierre de verificación

La generación de tipos desde el esquema aislado coincide con `src/types/database.types.ts`: SHA-256 `B955CD53E86BE318A5BBF5970C9FD3A7A339A3615641231AEA568F343A2B9E92`. La comprobación de tipos y la compilación finalizaron correctamente después de la regresión de 997 pruebas.

Se detuvieron los seis contenedores del stack descartable `FGE_S5_T02` (DB, REST, Auth, Kong, Inbucket y Edge Runtime). El servidor temporal de pruebas se cerró al terminar Playwright. Los otros proyectos y el entorno habitual no se modificaron.

No se han realizado commit, push, comentarios ni transiciones de Jira en esta tarea. La revisión independiente por Alan o Pablo y la integración de estos cambios siguen pendientes.
