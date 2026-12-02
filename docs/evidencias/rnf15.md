# RNF15 — Tiempo de login y validación de permisos (S4-T09)

Fecha de la medición: 15 de octubre de 2026, 21:20 hora de Chile (2026-10-16T00:20Z).
Responsable: Bastián Salas, Pareja 2. Diego integra estos resultados en
`docs/mediciones-rendimiento.md`.

## Umbral

RNF15: el login y la validación de permisos en el backend responden con un
percentil 95 menor a 500 ms. S4-T09 pide medir ambos recorridos por separado
y sobre operaciones reales.

## Resultado

| Escenario | Muestras | Mínimo | p50 | p95 | Máximo | Cumple (p95 < 500 ms) |
|---|---:|---:|---:|---:|---:|---|
| Login: `auth-login` completo | 100 | 22,6 ms | 31,0 ms | **46,9 ms** | 53,3 ms | Sí |
| Permisos: RPC `puede_escribir_pais()` | 200 | 2,3 ms | 3,2 ms | **4,1 ms** | 5,0 ms | Sí |
| Permisos: `UPDATE` denegado por RLS (otro país) | 200 | 2,6 ms | 3,2 ms | **3,9 ms** | 4,3 ms | Sí |
| Permisos: lectura de 50 Acciones del país con RLS | 200 | 42,8 ms | 52,3 ms | **66,3 ms** | 93,2 ms | Sí |

Los cuatro escenarios cumplen con amplio margen en el entorno local. El
resultado no reemplaza la medición en Supabase Cloud: ver «Limitaciones».

## Versión y entorno

| Dato | Valor |
|---|---|
| Rama y commit base | `feat/fase-4-pareja-2` en `c4ef748`, más `scripts/medir-rnf15.mjs` (nuevo, aún sin commit al medir) |
| Aplicación | `fundacion-gestionar@0.1.0` |
| Base de datos | PostgreSQL 17.11 en Supabase local (CLI 2.121.0, Docker Desktop) |
| Equipo | Windows 11 (10.0.26200), Intel Core i7-12650H, 16 núcleos lógicos, 16 GB de RAM |
| Cliente de medición | Node v24.11.1, `fetch` secuencial, una petición a la vez |
| Red | Loopback local (`127.0.0.1:55321`) |

## Volumen

Datos ficticios cargados con `npm run seed:volumen` sobre el seed:
3 países, 72 Organizaciones activas (22 del seed y 50 de volumen),
300 Planes y 2.100 Acciones. Cumple el volumen de referencia de la Fase 4
(3 países, 50 Organizaciones, 300 Planes y 2.000 Acciones).

## Escenarios

Todos usan la sesión real de un Coordinador de Chile (`coord.cl@fge.org`)
obtenida desde `auth-login`, salvo el login, que alterna entre
`coord.cl`, `coord.ar`, `coord.uy` y `admin`.

1. **Login.** `POST /functions/v1/auth-login` con credenciales válidas. Es
   el recorrido completo del backend: consulta del bloqueo por intentos
   (RNF4), autenticación en GoTrue, verificación del perfil activo y registro
   del evento. Solo cuentan las respuestas 200.
2. **RPC de permisos.** `POST /rest/v1/rpc/puede_escribir_pais` sobre
   Argentina. Es la función que usan las políticas RLS y `permisos.ts`. Se
   comprueba en cada muestra que responda `false`.
3. **UPDATE denegado.** `PATCH /rest/v1/acciones?id=eq.<acción argentina>`.
   RLS evalúa el permiso, filtra la fila y el `UPDATE` afecta 0 filas: se
   comprueba en cada muestra que la respuesta sea `[]` y, al final, que la
   Acción no cambió. No deja cambios ni registros de auditoría.
4. **Lectura con RLS.** `GET /rest/v1/acciones` de 50 Acciones de Chile
   ordenadas por fecha de término, con `puede_leer_pais()` evaluada sobre las
   2.100 Acciones del volumen.

Se descartaron las 5 primeras muestras de cada escenario como calentamiento.
El p95 se calcula por rango más cercano. Las muestras completas, en
milisegundos, están en [`rnf15-muestras.json`](rnf15-muestras.json).

## Cómo repetirla

```bash
npm run seed:volumen
node scripts/medir-rnf15.mjs 100 200 > docs/evidencias/rnf15-muestras.json
```

Requiere Supabase local con el seed y las Edge Functions activas (si el
login responde 503, ejecutar `npm run db:restart`).

## Limitaciones

- **Red.** La medición corre en loopback, así que no incluye la latencia de
  red que exige la condición de «al menos 5 Mbps». Los tiempos reflejan el
  costo del backend, que es lo que RNF15 mide, pero en producción se sumará
  el viaje de ida y vuelta a Supabase Cloud. La medición se repite contra
  Supabase Cloud cuando quede desplegado (S5-T01).
- **Límite de inicios de sesión.** `supabase/config.toml` declara 30 inicios
  por IP cada 5 minutos. En esta corrida se hicieron 105 logins seguidos sin
  ningún rechazo 429: el límite no se aplicó a las peticiones que llegan a
  GoTrue desde la Edge Function. Queda anotado para la revisión de bloqueo
  por IP de la Fase 5, junto al pendiente de `registrar_login_fallido`.

## Observación para RNF16

La lectura de 50 Acciones tarda unas 15 veces más que las otras operaciones
de permisos (p50 de 52 ms frente a 3 ms). Cumple RNF15 con holgura, pero es
la misma forma de consulta que usarán el Dashboard y los listados de
seguimiento. Se recomienda que Diego la tenga en cuenta en la medición de
RNF16 y que la Pareja 1 revise el plan de ejecución de esas consultas si el
Dashboard se acerca al umbral.

## Pruebas de permisos y login de S4-T09

| Prueba | Qué comprueba | Resultado |
|---|---|---|
| pgTAP `33_acceso_territorial_planes_acciones.sql` | Lectura multipaís, límites de cobertura en fecha local, cobertura vencida sin pérdida del país propio, identificadores manipulados, Invitado y borrado físico, sobre Planes y Acciones reales | 21 en verde |
| Vitest `src/modules/auth/permisos.seguridad.test.ts` | `permisos.ts` niega ante error, red caída, tiempo agotado y respuestas distintas de `true` | 10 en verde |
| Playwright `e2e/permisos.spec.ts` | Login fallido (mensaje genérico, contraseña limpia, sin sesión), `redirect` externo, y peticiones directas a PostgREST sobre Planes y Acciones con Coordinador, Invitado y sin sesión | 22 en verde (escritorio y móvil) |

Las tres pruebas se comprobaron quitando la protección que verifican
(políticas de `UPDATE` e `INSERT`, límites de la cobertura, herencia de país
y permiso de `DELETE`) y fallaron en cada caso.

## Repetición al cerrar Gate 4 — 19 de octubre de 2026

Se repitió el script sobre la integración de las tres parejas y la migración
0045, con 3 países, 72 Organizaciones, 302 Planes y 2.106 Acciones sin
borrado lógico. La muestra anterior se conserva como evidencia histórica.
El p95 de 100 logins fue 24,2 ms. Con 200 muestras por escenario, permisos
RPC y lectura con RLS alcanzaron 3,3 ms, y el UPDATE rechazado 3,5 ms.
Todos cumplen el límite de 500 ms en el entorno local declarado. Las muestras
y el hardware están en [cierre-fase-4/rnf15.json](cierre-fase-4/rnf15.json).
El detalle del gate y las condiciones de red de los demás recorridos se
registran en [gate-4.md](gate-4.md). Se repite en Cloud durante S5-T01.
