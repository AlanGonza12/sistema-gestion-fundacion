# Fases de desarrollo

Plan de trabajo por módulos para el Sistema de Gestión Interna de Fundación Gestionar Esperanzas.

Documento de referencia: [REQUERIMIENTOS FINAL.md](<../requerimientos/REQUERIMIENTOS FINAL.md>) — catálogo original de 25 historias, 102 requerimientos funcionales y 44 no funcionales. La numeración llega a RF103; RF78 está sustituido. Se conservan los identificadores históricos aunque algunos ya no formen parte de la entrega.

**Alcance funcional.** La entrega incluye catálogo comercial, carrito, formulario público, bandeja y avisos de cotizaciones, junto con gestión territorial, Auditoría, Invitados y Reportes. HU24 y RF86–RF89/RF100–RF102 definen el flujo comercial; HU25/RF92 distinguen los accesos públicos de la plataforma interna.

**Historial y cierre.** El equipo comunica el cierre de Fase 5 y Gate 5. Se conservan el reparto, criterios, resultados y autorías de Fases 0–5. Las casillas originales no se rellenan ni se recrean evidencias con esta edición. Manual de usuario y dossier describen gestión, catálogo, carrito y cotizaciones. Los ensayos y configuraciones pendientes conservan su estado hasta contar con evidencia.

**Sincronización de Jira — 26 de octubre de 2026.** Las tareas y descripciones se revisaron conservando estados, responsables y sprints. El estado remoto observado mantiene Sprint 5 activo y Sprint 6 futuro; esta instantánea administrativa se distingue del cierre técnico comunicado por el equipo.

**Actualización aprobada el 7 de octubre de 2026.** El modelo Organización ← Plan → Programa y RF103 se adaptarán al inicio del sprint de Fase 3, conforme a [arquitectura.md](../tecnica/arquitectura.md). Este plan no acredita que la adaptación, el despliegue ni el traspaso estén realizados.

---

## Cómo leer este documento

El desarrollo funcional se organiza en **seis fases**, numeradas de 0 a 5, cada una con su gate. La **Fase 6** es QA y cierre transversal: no introduce funcionalidades y concluye en H6-CIERRE el 30 de octubre. El 2–6 de noviembre queda como margen de estabilización.

La matriz «Trazabilidad de requerimientos por fase» conserva la asignación de los 102 RF y los 44 RNF. HU24 y RF86–RF89/RF100–RF102 corresponden al módulo comercial de Fase 5. Las revalidaciones se registran aparte y no duplican la asignación principal.

Los resultados de los Gates 0, 1 y 2 conservan la evidencia histórica del modelo probado en su fecha. No acreditan las reglas modificadas después: RF19-RF21 y RF33-RF34 requieren revalidación en Fase 3, donde RF103 tiene su primera entrega. Los pendientes de validación con la clienta mantienen su estado.

### Qué es un gate

Un gate es un punto de decisión al final de cada fase: una lista de criterios verificables que deben cumplirse antes de empezar la fase siguiente.

No es lo mismo que QA. El QA es la actividad de probar y verificar; el gate es la decisión que se toma con la evidencia que el QA produjo. Además de pruebas, un gate incluye criterios que no son técnicos: documentación actualizada, validación con la clienta, entorno desplegado.

**Un gate no se aprueba parcialmente.** Si un criterio no se cumple, la fase no cierra. Avanzar con un gate incompleto significa construir sobre una base que después hay que rehacer.

Quién aprueba: el Product Owner junto al Scrum Master, con la evidencia presentada por quien desarrolló cada módulo.

### Qué pasa si un gate no se aprueba

La fase siguiente **no empieza**. En su lugar:

1. Se registra qué criterios fallaron y por qué
2. Los criterios pendientes se convierten en tareas del sprint siguiente, con prioridad sobre cualquier funcionalidad nueva
3. Si el retraso compromete la fecha de entrega, se recorta alcance **desde la fase 5 hacia atrás**, nunca desde la fase 0

Una excepción posible: si el criterio que falla no bloquea el trabajo de la fase siguiente, el Product Owner puede autorizar el avance dejando constancia escrita del criterio pendiente y de la fecha en que se resolverá. Esto es una decisión explícita y registrada, no un descuido. No aplica a ningún criterio del Gate 0.

### Definición de Terminado (aplica a toda tarea)

Independiente de la fase, ninguna tarea se considera terminada si no cumple:

- `npm run check` sin errores
- Código en rama propia, revisado por al menos un compañero antes de integrar
- La validación de entrada usa el esquema Zod del módulo, no validaciones sueltas en el componente
- Ningún import de `service_role` fuera de `scripts/` y `supabase/functions/`
- La lógica nueva con reglas de negocio tiene prueba unitaria
- El requerimiento que la tarea cierra queda citado en el código o en el commit

---

## QA: pruebas por sprint

**Cada fase corresponde a un sprint.** Se prueban los requerimientos asignados y las revalidaciones del sprint. Fase 3 incluye el bloque inicial de adaptación y RF103.

Excepción: las fases 1 y 2 son notoriamente más grandes que el resto. Si el equipo no alcanza a cerrarlas en un sprint, se dividen en dos, pero el gate se evalúa una sola vez, al terminar la fase completa.

### Cuándo se escribe cada prueba

| Tipo de prueba | Cuándo se escribe | Por qué |
|---|---|---|
| Políticas RLS (pgTAP) | **Antes** de la funcionalidad | Definen la frontera de seguridad; escribirlas después significa validar lo que ya se hizo en lugar de lo que se debía hacer |
| Reglas de negocio (cálculos, validaciones, transiciones de estado) | Junto con el código | Si se dejan para el final, la prueba se escribe mirando la implementación y deja de ser una verificación independiente |
| Pruebas end-to-end | Durante el sprint | Cubren el flujo completo, se estabilizan con el tiempo |

RNF44 fija el mínimo exigible: pruebas unitarias sobre el cálculo del nivel de urgencia, el porcentaje de avance de los planes y la validación de permisos; pruebas de extremo a extremo sobre inicio de sesión, registro de acta y carga de evidencia; y pruebas específicas de las reglas de aislamiento entre países.

### Cierre de QA del sprint

Al finalizar cada fase, antes de evaluar el gate, el equipo dedica una sesión a:

1. Completar las pruebas unitarias faltantes de los módulos del sprint
2. Ejecutar la batería completa: `npm run db:test`, pruebas unitarias y `npm run test:e2e`
3. Registrar el resultado (qué pasó, qué falló, qué quedó pendiente) como evidencia del gate
4. Corregir lo que falle **antes** de dar por cerrada la fase

Una fase con pruebas en rojo no cierra, aunque la funcionalidad se vea terminada en pantalla.

### Herramientas

| Capa | Herramienta | Comando |
|---|---|---|
| Políticas RLS | pgTAP | `npm run db:test` |
| Lógica de negocio | Vitest | `npm run test` |
| Flujos completos | Playwright | `npm run test:e2e` |

---

## Equipo y reparto del trabajo

El equipo son seis personas organizadas en tres parejas fijas:

| Pareja | Integrantes |
|---|---|
| **Pareja 1** | Alan y Pablo |
| **Pareja 2** | Bastián Salas y José |
| **Pareja 3** | Bastián Zamora y Diego |

Desde el 6 de octubre de 2026, al cerrar la Fase 2, José reemplaza a Franccesco en la pareja 2 y Diego reemplaza a Sofía en la pareja 3; cada uno asume las tareas de la persona a la que reemplaza. Los repartos de las fases 0 a 2 se dejan con los nombres actuales; el historial de Git conserva la autoría original.

Cada fase se reparte en tres frentes, uno por pareja, de modo que las tres puedan avanzar al mismo tiempo sin bloquearse. El reparto de cada fase indica qué requerimientos cierra cada pareja: si un requerimiento no aparece en ninguna columna, nadie lo está haciendo.

**Organización vigente, aclarada por Diego el 26 de octubre.** La responsabilidad se asigna por tarea, no por módulo ni por autor original de un archivo. La persona asignada realiza las comprobaciones y correcciones necesarias para cerrar su tarea, con apoyo de su pareja. Puede modificar las partes de la aplicación que necesite; si coinciden trabajos sobre un archivo, acuerda la secuencia con quienes estén trabajando en él. No debe esperar a un supuesto dueño del módulo. La pareja revisora asignada comprueba la entrega y sus pruebas antes de aprobar el PR, conservando la rotación indicada más abajo. Los repartos antiguos describen planificación histórica y no establecen propiedad permanente.

### Excepción de responsabilidades para la adaptación

Diego asume la migración del modelo, semillas, tipos y pruebas de integridad al inicio de Fase 3; Bastián Salas lleva permisos/RLS y sus pruebas. Esta excepción se limita a la adaptación y no transfiere todas las migraciones futuras a Diego. Las exigencias de reconstrucción local, semillas y tipos descritas para la Pareja 1 se aplican también a Diego al realizar ese trabajo.

El bloque inicial de Fase 3 delimita los archivos del resto del equipo. Antes de programar se acuerda un único responsable por archivo SQL o de prueba y el orden de aplicación. Los frentes originales de evidencias, indicadores y donaciones conservan su reparto.

### Referencia histórica de archivos compartidos — planificación inicial

La tabla conserva el reparto previsto originalmente, incluidas previsiones que alcanzaban Sprint 6. Sus menciones a integradores exclusivos, archivos propios o cambios reservados quedan sustituidas por la organización vigente por tarea. No impiden corregir un archivo dentro de una tarea asignada ni obligan a devolver el fallo al autor original. Las rutas son referencias técnicas; la mención de una ruta prevista no acredita que exista. El reparto vigente de Sprint 6 se detalla al final del documento.

| Archivo compartido | Integrador y delimitación |
|---|---|
| `src/actions/index.ts` | Zamora (P3), Sprints 3–6. Diego y los demás autores entregan handlers separados; solo Zamora registra o retira sus exports. |
| `supabase/seed.sql`, `scripts/seed-volumen.sql`, `src/types/database.types.ts` | Diego (P3) durante adaptación RF103 y cierre. P1/P2 aportan cambios de esquema; Diego integra semillas y regenera el archivo central de tipos. |
| `supabase/migrations/` y `supabase/tests/` | Directorios compartidos con archivos distintos: Diego estructura/integridad RF103; Salas RLS/seguridad; P1 persistencia ordinaria. Se comprueba el siguiente número libre antes de añadir SQL; nadie reescribe una migración aplicada o un archivo de otro autor. |
| `src/lib/pdf.ts` | Pablo (P1), Sprints 4–6. Alan entrega datos compilados y José el contrato visual; Pablo integra ambos en el generador. |
| `src/modules/reportes/` | Alan: schemas, compilación, queries y mutaciones internas. Pablo: `externo.ts`. José (P2): únicamente `plantilla-institucional.ts`, contrato visual sin consultas. No hay titularidad múltiple de un archivo. |
| `src/styles/globals.css` | José (P2) integra estilos/fuente; Salas mantiene `contraste.test.ts` y componentes propios. P1/P3 consumen estos recursos. |
| `docs/proyecto/mediciones-rendimiento.md` | Diego en Sprint 4; Alan desde la apertura de Sprint 6. Salas entrega RNF15 en `docs/evidencias/rnf15.md`; los demás aportan resultados sin editar simultáneamente el registro común. |
| `playwright.config.ts` | Zamora (P3) integra proyectos, destino local/Cloud y configuración. Los specs pertenecen a su frente; ampliar navegadores no transfiere la configuración a José. |
| `astro.config.mjs` y configuración compartida de despliegue | Diego (P3) conserva Sprint 3; Salas (P2), encargado de producción, recibe estos archivos al abrir Sprint 4 e integra Vercel, Supabase Cloud y variables de producción sin guardar secretos en el repositorio. |
| `package.json` y lockfile | Diego (P3) integra dependencias durante Sprints 3–4; Salas (P2) recibe ambos archivos al abrir Sprint 5 y los mantiene durante Sprint 6. Pablo aporta requisitos del PDF y cada autor los de su componente; no hay edición simultánea. |
| `src/modules/visibilidad/` y `src/pages/api/publico/` | Salas (P2) implementa en S5-T09 y corrige en S6-T09. Diego (P3) valida privacidad en S6-T10 mediante pruebas propias sin editar estos archivos. |
| `docs/operacion/seguridad-accesos.md` | Diego (P3) desde Sprint 5; Salas aporta evidencias de RLS/Storage y conserva sus archivos SQL. Diego entrega actualizaciones a José sin editar los documentos finales que José recibe en Sprint 6. |
| Manual, instalación y dossier finales | Zamora mantiene `docs/uso/manual-usuario.md` y Salas `docs/operacion/instalacion-traspaso.md`/`docs/tecnica/dossier-tecnico.md` en Sprint 5. José recibe estos tres archivos al abrir Sprint 6; esquema, seguridad y respaldos conservan sus autores. |

**Secuencia SQL RF103:** la 0034 del PR #11 prepara seguridad de Fase 3; su integración y sus pruebas deben comprobarse. La 0035 reservada añade estructura/integridad sin eliminar todavía tablas puente utilizadas. Después se adaptan módulos, consultas y políticas RLS en archivos propios; Diego retira las tablas en una migración posterior con número libre, solo cuando no quedan consumidores ni datos sin tratamiento acordado.

**Contratos de archivos aprobados:** el servidor comprueba sesión/origen/permiso antes de emitir una URL privada. Una URL emitida es utilizable hasta cinco minutos aunque después se cierre sesión; no se promete revocación retroactiva. Retirar publicable bloquea nuevas consultas y firmas mediante endpoints dinámicos, sin rebuild ni caché obsoleta; las URLs anteriores terminan su vigencia máxima de cinco minutos. Una interrupción no confirma una Evidencia y debe comprobarse en Storage que no queda un objeto truncado.

### Cómo se evitan los choques

**Cada tarea tiene una persona responsable y una pareja revisora.** Quien ejecuta la tarea reproduce y corrige los fallos de su alcance, aunque afecten archivos creados por otra persona. Comunica los archivos compartidos que va a cambiar y coordina las ediciones simultáneas; no necesita transferir la corrección al autor original. Si el hallazgo supera el alcance de la tarea, se acuerda su asignación antes de duplicar trabajo. La revisión se hace sobre la tarea y el PR completo, con resultados reproducibles.

**El contrato se acuerda antes de repartir.** Al inicio de cada fase, las tres parejas se reúnen brevemente para fijar lo que van a compartir: nombres de tablas y columnas, esquemas de Zod, y las firmas de las funciones que una pareja va a consumir de otra. Ese acuerdo se escribe antes de empezar a programar. Con el contrato fijo, una pareja puede avanzar contra una interfaz que todavía no está implementada.

**Ramas.** Cada fase tiene una rama de integración, `integracion/fase-N`, creada desde `main` al abrir la fase. Cada pareja trabaja en la suya, `feat/fase-N-pareja-M`, creada desde la de integración. El flujo es:

```
main
 └── integracion/fase-0
      ├── feat/fase-0-pareja-1
      ├── feat/fase-0-pareja-2
      └── feat/fase-0-pareja-3
```

Las parejas integran a `integracion/fase-N` mediante pull request revisado por otra pareja, tan pronto como tienen algo estable, no al final de la fase. `main` recibe `integracion/fase-N` una sola vez, cuando el gate se aprueba. Así `main` siempre corresponde a un gate cerrado y las tres parejas se integran entre sí sin esperar.

Solo existen las ramas de la fase en curso. Las de las fases siguientes no se crean por adelantado: apuntarían a un `main` que habrá cambiado varios gates antes de que la fase arranque, y habría que recrearlas de todos modos. Una rama vacía que nadie usa es una invitación a commitear en el lugar equivocado.

### Apertura y cierre de una fase

Lo ejecuta el Product Owner. Es el mismo ritual cada vez.

**Al aprobar el Gate N** (cierre de la fase N):

```bash
git checkout main
git merge --no-ff integracion/fase-N -m "release: fase N cerrada (Gate N aprobado)"
git push origin main
git push origin --delete integracion/fase-N feat/fase-N-pareja-1 feat/fase-N-pareja-2 feat/fase-N-pareja-3
```

El `--no-ff` deja un commit de fusión que marca el cierre del gate en el historial. Las ramas de la fase cerrada se borran: todo lo que valía ya está en `main`.

**Al abrir la fase N+1**, inmediatamente después:

```bash
git checkout -b integracion/fase-N+1 main
git branch feat/fase-N+1-pareja-1 integracion/fase-N+1
git branch feat/fase-N+1-pareja-2 integracion/fase-N+1
git branch feat/fase-N+1-pareja-3 integracion/fase-N+1
git push -u origin integracion/fase-N+1 feat/fase-N+1-pareja-1 feat/fase-N+1-pareja-2 feat/fase-N+1-pareja-3
```

Y se avisa al equipo qué rama toma cada pareja. Nadie crea ramas de fase por su cuenta.

**Dentro de la fase**, cada pareja:

```bash
git checkout feat/fase-N-pareja-M
git pull                                   # al empezar el día
# ... trabajo, commits pequeños con el RF que cierran ...
git push
# cuando hay algo estable: pull request feat/fase-N-pareja-M → integracion/fase-N
git merge integracion/fase-N               # después de cada PR ajeno aprobado, para no divergir
```

Un pull request lo revisa una persona de **otra** pareja. Se aprueba cuando cumple la Definición de Terminado; no se aprueba por cortesía.

**Quién revisa a quién.** La rotación es fija, para que la revisión no dependa de quién esté conectado:

| Pull request de | Lo revisa y aprueba |
|---|---|
| Pareja 1 — Alan y Pablo | Pareja 2 — Bastián Salas o José |
| Pareja 2 — Bastián Salas y José | Pareja 3 — Bastián Zamora o Diego |
| Pareja 3 — Bastián Zamora y Diego | Pareja 1 — Alan o Pablo |

Nadie aprueba el trabajo de su propia pareja. La pareja revisora comprueba también los cambios de RLS, funciones de acceso y auditoría incluidos en la tarea. Puede solicitar apoyo de quien tenga contexto técnico, sin convertir ese apoyo en propiedad de un módulo ni sustituir la revisión independiente. Las participaciones adicionales registradas en PR históricos se conservan como antecedentes.

El PR de la migración de Diego sigue la rotación de la Pareja 3: revisión formal por Alan o Pablo y participación adicional de Bastián Salas para seguridad/RLS. Los PR de Bastián Salas siguen la rotación de la Pareja 2; no se considera revisor independiente de su propio código. Los revisores comprueban los criterios, la evidencia y las pruebas pertinentes.

### Qué debe acompañar a un pull request

Además de la Definición de Terminado, la pareja revisora comprueba las exigencias pertinentes al tipo de cambio de la tarea. Se aplican a cualquier integrante que haga ese cambio, independientemente de la pareja o del autor original del archivo.

**Toda pareja, en cualquier fase**

- `npm run check`, `npm run test` y `npm run db:test` en verde, y `npm run build` completo
- Los componentes de interfaz reutilizables viven en `src/components/ui/`: se reutiliza el existente o se crea el necesario dentro de la tarea, coordinando cambios simultáneos sin reservarlos a una pareja
- Commits pequeños que citen el RF o el RNF que cierran

**Si la tarea modifica datos o persistencia**

- La migración lleva el número siguiente al último de `supabase/migrations/`, verificado en el momento de crearla. Dos migraciones con el mismo número rompen el orden de aplicación
- `npm run db:reset` corre limpio desde cero, no solo sobre una base que ya tenía los cambios aplicados
- Si el esquema cambió, `npm run types:db` está ejecutado y `src/types/database.types.ts` viaja en el mismo pull request
- Si la tabla es nueva, queda declarado quién escribe sus políticas y en qué fase. Una tabla sin RLS activado no se integra
- `npm run seed:volumen` sigue cargando el volumen de referencia sobre una base recién reiniciada

**Si la tarea modifica seguridad, diseño o interfaz**

- Toda migración de políticas, funciones de acceso o auditoría llega con su prueba pgTAP, y esa prueba ejercita la política **sobre la tabla real**, no solo la función que la política invoca. Comprobar la función por separado deja pasar una política que llama a la función equivocada
- Los componentes nuevos del sistema de diseño llevan su prueba unitaria y consumen las variables de `globals.css`; ningún color escrito a mano
- Los controles táctiles miden 48 × 48 px (RNF11) y los formularios pasan a una columna bajo 768 px (RNF9)
- Si el cambio introduce un par de texto y fondo nuevo, `src/styles/contraste.test.ts` lo incluye (RNF34)

**Si la tarea modifica reglas de negocio o flujos de entrega**

- Cada dominio valida con un único esquema Zod en `src/modules/<dominio>/schemas.ts`, y ese esquema es la fuente de verdad del formulario, del servidor y de los tipos
- Los archivos de `src/actions/` verifican la sesión y delegan; un handler de más de treinta líneas indica lógica mal ubicada
- Toda regla de negocio nueva lleva su prueba unitaria en un `.test.ts` junto al código
- Cuando el pull request cierra una historia de usuario completa, incluye la prueba end-to-end del flujo

### Responsabilidades transversales

El reparto previo proporciona contexto y experiencia útil para pedir apoyo, sin asignar propietarios de partes de la aplicación. La tarea vigente determina quién ejecuta y entrega el cambio; la pareja revisora asignada lo valida. Haber construido una parte anteriormente no obliga a recibir todas sus correcciones futuras.

| Pareja | Frente de referencia del reparto previo | Contexto técnico |
|---|---|---|
| **1 — Alan y Pablo** | Datos y persistencia | Esquema, migraciones, almacenamiento de archivos y compilación de reportes |
| **2 — Bastián Salas y José** | Seguridad, diseño e interfaz | Políticas RLS, matriz de visibilidad, sistema de diseño, Manual de Marca y las vistas con más peso visual |
| **3 — Bastián Zamora y Diego** | Módulos de negocio y entrega | Autenticación, formularios de gestión, Indicadores/Donaciones, acceso de Invitado, auditoría y traspaso a la fundación |

**El sistema de diseño pertenece a la pareja 2 de forma permanente.** Eso incluye `src/styles/globals.css`, `src/components/ui/` y `src/components/layout/`. Las otras parejas los consumen pero no los modifican: si falta un componente o hay que ajustar uno, se le pide a la pareja 2. Es lo que evita que terminen con cuatro variantes distintas del mismo botón.

Como contrapartida, la pareja 2 entrega los componentes que las demás necesitan en los primeros días de cada sprint, no al final.

### Advertencia sobre la Fase 0

La Fase 0 es la única que no se puede repartir desde el primer momento. El esquema de datos es una pieza única, y si tres parejas escriben migraciones simultáneamente van a chocar constantemente.

Por eso la fase empieza con una sesión conjunta de las seis personas para definir el esquema completo: qué tablas hay, qué columnas lleva cada una y cómo se relacionan. El modelo y las reglas de datos están en [arquitectura.md](../tecnica/arquitectura.md), que es el contrato del resto de la fase. Recién ahí el trabajo se reparte en tres.

Saltarse esa sesión no ahorra tiempo: lo gasta después resolviendo conflictos.

Un segundo punto sobre esta fase: la pareja 2 lleva a la vez las políticas RLS y las fundaciones del sistema de diseño. Son cargas altas, pero de naturaleza distinta y por eso conviven bien. El trabajo de diseño de la Fase 0 es sobre todo eso, diseño: traducir el Manual de Marca a variables de color, tipografía y espaciado, y maquetar las pantallas de la Fase 1. No compite por las mismas horas de concentración que escribir políticas de seguridad en SQL. Aun así, si a mitad del sprint se nota que no cabe, lo primero que se mueve a otra pareja son los componentes de interfaz, nunca las pruebas pgTAP.

---

## Calendario vigente — Sprints 3 a 6

| Sprint / Fase | Fechas de 2026 | Alcance |
|---|---|---|
| 3 | 7–16 de octubre | Adaptación RF103, Evidencias, Indicadores, Donaciones y Storage |
| 4 | 19–23 de octubre | Dashboard, seguimiento y generador PDF para medir RNF17 |
| 5 | 26–30 de octubre | Cierre funcional, Reportes, Vercel/Supabase Cloud y dossier |
| 6 | 2–6 de noviembre | QA, correcciones y H6-CIERRE; sin funcionalidades nuevas |

Doce tareas técnicas y dos por integrante en cada sprint. Gates 0–2 conservan su evidencia histórica; el calendario no aprueba automáticamente ningún gate. Los hitos administrativos del 20 y 23 de noviembre se distinguen del término técnico del 6.

## Infraestructura, datos y documentación

**Entrega acordada:** aplicación en Vercel con Supabase Cloud, URL pública operativa y traspaso documentado de las cuentas de servicios y de Administrador a la persona designada por FGE (RNF41). Se continúa con Supabase durante el desarrollo. TDT Media Tech y el equipo de la Fundación ejecutarán después la migración a su infraestructura AWS. No se adapta el despliegue a AWS ahora ni se exige esa migración para el Gate 5.

**Datos de prueba:** usar datos ficticios o semilla en desarrollo, pruebas y demostraciones, incluidos archivos e imágenes. No utilizar datos reales de beneficiarios o donantes hasta definir y autorizar su entorno y tratamiento. Los registros y cuentas de demostración se distinguen de los catálogos institucionales y las cuentas necesarias para la entrega operativa; no se ejecutan limpiezas indiscriminadas sobre datos de origen no comprobado.

**Inventario progresivo:** cada pareja documenta los servicios y dependencias que incorpora con su tarea: finalidad, configuración necesaria y ubicación en el código. Distinguir implementado, configurado y previsto. Incluir PostgreSQL, Auth/sesiones, Storage, Edge Functions, API de datos/RPC, funciones y RLS dependientes de la identidad, y despliegue Vercel. Realtime u otros servicios se documentan según el uso comprobado, no solo porque estén habilitados.

Diego y Bastián Zamora consolidan el dossier de Fase 5 con los aportes de las demás parejas. Se documentan nombres de variables y procedimientos sin publicar credenciales en el repositorio. La fecha y las equivalencias de servicios para AWS se definirán posteriormente con TDT/Fundación.

---

## Contexto de trabajo por fase

Cada fase incluye un apartado **Contexto de trabajo**: la descripción de qué se construye, por qué, y bajo qué restricciones.

Existe para que quien tome una fase no tenga que reconstruir desde cero las decisiones ya tomadas, y para que las restricciones técnicas que costó descubrir no se vuelvan a descubrir a mitad del sprint.

### Cómo usarlo

1. Verificar que el gate de entrada de la fase esté aprobado antes de empezar.
2. Leerlo completo antes de escribir código. Las restricciones importantes vienen explicadas con su razón, no solo enunciadas.
3. Trabajar en la rama de la pareja (`feat/fase-N-pareja-M`) e integrar a `integracion/fase-N` por pull request.
4. Aplicar la Definición de Terminado a cada tarea antes de darla por cerrada.

### Alcance

Este apartado describe el trabajo; no reemplaza al gate. Cuando el contexto y los criterios del gate parezcan contradecirse, manda el gate.

---

## Mapa de dependencias

Ninguna fase empieza sin el gate anterior aprobado. Los rombos son los gates.

```mermaid
graph TD
    F0["Fase 0 — Base<br/>esquema · RLS · auth · auditoría"]
    G0{"Gate 0"}
    F1["Fase 1 — Jerarquía<br/>organizaciones · programas · planes"]
    G1{"Gate 1"}
    F2["Fase 2 — Terreno<br/>diagnóstico · legal · acciones · actas"]
    G2{"Gate 2"}
    F3["Fase 3 — Adaptación y evidencias<br/>modelo · RF103 · archivos · indicadores · donaciones"]
    G3{"Gate 3"}
    F4["Fase 4 — Visualización<br/>dashboard · semáforo · seguimiento"]
    G4{"Gate 4"}
    F5["Fase 5 — Cierre histórico<br/>reportes · institucional · invitados · auditoría · entrega"]
    G5{"Gate 5"}
    FIN["Entrega<br/>20 y 23 de noviembre"]

    F0 --> G0 --> F1 --> G1 --> F2 --> G2
    G2 --> F3 --> G3
    G2 --> F4 --> G4
    G3 --> F5
    G4 --> F5
    F5 --> G5 --> FIN
```

**Cómo se lee:** cada fase desemboca en su gate, y el gate habilita la fase siguiente. Las fases 3 y 4 pueden avanzar en paralelo desde Gate 2; Fase 5 exige ambos gates. El bloque de adaptación empieza en Fase 3: puede avanzar trabajo independiente, pero ninguna funcionalidad dependiente del modelo modificado se integra antes de comprobar el cierre del bloque.

### Requisitos de entrada resumidos

| Fase | Para entrar necesita | Habilita al cerrar |
|---|---|---|
| 0 — Base | — | Gate 0 |
| 1 — Jerarquía | Gate 0 | Gate 1 |
| 2 — Terreno | Gate 1 | Gate 2 |
| 3 — Adaptación y evidencias | Gate 2; bloque inicial verificado para integrar trabajo dependiente | Gate 3 |
| 4 — Visualización | Gate 2; bloque de adaptación verificado para integrar consultas dependientes | Gate 4 |
| 5 — Cierre | Gates 3 y 4 | Gate 5 |

---

## Trazabilidad de requerimientos por fase

Asignación principal de requisitos vigentes. RF78 queda excluido; su evidencia anterior se conserva en Gate 1. RF103 se asigna solo a Fase 3. Las revalidaciones no duplican la asignación.

| Fase | Historias | Requerimientos funcionales | Requerimientos no funcionales |
|---|---|---|---|
| **0 — Base** | HU01, HU02, HU04, HU06 · HU05 (parcial) | RF01-RF08, RF64, RF66, RF67, RF68, RF96 | RNF1-RNF5, RNF7, RNF23, RNF24, RNF26, RNF30, RNF38 |
| **1 — Jerarquía** | HU03, HU08, HU09, HU10, HU13, HU14 | RF13-RF15, RF18-RF26, RF33-RF36, RF71-RF75, RF79 | RNF8-RNF12, RNF25, RNF27, RNF29, RNF34 |
| **2 — Terreno** | HU11, HU12, HU15, HU16, HU17 | RF27-RF32, RF37-RF45, RF76, RF77, RF80, RF81, RF82 | RNF20, RNF22, RNF28 |
| **3 — Adaptación y evidencias** | HU18, HU19, HU20 · HU05 (acceso documental) · HU03, HU05 y HU15 (RF103) | RF46-RF56, RF83-RF85, RF97-RF99, RF103 | RNF18, RNF19, RNF21, RNF36, RNF37, RNF39, RNF43 |
| **4 — Visualización** | HU07, HU21 · HU22 (base técnica PDF) | RF16, RF17, RF57-RF60, RF90 | RNF13-RNF17 |
| **5 — Cierre** | HU22, HU23, HU24, HU25 · HU05 (cierre) | RF09-RF12, RF61-RF63, RF65, RF69, RF70, RF86-RF89, RF91-RF95, RF100-RF102 | RNF6, RNF31-RNF33, RNF35, RNF40, RNF41, RNF42, RNF44 |

**Revalidaciones en Fase 3:** RF19-RF21 (navegación, catálogo y filtro), RF33-RF34 (consulta mediante Planes y creación sin asociación previa), cierre de Programas y catálogo de líneas (RF14-RF15, RF72), integridad, auditoría y concurrencia de Planes y Acciones afectados. Su asignación principal permanece en la matriz; los gates históricos no aprueban estas adaptaciones.

**HU05 se reparte entre tres fases.** La escritura general y la inmutabilidad de la auditoría van en la Fase 0 (RF64, RF96); el acceso auditado a documentos personales se implementa junto con Storage en la Fase 3 (RF97, RNF39); la pantalla de consulta filtrable es interfaz de administración y va en la Fase 5 (RF65).

La auditoría de añadir, cambiar o quitar la línea de una Acción se comprueba junto con RF103 en Fase 3.

**Requerimientos transversales.** RNF42 (leyes de protección de datos de los tres países) condiciona el diseño desde la Fase 0, pero se verifica en la Fase 5. RNF44 (batería de pruebas) se construye en cada fase y se comprueba completo en el Gate 5.

---

## Fase 0 — Base

> **Requisito de entrada:** ninguno. Es la fase inicial del proyecto.

**No entrega pantallas de gestión territorial.** Es cimiento. Lo único visible al cerrarla son las pantallas mínimas de administración —cuentas, países y coberturas— sin las cuales no se puede crear el primer usuario.

Se construye completa antes de escribir la primera pantalla de gestión. Si el aislamiento por país no está probado, todo lo que se construya encima habrá que auditarlo después.

### Cubre

| | Identificadores |
|---|---|
| **Historias** | HU01, HU02, HU04, HU06 · HU05 parcial (escritura de auditoría) |
| **Funcionales** | RF01, RF02, RF03, RF04, RF05, RF06, RF07, RF08, RF64, RF66, RF67, RF68, RF96 |
| **No funcionales** | RNF1, RNF2, RNF3, RNF4, RNF5, RNF7, RNF23, RNF24, RNF26, RNF30, RNF38 |

| Módulo | Contenido | Requerimientos |
|---|---|---|
| Migraciones | `paises`, `perfiles`, `cobertura_temporal`, `auditoria`; columnas `pais_id` y `eliminado_en` en las tablas de gestión | RF04, RNF24, RNF26, RNF30 |
| Políticas RLS | Aislamiento por país y cobertura temporal vigente | RF05, RF07, RNF3, RNF38 |
| `modules/auth` | Sesión, roles, bloqueo por intentos fallidos, recuperación de contraseña | RF01, RF02, RNF2, RNF4, RNF23 |
| `modules/usuarios` | Cuentas de Coordinador, cuenta única de Administrador | RF03, RF68 |
| `modules/coberturas-temporales` | Otorgamiento, extensión y revocación anticipada | RF06, RF08, RF66, RF67 |
| `middleware.ts` | Protección de rutas `/app` y `/admin` | RF05 |
| Trigger de auditoría | Registro automático e inmutable de las operaciones de RF64 | RF64, RF96 |
| `supabase/tests/` | Pruebas pgTAP de las políticas | RNF38 |

### Reparto del trabajo

Requiere la sesión conjunta previa de definición del esquema (ver «Equipo y reparto del trabajo»). Fijado el contrato, el trabajo se divide así:

| Pareja | Frente | Requerimientos que cierra | Archivos propios |
|---|---|---|---|
| **1 — Alan y Pablo** | Esquema de datos: migraciones de tablas, tipos e índices, datos semilla y generación de tipos TypeScript | RF04 · RNF24, RNF26, RNF30 | `supabase/migrations/0001_*.sql` a `0010_*.sql`, `supabase/seed.sql`, `src/types/` |
| **2 — Bastián Salas y José** | Seguridad en la base: función de acceso por país, políticas RLS, trigger de auditoría y pruebas pgTAP. Además, fundaciones del sistema de diseño | RF05, RF07, RF64, RF96 · RNF1, RNF3, RNF5, RNF38 | `supabase/migrations/0011_*.sql`, `0012_*.sql`, `supabase/tests/`, `src/styles/globals.css`, `src/assets/manual-marca/` |
| **3 — Bastián Zamora y Diego** | Autenticación y administración de cuentas: login, recuperación, middleware, roles, gestión de Coordinadores, países y coberturas temporales | RF01, RF02, RF03, RF06, RF08, RF66, RF67, RF68 · RNF2, RNF4, RNF7, RNF23 | `src/modules/auth/`, `src/modules/usuarios/`, `src/modules/coberturas-temporales/`, `src/middleware.ts`, `src/pages/login.astro`, `src/pages/restablecer-password/`, `src/pages/admin/usuarios/`, `src/pages/admin/paises/`, `src/pages/admin/coberturas/`, `src/layouts/` |

La pareja 2 depende de que existan las tablas de la pareja 1, pero puede escribir las políticas y las pruebas contra los nombres acordados en el contrato antes de que las migraciones estén aplicadas.

La pareja 3 construye la estructura de los layouts; la apariencia la define la pareja 2 a través de las variables de `globals.css`. Mientras el Manual de Marca no llegue de la contraparte, se trabaja con valores provisionales y se reemplazan después en un solo lugar.

### Pruebas del sprint 0

Las pruebas pgTAP de esta fase se escriben **antes** que las políticas, no después.

| Qué se prueba | Casos |
|---|---|
| Lectura multipaís (pgTAP) | Coordinador de Chile lee Chile, Argentina y Uruguay (RF05c); Invitado activo lee; cuenta desactivada y token sin perfil no leen |
| Escritura y cobertura (pgTAP) | Coordinador de Chile escribe en Chile y no en Argentina; con cobertura vigente escribe; vencida no; futura no; extendida vuelve a escribir; revocada deja de hacerlo |
| Escritura denegada (pgTAP) | Coordinador no puede insertar ni modificar fuera de su país; Invitado no puede escribir en ninguna tabla |
| Trigger de auditoría (pgTAP) | Alta, modificación y baja quedan registradas con usuario, rol, fecha, país, IP y registro afectado |
| Auditoría inmutable (pgTAP) | Un `UPDATE` o `DELETE` sobre la tabla de auditoría es rechazado incluso para el Administrador |
| Cuenta única de Administrador (pgTAP) | No se puede desactivar la última cuenta con rol de Administrador; un Coordinador no puede cambiar su propio rol |
| Resolución de sesión (Vitest) | El middleware asigna rol y país correctos; sin sesión deja `user` en `null` |
| Bloqueo por intentos (Vitest) | Tres intentos fallidos bloquean el cuarto durante quince minutos |

**Lectura histórica:** el Gate 0 conserva la evaluación del modelo vigente en esa fecha, no acredita la adaptación posterior ni RF103 y mantiene los pendientes registrados.

### Gate 0

**Aprobado (GO) el 21 de septiembre de 2026**, evaluado sobre `integracion/fase-0` con las tres ramas de pareja fusionadas. Batería: 85 casos pgTAP, 56 unitarios, 4 end-to-end, `npm run check` sin errores ni avisos, `npm run build` completo.

**Revalidado el 24 de septiembre de 2026** después de integrar los avances de la Fase 0 en la rama de la pareja 3: 138 casos pgTAP, 70 unitarios y 24 end-to-end en perfiles de escritorio y móvil. En la revalidación el acceso auditado a documentos personales (RF97, RNF39) pasó a la Fase 3, donde se construye la descarga con URL firmada.

- [x] Batería completa en verde: `npm run db:test`, `npm run test` y `npm run test:e2e`
- [x] Las pruebas pgTAP cubren al menos estos tres casos: un Coordinador de Chile no escribe en Argentina; con cobertura temporal vigente sí escribe; con cobertura vencida vuelve a no escribir. La lectura es multipaís (RF05c) — `supabase/tests/01`, `02` y `10`
- [x] La cobertura temporal se revoca sola al vencer, sin intervención manual (RF07) — `tiene_cobertura_vigente()` compara contra `fecha_local_pais()`; casos vencida y futura en `tests/02`; en pantalla, `modules/coberturas-temporales/estado.ts` aplica la misma regla
- [x] La cobertura se puede extender conservando la fecha anterior, y revocar anticipadamente, quedando ambas operaciones auditadas (RF66) — `tests/02` (comportamiento), `tests/06` (auditoría) y `modules/coberturas-temporales/mutations.ts`
- [x] Login funciona para los tres roles con cuenta: Administrador, Coordinador e Invitado — cuentas de `supabase/seed.sql` (`admin@fge.org`, `coord.cl@fge.org`, `invitado@fge.org`, contraseña `fge2026`), verificadas contra el stack local
- [x] Un mensaje de credenciales inválidas no revela si falló el correo o la contraseña (RNF4) — `MENSAJE_CREDENCIALES_INVALIDAS` en `src/modules/auth/session.ts`; misma respuesta para correo inexistente y contraseña errónea. Tres intentos fallidos bloquean el cuarto (`0016`, `bloqueo.test.ts`)
- [x] `/app` y `/admin` redirigen a login sin sesión — `e2e/smoke.spec.ts` y `src/modules/auth/rutas.test.ts`
- [x] Un Coordinador que intenta entrar a `/admin` es rechazado — `rutas.test.ts`; verificado en el stack local (redirige a `/app`); las Actions de administración responden 403
- [x] No se puede desactivar la última cuenta de Administrador ni autoasignarse el rol (RF68) — `0018_ultimo_administrador.sql`, `tests/03` y `tests/07`; el alta desde la plataforma solo crea Coordinadores (`0019`, `tests/08`)
- [x] El trigger de auditoría registra las operaciones de RF64 con usuario, rol, fecha, país e IP — `0013_auditoria.sql` (función) y `0017_triggers_auditoria.sql` (instalación sobre 26 tablas); `tests/06`
- [x] Los registros de auditoría no admiten modificación ni borrado por ningún rol (RF96) — `tests/04`
- [x] Las fechas límite están declaradas `DATE`, no `TIMESTAMP` (RNF30) — las doce columnas de fecha límite del esquema son `date`; `accesos_invitado.vencimiento` es `timestamptz` a propósito, porque las 24 h del Invitado son un instante y no un día
- [x] `npm run types:db` ejecutado: `src/types/database.types.ts` ya no es el placeholder permisivo — 29 tablas y las funciones de `0016` y `0019`
- [x] Datos semilla cargados con el volumen de referencia: 3 países, 50 organizaciones, 300 planes y 2.000 acciones — desde la Fase 1 viven en `scripts/seed-volumen.sql` (`npm run seed:volumen`: 50 organizaciones, 300 planes y 2.100 acciones) y no en `seed.sql`, que quedó con los datos de trabajo diario (22 organizaciones, sin planes)

**Lo que hubo que resolver en la integración.** Los módulos `usuarios`, `paises` y `coberturas-temporales` de la pareja 3 se habían escrito contra el placeholder permisivo de tipos, no contra el contrato de `0001_acceso_base.sql`: consultaban tablas y columnas inexistentes y `npm run check` arrojaba 48 errores. Se reescribieron sobre las tablas reales conservando la estructura de pantallas. Para crear una cuenta de Auth sin usar `service_role` desde `src/`, el alta de Coordinador pasa por la función `crear_coordinador` (`0019`), ejecutable solo por el Administrador.

Además: la función de auditoría existía pero no estaba instalada en ninguna tabla (`0017`); nada impedía dejar el sistema sin Administrador (`0018`); `registrar_login_exitoso` y `registrar_logout` eran ejecutables por `anon` con cualquier `user_id`, lo que permitía limpiar el bloqueo de RNF4 de una cuenta ajena (guarda con `auth.uid()` en `0016`); las cuentas de `seed.sql` no podían iniciar sesión; y `seed:auth` chocaba con el seed al intentar crear un segundo Administrador.

**Protección del bloqueo.** El login pasa por `supabase/functions/auth-login`; las funciones que consultan o incrementan intentos solo son ejecutables con `service_role`. El navegador recibe siempre el mismo mensaje genérico, y una cuenta inactiva no obtiene una sesión útil.

**Corregido después del gate — aislamiento de escritura.** `0014_rls_gestion.sql` autorizaba la escritura de organizaciones, planes y acciones con `puede_leer_pais()` en lugar de `puede_escribir_pais()`. Como la lectura es multipaís (RF05c), la comprobación se cumplía siempre y un Coordinador de Chile podía crear y editar registros de Argentina, en contra de RNF3. El gate no lo detectó porque las pruebas pgTAP comprobaban las funciones de acceso de forma aislada, nunca que las políticas las invocaran; `supabase/tests/05` pasaba por un motivo equivocado, al usar un usuario inexistente. La migración `0021` corrige las tres políticas, revoca `DELETE` sobre las tablas de gestión (RNF26) y deja la escritura de Programas Institucionales solo en manos del Administrador, que antes aceptaba cualquier cuenta con sesión, incluido un Invitado. `supabase/tests/10` verifica el aislamiento sobre las tablas reales.

**Corregido después del gate — tablas sin RLS.** Diecinueve tablas del esquema nunca tuvieron RLS activado: `0012` cubrió las de acceso y `0014` solo cuatro de gestión. Una política sobre una tabla con RLS apagado se ignora por completo, de modo que cualquier cuenta con sesión podía leer, escribir y borrar en ellas; se comprobó con una sesión de Invitado sobre `indicadores`, que insertaba y borraba sin resistencia, en contra de RNF3. La migración `0022` activa RLS en todas, da política a `lineas_accion`, `organizacion_programa` y `organizacion_linea_accion` —que la Fase 1 necesita para RF33, RF72 y RF78— y deja las demás sin política, que es la postura segura: sin política no hay acceso. Cada fase declara las suyas al construir sus pantallas. `supabase/tests/11` lo verifica, e incluye un caso que falla si alguna tabla vuelve a quedar con RLS desactivado.

**Corregido en la Fase 1 — país declarado por el cliente.** Las políticas de escritura evaluaban `puede_escribir_pais(pais_id)` sobre la columna que envía el cliente, y nada obligaba a que coincidiera con la del registro padre. Un Coordinador de Chile podía crear, con una petición directa, un Plan con `pais_id` de Chile colgado de una Organización argentina; se comprobó sobre el stack local. La interfaz no lo permitía, porque `crearPlan()` toma el país de la Organización, pero la frontera es la base. La migración `0025` agrega un trigger que fija `pais_id` desde el padre en planes, acciones, actas, compromisos, diagnósticos, expedientes legales y donaciones; como RLS evalúa `WITH CHECK` sobre la fila ya modificada por los triggers, la petición cruzada se rechaza. Si una Organización cambia de país, su rama la sigue. `supabase/tests/16` lo verifica con sesión de Coordinador sobre las tablas reales; sin el trigger, el primer caso vuelve a aceptar la inserción.

**Cerrado después del gate.** El riesgo que quedaba anotado —`registrar_login_fallido` ejecutable por `anon`, de modo que quien conociera un correo podía bloquearlo quince minutos— se resolvió con el aporte que la pareja 3 entregó tras el cierre: el inicio de sesión pasa por la Edge Function `auth-login`, que consulta el bloqueo y registra los intentos con `service_role`, y la migración `0020` revoca esas funciones a `anon` y a `authenticated`. La misma migración agrega el registro de los cambios de rol que pide RNF7. Verificado en `supabase/tests/09` y en `e2e/auth.spec.ts`.

### Contexto de trabajo — Fase 0

La Fase 0 construye la base del sistema: el esquema de datos, la seguridad y el inicio de sesión. No entrega pantallas de gestión, y eso es deliberado. Si el aislamiento de información entre países no queda resuelto y probado ahora, cualquier pantalla que se construya después habrá que auditarla de nuevo.

**Esquema de datos.** En `supabase/migrations/` se crean, en el orden que fija `docs/tecnica/arquitectura.md`, las tablas de países (nombre, código telefónico y zona horaria, según RF04), de perfiles ligada a `auth.users` (rol, país asignado y estado de la cuenta), de `cobertura_temporal` y de auditoría. Toda tabla de gestión lleva además las columnas `pais_id` y `eliminado_en`.

Las columnas de fecha límite se declaran `DATE`, nunca `TIMESTAMP`. El sistema opera en tres zonas horarias, y guardar un instante en lugar de un día de calendario hace que una acción se calcule como vencida un día antes o después según dónde esté el servidor. Los registros de auditoría sí conservan fecha, hora y zona.

**Cobertura temporal.** La tabla lleva coordinador, país, motivo, fecha de inicio, fecha de término, la fecha de término anterior —para conservar el rastro al extender— y la marca de revocación anticipada. Extender es registrar una fecha nueva; revocar es marcar `revocada_en`. Ambas operaciones quedan auditadas. El sistema no admite compartir credenciales para cubrir una ausencia: la cobertura temporal es la única vía (RF67).

**Seguridad.** RLS se habilita en todas las tablas. Las piezas centrales son tres funciones `SECURITY DEFINER` con firma fija: `es_administrador()`, `puede_leer_pais(pais_id)` y `puede_escribir_pais(pais_id)`. La lectura es multipaís para toda cuenta activa (RF05c). La escritura es donde vive el aislamiento: país asignado o cobertura vigente ese día, medida en la fecha local del país autorizado para respetar el corte de las 23:59 (RF07). Resuelto así, la cobertura caduca sola al llegar su fecha de término, sin que nadie tenga que acordarse de revocarla.

**Auditoría.** El trigger se instala sobre las tablas de gestión y registra exactamente las operaciones que enumera RF64. Vive en la base de datos precisamente para que resulte imposible saltárselo desde la aplicación por omisión. La tabla no concede `UPDATE` ni `DELETE` a ningún rol, incluido el Administrador (RF96). El registro específico del acceso a documentos personales (RF97) se incorpora en Fase 3, junto con la descarga mediante URL firmada.

**La cuenta de Administrador.** Es única y no se asigna a los Coordinadores. Ningún Coordinador puede modificar su propio rol ni el de otro, y el sistema impide desactivar la última cuenta activa con ese rol. La custodia queda definida en el acta de entrega.

**Pruebas.** Las pruebas pgTAP van en `supabase/tests/` y se escriben antes de dar por buena cada política. Como mínimo cubren: un Coordinador de Chile no puede escribir en Argentina; con una cobertura vigente sí puede; con una vencida vuelve a no poder; con una que aún no empieza tampoco; extendida y revocada se comportan como corresponde; y un Invitado no puede escribir en ninguna tabla.

**Autenticación y datos de prueba.** El inicio de sesión y la recuperación de contraseña se implementan con Supabase Auth. El enlace de restablecimiento es de un solo uso y dura treinta minutos (RF02), y la respuesta en pantalla es idéntica exista o no la cuenta, para no permitir enumerar correos. `supabase/seed.sql` se completa con el volumen de referencia que usarán las mediciones de rendimiento de la Fase 4. Con el esquema listo, `npm run types:db` reemplaza el placeholder de `src/types/database.types.ts` por los tipos reales.

**Fuera de alcance.** Pantallas de organizaciones, planes o actas, dashboard y sitio público: pertenecen a fases posteriores.

**Reglas que aplican durante toda la fase.** El cliente `service_role` (`src/lib/supabase/admin.ts`) ignora por completo las políticas de seguridad de la base de datos, y solo puede usarse desde `scripts/` y `supabase/functions/`; nunca desde `src/pages/`, `src/actions/`, `src/modules/`, `src/components/` ni el middleware. Si una política bloquea una consulta que debería funcionar, la política está mal escrita y hay que corregirla: saltarla con `service_role` rompe el aislamiento entre países sin que nada en pantalla lo delate.

La autorización real vive en las políticas RLS de PostgreSQL. El middleware solo decide redirecciones y no debe tratarse como frontera de seguridad. Cada dominio valida con un único esquema Zod en `src/modules/<dominio>/schemas.ts`, que es la fuente de verdad para el formulario, el servidor y los tipos. Los archivos de `src/actions/` son una capa delgada que verifica la sesión y delega en el módulo correspondiente; un handler de más de treinta líneas indica lógica mal ubicada.

Toda regla de negocio nueva lleva su prueba unitaria en un archivo `.test.ts` junto al código que prueba, y antes de dar la fase por terminada deben pasar `npm run check`, `npm run test` y `npm run build`.

---

## Fase 1 — Jerarquía

> **Requisito de entrada: Gate 0 aprobado.** Sin el aislamiento por país probado en pgTAP, cualquier pantalla que se construya habrá que auditarla de nuevo después.

Primera fase con pantallas de gestión. Al terminarla ya hay algo que mostrarle a la clienta.

**Alcance actualizado:** las descripciones corresponden al modelo aprobado. Los cambios de consulta, navegación y creación se implementan y revalidan en el bloque inicial de Fase 3; Gate 1 conserva la evaluación anterior.

### Cubre

| | Identificadores |
|---|---|
| **Historias** | HU03, HU08, HU09, HU10, HU13, HU14 |
| **Funcionales** | RF13, RF14, RF15, RF18, RF19, RF20, RF21, RF22, RF23, RF24, RF25, RF26, RF33, RF34, RF35, RF36, RF71, RF72, RF73, RF74, RF75, RF79 |
| **No funcionales** | RNF8, RNF9, RNF10, RNF11, RNF12, RNF25, RNF27, RNF29, RNF34 |

| Módulo | Contenido | Historias | Requerimientos |
|---|---|---|---|
| `programas` | Los seis Programas Institucionales, con líneas de acción y resultado esperado por línea | HU03 | RF13-RF15, RF71-RF73 |
| `organizaciones` | Ficha, contactos con tipo y titular, objetivos acordados, archivo histórico | HU09, HU10 | RF22-RF26, RF75 |
| `lineas-accion` | Catálogo de líneas de cada Programa y resultado esperado por línea | HU03 | RF72 |
| Programas de una Organización | Consulta mediante los Planes de la Organización, sin asociación directa | HU13 | RF33 |
| `planes` | Vínculo Organización–Programa obligatorio, múltiples intervenciones para la misma combinación y avance | HU14 | RF34-RF36, RF79 |
| Navegación | Breadcrumbs, selector de país, buscador insensible a acentos | HU08 | RF18-RF21, RF74 |

### Reparto del trabajo

Contrato previo: esquemas de Zod de organización, programa, línea de acción y plan, más el inventario de componentes de interfaz que las tres parejas van a necesitar.

| Pareja | Frente | Requerimientos que cierra | Archivos propios |
|---|---|---|---|
| **1 — Alan y Pablo** | Organizaciones: ficha, listado, búsqueda, archivo histórico, objetivos acordados y consulta de Programas mediante Planes | RF33, RF20, RF22, RF23, RF24, RF25, RF26, RF75 · RNF28 (campos numéricos de la ficha) | `src/modules/organizaciones/`, `src/components/organizaciones/`, `src/pages/app/organizaciones/index.astro`, `nueva.astro`, `[id]/index.astro` |
| **2 — Bastián Salas y José** | Sistema de diseño y navegación: biblioteca de componentes, shell de la aplicación, breadcrumbs, selector de país y buscador | RF18, RF19, RF21, RF74 · RNF8, RNF9, RNF10, RNF11, RNF12, RNF27, RNF29, RNF34 | `src/components/ui/`, `src/components/layout/`, `src/styles/globals.css` |
| **3 — Bastián Zamora y Diego** | Catálogo global de Programas y sus líneas, y Planes sin asociación directa previa | RF13, RF14, RF15, RF34, RF35, RF36, RF71, RF72, RF73, RF79 · RNF25 | `src/modules/programas/`, `src/modules/lineas-accion/`, `src/modules/planes/`, `src/components/programas/`, `src/components/planes/`, `src/pages/admin/programas/`, `src/pages/app/planes/` |

La pareja 2 entrega primero los componentes de formulario, tabla y badge, que son los que bloquean a las otras dos, y después el shell de navegación.

La búsqueda insensible a acentos (RF20) se resuelve con una columna generada en PostgreSQL, no en JavaScript: normalizar en el servidor obligaría a traer todas las filas. La pareja 1 la pide a la pareja 3 como migración adicional si no quedó en la Fase 0.

### Pruebas del sprint 1

| Qué se prueba | Casos |
|---|---|
| `organizaciones/schemas.ts` (Vitest) | Acepta una organización válida; rechaza nombre vacío, correo mal formado y beneficiarios negativos |
| Contactos con titular (Vitest) | Exige tipo de teléfono y titular; el correo admite la marca «No posee» y se puede reemplazar después |
| Tipo «Otra» (Vitest) | Sin especificar el tipo el registro se rechaza; el texto se limita a 50 caracteres |
| Archivo histórico (Vitest) | Una Organización histórica no aparece en el listado activo ni en el conteo; conserva sus antecedentes |
| `programas/schemas.ts` (Vitest) | Exige objetivo general, al menos un objetivo específico y al menos una línea de acción con su resultado esperado |
| Programa cerrado (Vitest) | No se ofrece al crear un Plan; los Planes previos siguen consultables |
| `planes/schemas.ts` (Vitest) | Rechaza un plan sin organización o sin programa, y una fecha de término anterior al inicio |
| Modelo actualizado (pgTAP/Playwright, revalidación en Fase 3) | Plan sin asociación previa; varios de la misma combinación; Programas consultados mediante Planes sin duplicados; Organización sin Planes; filtro e historial de Programas cerrados |
| Avance del plan (Vitest) | Sin acciones da 0 %; todas cumplidas da 100 %; las canceladas no cuentan en el denominador |
| Búsqueda (Vitest) | «maipu» encuentra «Maipú»; «MAIPÚ» también |
| Aislamiento en la interfaz (Playwright) | `aislamiento-pais.spec.ts`: un Coordinador de Chile ve organizaciones de Argentina pero la interfaz no le ofrece editarlas y el servidor rechaza el intento |
| Navegación (Playwright) | Los breadcrumbs reflejan la ruta y el salto a un nivel superior funciona; el país y los filtros se conservan al cambiar de vista |

**Lectura histórica:** el Gate 1 conserva la evaluación del modelo vigente en esa fecha, no acredita la adaptación posterior ni RF103 y mantiene los pendientes registrados.

### Gate 1

**Evaluado el 28 de septiembre de 2026** sobre `integracion/fase-1`, con los pull requests de las tres parejas fusionados (#4, #6 y #7). Batería: 169 casos pgTAP, 182 unitarios y 42 end-to-end en perfiles de escritorio y móvil, estables en dos corridas seguidas; `npm run check` sin errores ni avisos y `npm run build` completo. `npm audit --omit=dev` sin vulnerabilidades; la única que informa `npm audit` está en `fast-uri`, dependencia de la herramienta `@astrojs/check` y ausente del código que se despliega.

- [x] Batería completa en verde: `npm run db:test`, `npm run test` y `npm run test:e2e`
- [x] Se navega la jerarquía completa: País → Organización → Programa → Plan → Acción (RF19) — del selector de país al listado, a la ficha, a sus Programas y a sus Planes (`e2e/navegacion.spec.ts`, `e2e/organizaciones.spec.ts`). El nivel Acción llega con sus pantallas en la Fase 2; las migas y la navegación de RF21 ya lo contemplan
- [x] Los breadcrumbs reflejan la ubicación y permiten saltar a niveles superiores — `e2e/navegacion.spec.ts`; la raíz es el país del registro mostrado, no el consultado
- [x] Toda vista de un Plan muestra el nombre de la Organización y del Programa (RF74) — `EncabezadoPlan` en el detalle del Plan
- [x] Los seis Programas Institucionales están cargados como datos, no en el código (RF71) — migración `0024`; `tests/12`
- [x] Cada línea de acción tiene su propio resultado esperado (RF72) — `0024`; `tests/12`
- [x] Al asociar un Programa se pueden seleccionar solo algunas de sus líneas de acción, y agregar más después sin perder el avance (RF78) — `e2e/vinculacion-programas.spec.ts`
- [x] La ficha de Organización exige tipo y titular del teléfono, y titular del correo (RF22) — `organizaciones/schemas.test.ts` y `e2e/organizaciones.spec.ts`
- [x] Un Coordinador consulta organizaciones de otro país pero no puede modificarlas, **verificado desde la interfaz y con una petición directa al servidor** — `e2e/aislamiento-pais.spec.ts`; la petición directa de alta responde 403 y la de edición no modifica nada. `tests/16` cubre además el país declarado por el cliente (`0025`)
- [x] La prueba `e2e/aislamiento-pais.spec.ts` pasa
- [x] Los formularios se ven y se usan bien en el perfil móvil de Playwright, con controles de 48 × 48 px (RNF11) — `e2e/organizaciones.spec.ts` mide todos los controles del formulario y comprueba que no hay desplazamiento horizontal
- [x] El contraste cumple WCAG 2.1 AA verificado con herramienta automatizada (RNF34) — `src/styles/contraste.test.ts`: 21 pares de texto a 4,5:1 y 3 de bordes y foco a 3:1 (WCAG 1.4.11), sobre los colores del Manual de Marca
- [ ] **Validado con la clienta:** los campos de la ficha corresponden a lo que ella necesita registrar — pendiente; se presenta en la próxima reunión con la Fundación

**Lo que hubo que resolver en la integración.**

- **Selector de país.** La pareja 3 había montado un selector que ofrecía solo los países con escritura, lo que dejaba sin forma de cumplir HU08 y este gate. Se conservó su cookie de sesión, que cumple RNF27 entre pestañas, y se amplió a los tres países marcando dónde se puede escribir.
- **País declarado por el cliente.** Las políticas confiaban en el `pais_id` que envía el cliente; lo corrige `0025` (ver la Fase 0, «Corregido en la Fase 1»).
- **Páginas de organizaciones.**
  - Usaban el país asignado en vez del consultado: un Coordinador no podía consultar otro país y el Administrador no podía inscribir.
  - Faltaban la ficha, la edición de la ficha (RF23, RF25, RF75) y el archivo y la reactivación con confirmación (RF26).
  - El formulario no asociaba sus etiquetas a los campos y sus controles medían 36 px.
- **Organizaciones históricas.** La política de `0026` bloqueaba también la reactivación y llegó sin prueba; se reemplazó por un trigger y se agregó `tests/17`. Las mutaciones de archivo informaban éxito aunque RLS no modificara ninguna fila.
- **Pruebas de componentes.** Las del sistema de diseño no se ejecutaban (`vitest.config.ts` solo incluía `.test.ts`). Los archivos en minúsculas rompían `npm run check`, porque Windows no registró el cambio a PascalCase. Una migración ya aplicada (`0023`) se había editado en lugar de agregar una nueva, y se revirtió.
- **Numeración.** Hubo otras dos colisiones (`0023` de la pareja 1, y `tests/09` y `tests/10`). La regla de verificar el último número antes de crear una migración sigue vigente.

**Pendiente, sin bloquear el gate:** la tipografía Envolventa del Manual de Marca no está en ningún registro público; se incorpora cuando la Fundación entregue los archivos de la fuente. Mientras tanto los títulos usan Lato, que sí se sirve desde el propio sitio.

### Contexto de trabajo — Fase 1

La Fase 1 construye las pantallas de gestión. En el modelo actualizado, la Organización pertenece a un país y sus Planes la vinculan con Programas del catálogo global de FGE: Organización ← Plan → Programa. Las líneas pertenecen al Programa. La navegación aporta contexto, no una asociación directa. La adaptación del código existente se ejecuta al inicio de Fase 3.

El patrón a seguir está en `src/modules/organizaciones/`: cada dominio se compone de `schemas.ts` con la validación en Zod, `queries.ts` para las lecturas y `mutations.ts` para las escrituras.

**Ficha de la organización.** Registra nombre; representante legal, dirigente o líder; teléfono con su tipo —fijo o móvil— y su titular; correo con su titular, o la marca «No posee»; redes sociales o la misma marca; país, región o departamento, comuna o municipio, y dirección; tipo de organización; público objetivo; número de beneficiarios; y descripción general. Los profesores objetaron expresamente el campo suelto «teléfono de contacto»: no se sabía si era fijo o móvil, ni de quién. Ambos datos son obligatorios ahora.

Los tipos iniciales son comedor solidario o merendero, centro comunitario, emprendimiento UV+ y otra. Al elegir «Otra» se exige especificar el tipo en un campo de máximo cincuenta caracteres.

La organización guarda además los objetivos acordados con ella (RF75), que registra el Coordinador. Cuando deja de ser acompañada pasa a estado Histórico: desaparece de los listados activos y del conteo del dashboard, conserva íntegro su historial y puede reactivarse previa confirmación.

**Programas y líneas de acción.** Los seis Programas Institucionales confirmados por la Fundación se cargan como datos en la migración inicial, no como enumeración en el código: el documento exige que cambiar el listado no requiera tocar el software. Cada Programa lleva objetivo general, objetivos específicos, descripción, líneas de acción y resultados esperados, más una imagen que se valida y convierte a WebP bajo 600 KB.

Cada línea de acción tiene su propio resultado esperado, porque producen salidas distintas: dentro de Formalización, «inicio de actividades» termina en el registro tributario y «domicilio comercial» en un contrato vigente. No son intercambiables.

Las líneas no se seleccionan para una Organización ni para un Plan. HU13/RF33 consultan Programas mediante los Planes existentes, incluidos los antecedentes consultables de Programas cerrados; sin Planes no hay Programas relacionados que mostrar. El catálogo global se consulta sin elegir país u Organización. RF78 está sustituido; la referencia opcional desde una Acción se implementa con RF103 en Fase 3.

**Planes.** Exigen Organización y Programa activos, sin asociación directa previa ni selección de líneas. Cada Plan vincula una Organización y un Programa; se admiten varios de la misma combinación para intervenciones distintas. El cierre de un Programa impide nuevos Planes y conserva los anteriores consultables. También exigen nombre, la situación o necesidad que abordan, objetivo general, al menos un objetivo específico, resultado esperado, responsable y fechas. La fecha de término no puede ser anterior a la de inicio. El porcentaje de avance se calcula como acciones cumplidas sobre el total de acciones no canceladas.

**Navegación.** Breadcrumbs que reflejen la ubicación, selector de país, y buscador por nombre insensible a mayúsculas y acentos. Al iniciar sesión el sistema abre el país asignado sin pedir que se elija. El selector ofrece los tres países tanto al Administrador como a los Coordinadores, porque la lectura es multipaís (HU08, RF05c) y cambiar el país consultado no altera lo que cada rol puede modificar (RF18). Junto a cada país el selector indica si el usuario puede escribir en él: el país asignado y el de una cobertura vigente se distinguen del resto, que queda marcado como solo consulta (HU04). La interfaz no ofrece editar en un país de solo consulta, y aunque lo hiciera, RLS rechazaría la escritura. El país y los filtros se conservan al cambiar de vista dentro de la sesión.

**Fuera de alcance.** Diagnóstico, expediente legal, acciones, actas, compromisos, evidencias, dashboard con métricas y reportes.

**Reglas que aplican durante toda la fase.** Las mismas de la Fase 0: `service_role` solo desde `scripts/` y `supabase/functions/`; la autorización real en RLS; un esquema Zod por dominio; `actions/` como capa delgada; prueba unitaria por regla de negocio; y `npm run check`, `npm run test` y `npm run build` en verde antes de cerrar.

---

## Fase 2 — Terreno

> **Requisito de entrada: Gate 1 aprobado.** Las acciones cuelgan de un Plan de Intervención y las actas de una acción: sin la jerarquía funcionando no hay dónde asociarlas.

La fase con más formularios y la que más se puede repartir, porque los módulos son independientes entre sí.

### Cubre

| | Identificadores |
|---|---|
| **Historias** | HU11, HU12, HU15, HU16, HU17 |
| **Funcionales** | RF27, RF28, RF29, RF30, RF31, RF32, RF37, RF38, RF39, RF40, RF41, RF42, RF43, RF44, RF45, RF76, RF77, RF80, RF81, RF82 |
| **No funcionales** | RNF20, RNF22, RNF28 |

| Módulo | Contenido | Historias | Requerimientos |
|---|---|---|---|
| `diagnosticos` | Diagnóstico como registro independiente, con versiones | HU11 | RF27, RF28, RF76 |
| `legal` | Personalidad jurídica y documentos PDF | HU12 | RF29-RF32, RF77 |
| `acciones` | Acciones del plan, cuatro estados y condición Vencida | HU15 | RF37-RF40, RF80 |
| `actas` | Actas de reunión con asistentes internos y externos | HU16 | RF41, RF42, RF81 |
| `compromisos` | Acuerdos con responsable y fecha límite | HU17 | RF43-RF45, RF82 |

### Reparto del trabajo

Contrato previo: esquemas de Zod de diagnóstico, expediente legal, acción, acta y compromiso, más la firma del hook de autoguardado.

| Pareja | Frente | Requerimientos que cierra | Archivos propios |
|---|---|---|---|
| **1 — Alan y Pablo** | Diagnóstico y expediente legal: campos con límites, versionado, carga de PDF y auditoría de descargas | RF27, RF28, RF29, RF30, RF31, RF32, RF76, RF77 · RNF28 | `src/modules/diagnosticos/`, `src/modules/legal/`, `src/pages/app/organizaciones/[id]/diagnostico.astro`, `[id]/legal.astro` |
| **2 — Bastián Salas y José** | Experiencia de formularios en terreno: autoguardado, control de concurrencia, estados visuales y adaptación móvil | RF44, RF82 · RNF20, RNF22 | `src/components/ui/`, `src/components/actas/CompromisoLista*`, `src/components/organizaciones/DiagnosticoForm*`, `src/lib/autoguardado.ts` |
| **3 — Bastián Zamora y Diego** | Acciones, actas y compromisos: formularios, asistentes, motivo de cancelación, vinculación al plan y pruebas E2E del sprint | RF37, RF38, RF39, RF40, RF41, RF42, RF43, RF45, RF80, RF81 | `src/modules/acciones/`, `src/modules/actas/`, `src/modules/compromisos/`, `src/components/actas/ActaForm*`, `src/pages/app/actas/`, `src/pages/app/compromisos/`, `e2e/acta.spec.ts` |

El hook de autoguardado lo usan las tres parejas, así que la pareja 2 lo entrega en los primeros días del sprint; hasta entonces las otras dos trabajan contra la firma acordada.

Las parejas 2 y 3 comparten la carpeta `src/components/actas/` sobre archivos distintos: conviene revisar el reparto antes de crear un archivo nuevo ahí.

`src/modules/acciones/urgencia.ts` ya existe y está probado. En esta fase solo se consume; el semáforo se pinta en la Fase 4.

### Pruebas del sprint 2

| Qué se prueba | Casos |
|---|---|
| `diagnosticos/schemas.ts` (Vitest) | Solo «existencia de espacio físico» es obligatorio; los textos respetan sus límites de 500 y 1000 caracteres |
| Raciones con periodicidad (Vitest) | Exige entero positivo y periodicidad diaria, semanal o mensual; rechaza negativos y texto |
| Versionado del diagnóstico (Vitest) | Al guardar una versión nueva, la anterior sigue consultable con su fecha y autor |
| `legal/schemas.ts` (Vitest) | Personalidad jurídica obligatoria; «Cargado» solo con archivo asociado |
| Validación de archivo (Vitest) | Se acepta PDF de hasta 10 MB; se rechaza otro formato o mayor tamaño |
| `acciones/schemas.ts` (Vitest) | Exige nombre, responsable y fechas; rechaza término anterior al inicio |
| Estados de acción (Vitest) | Solo admite los cuatro asignables; «Vencida» no se puede asignar manualmente |
| Motivo de cancelación (Vitest) | Cancelar sin motivo falla con el mensaje exigido; con motivo pasa |
| `actas/schemas.ts` (Vitest) | Exige plan, fecha, asistentes y objetivo; rechaza fechas futuras |
| `compromisos/schemas.ts` (Vitest) | Exige descripción, responsable, contacto y fecha límite; solo Pendiente y Cumplido |
| Compromiso vencido (Vitest) | Pendiente con fecha pasada se destaca, pero conserva su estado |
| Concurrencia (Vitest) | Dos ediciones simultáneas del mismo compromiso: la segunda advierte y no sobrescribe |
| Validación en servidor (Playwright) | Una petición con cantidad negativa enviada directamente a la Action es rechazada |
| Flujo de acta (Playwright) | `acta.spec.ts`: crear acta con compromisos y verificar que persisten y quedan vinculados |

**Lectura histórica:** el Gate 2 conserva la evaluación del modelo vigente en esa fecha, no acredita la adaptación posterior ni RF103 y mantiene los pendientes registrados.

### Gate 2

**Evaluado el 6 de octubre de 2026** sobre `feat/fase-2-pareja-3`, que contiene `integracion/fase-2` con los pull requests #8 y #9 ya fusionados, más el #10 de la pareja 3 y las correcciones de su revisión. Batería: 242 casos pgTAP en 24 archivos, 271 unitarios y 48 end-to-end en perfiles de escritorio y móvil (dos omitidos por ser exclusivos de un perfil), estables en dos corridas seguidas; `npm run check` sin errores ni avisos y `npm run build` completo. `npm audit` sin vulnerabilidades, también en las dependencias de desarrollo.

- [x] Batería completa en verde: `npm run db:test`, `npm run test` y `npm run test:e2e`
- [x] El diagnóstico es un registro independiente de la ficha y conserva sus versiones anteriores (RF27, RF76) — tabla propia desde `0004`; la versión anterior la guarda un trigger en la misma transacción (`0033`, `tests/19` y `tests/23`)
- [x] Las raciones se registran siempre con su periodicidad (RF28) — `diagnosticos/schemas.test.ts` y la restricción `diagnosticos_raciones_con_periodicidad`
- [x] El expediente legal acepta solo PDF de hasta 10 MB y rechaza el resto con mensaje claro (RF30) — `legal/schemas.test.ts`
- [x] «Cargado» solo aparece cuando existe archivo asociado (RF32) — `legal/schemas.test.ts` y la restricción `documentos_cargado_con_archivo` (`0028`, `tests/24`)
- [x] Cada descarga de un documento legal queda en la auditoría (RF77) — `preparar_descarga_documento_legal()` (`0028`, `tests/24`)
- [x] Las acciones ofrecen exactamente cuatro estados asignables; «Vencida» se deriva de la fecha y no se puede asignar (RF38, RF80) — `acciones/schemas.test.ts`; el vencimiento se calcula por día de calendario en el país de la Acción (`acciones/vencimiento.test.ts`)
- [x] Cancelar una acción exige motivo (RF39) — `acciones/schemas.test.ts`
- [x] Un acta se crea con sus compromisos y queda ligada al Plan de Intervención — `crear_acta_completa()` (`0031`, `tests/21`) y `e2e/acta.spec.ts`
- [x] Un compromiso pendiente con fecha vencida se destaca sin cambiar de estado (RF82) — `compromisos/estado.test.ts`; el «hoy» es el del país del registro
- [x] El autoguardado local funciona: probado cortando la red a mitad del formulario (RNF20) — `e2e/diagnostico.spec.ts` corta la red, comprueba el borrador en el dispositivo y lo recupera al volver
- [x] Dos usuarios editando el mismo compromiso: el segundo recibe advertencia y no pisa el cambio del primero (RNF22) — `version` incremental por trigger (`0029`, `tests/18`) y `src/lib/concurrencia.test.ts`
- [x] Los campos de cantidad rechazan valores negativos **en el servidor**, no solo en el navegador (RNF28) — `e2e/diagnostico.spec.ts` envía raciones negativas directo a la Action y comprueba que nada cambia; la base lo rechaza además por restricción
- [x] La prueba `e2e/acta.spec.ts` pasa
- [ ] **Validado con la clienta:** el formato del acta se parece al que ella usa hoy — pendiente; se presenta en la próxima reunión con la Fundación, junto con los campos de la ficha que quedaron del Gate 1

**Lo que hubo que resolver en la integración.**

- **Hallazgos de la revisión del #10 (pareja 1).**
  - El Invitado veía Actas y Compromisos en el menú y podía abrir sus pantallas; la matriz de visibilidad se los niega (RF70). Se ocultan del menú, de la ficha de la Acción y de la navegación de la Organización, y el middleware lo devuelve al inicio.
  - La fecha futura del acta (RF81) y la coherencia entre el acta y la acción de un compromiso (RF45) se validaban solo dentro de `crear_acta_completa()`; un INSERT directo se las saltaba. Pasan a triggers en `0032` (`tests/22`).
  - El vencimiento de Acciones y Compromisos usaba la zona de Chile fija o convertía las fechas con `new Date()`, lo que adelantaba un día el vencimiento según el equipo. Se calcula ahora por día de calendario y en la zona del país del registro (`src/lib/fechas.ts`).
  - El e2e del acta solo cubría asistentes externos; ahora elige también un usuario del sistema y comprueba cómo quedan guardados ambos.
- **Diagnóstico (#8).** El historial lo escribía la aplicación en dos llamadas sueltas, permitía insertar versiones a mano y la fecha la ponía el cliente; además no se comprobaban las filas afectadas. Lo corrige `0033`. Faltaban las pruebas del esquema y de cantidades negativas en el servidor.
- **Interfaz (#8 y #10).** La barra lateral reducía el selector de país y los ítems del menú a 36-44 px en pantallas bajas, contra RNF11, y el selector se pintaba dos veces con el mismo `id`, de modo que la copia móvil quedaba sin nombre accesible. Varias pruebas end-to-end habían quedado atrás de los cambios de textos y de la tarjeta de Programas.
- **Hidratación.** El hook de autoguardado leía la red y el almacenamiento durante el render, y el HTML del servidor no coincidía con el del cliente; ahora los lee al montar.
- **Navegación de la Organización (RF21).** Acciones, Actas y Compromisos seguían marcados como «fase posterior». Se construyeron sus páginas a nivel de Organización.
- **Numeración.** Hubo otra colisión de pruebas (`tests/18` de las parejas 1 y 2); la de expediente legal pasó a `tests/24`.

### Contexto de trabajo — Fase 2

La Fase 2 es el corazón del sistema desde el punto de vista de quien lo usa. Los profesionales de la fundación salen a terreno, se reúnen con las organizaciones, acuerdan compromisos y levantan diagnósticos. Todo eso hoy queda en cuadernos y archivos sueltos, y es lo que esta fase lleva a la plataforma.

**Diagnóstico.** Es un registro independiente de la ficha de identificación, no una pestaña de ella: los profesores objetaron expresamente que fueran lo mismo. Registra misión, visión, existencia de espacio físico —único campo obligatorio—, características de la infraestructura, espacios disponibles, recursos existentes, daños detectados, necesidades prioritarias y observaciones, con límites de 500 caracteres y 1000 para las observaciones.

Cuando la organización entrega alimentación preparada se registra el número de raciones junto con su periodicidad. Decir «raciones» sin más fue otra observación directa de la revisión: una ración es una porción individual entregada a una persona en una jornada, y sin saber si son diarias, semanales o mensuales el número no significa nada.

Cada actualización conserva la versión anterior, con la fecha y el usuario que la hizo.

**Expediente legal.** Registra si la organización posee personalidad jurídica —Sí, No o En proceso—, y cuando corresponde el tipo, el número de registro, la fecha de constitución y la vigencia de la directiva. Admite tres documentos en PDF de hasta 10 MB cada uno: identidad del representante, identificación legal de la organización y estatutos. Cada documento tiene estado Pendiente, No aplica o Cargado, y este último solo se asigna cuando el archivo existe. La organización se puede guardar con documentos pendientes.

Estos documentos contienen datos personales: cada descarga queda registrada en la auditoría y el Invitado no accede a ellos.

**Acciones.** Componen un Plan y son la unidad mínima de seguimiento. RF103 añade una línea opcional del Programa del Plan, sin generar Acciones ni alterar su avance. Se implementa y prueba en Fase 3, sin atribuirlo retroactivamente al cierre de Fase 2. Tienen cuatro estados asignables: No iniciada, En desarrollo, Cancelada y Cumplida. «Vencida» no es un estado: es una condición que el sistema deriva de la fecha de término y que ningún usuario puede asignar ni modificar. El documento eliminó el antiguo estado «Atrasada» porque mezclaba los dos ejes y permitía marcar como atrasada una acción que vencía dentro de un mes.

Cancelar exige un motivo. Sin él, una acción cancelada no le dice nada a quien la lea tres meses después.

**Actas y compromisos.** Las actas registran plan o acción relacionada, fecha, asistentes, objetivo y notas. El campo de asistentes combina un selector de usuarios del sistema con texto libre para externos, porque a las reuniones va gente que no tiene cuenta. La fecha se propone por defecto y no admite valores futuros. El historial conserva todas las actas ordenadas de la más reciente a la más antigua, sin reemplazar las anteriores.

Los compromisos tienen dos estados: Pendiente y Cumplido. Un compromiso pendiente cuya fecha límite pasó se destaca visualmente, pero conserva su estado hasta que alguien lo marque como cumplido: el sistema no decide por la persona.

**Consideraciones técnicas.** Los formularios se llenan en terreno, desde un teléfono y con señal irregular, por lo que autoguardan un borrador local cada treinta segundos, excluyendo los adjuntos y la identificación legal, que solo se sincronizan al recuperar la conexión. Cada formulario complejo se implementa como una sola isla de React, no como varias coordinadas: en Astro el estado no se comparte entre islas hermanas.

Tres coordinadores trabajando sobre la misma información hacen probable el conflicto de edición, de modo que compromisos, acciones, organizaciones y planes llevan control de concurrencia optimista: el segundo en guardar recibe una advertencia en lugar de pisar el cambio del primero.

**Fuera de alcance.** Evidencias, indicadores, donaciones, dashboard, semáforo y reportes.

**Reglas que aplican durante toda la fase.** Las mismas de la Fase 0.

---

## Fase 3 — Adaptación y evidencias

> **Requisito de entrada: Gate 2 aprobado.** Las evidencias admiten Acción, Acta, Plan y Donación como origen, con validación de la referencia y los permisos. Este sprint comienza con la adaptación del modelo y RF103. El trabajo independiente puede avanzar en paralelo; las funcionalidades dependientes se integran tras comprobar el bloque inicial.

La fase de mayor riesgo técnico. Si algo se va a atrasar, es esto.

### Bloque inicial — Adaptación del modelo y RF103

**Pendiente de implementación.** Adaptar Organización ← Plan → Programa y añadir la línea opcional por Acción. RF103 se entrega por primera vez aquí; los requisitos anteriores afectados se revalidan sin reescribir sus gates históricos.

**Contrato previo:** nombres y nulabilidad de campos, consultas mediante Planes, firmas de operaciones, esquema Zod y componente del selector, referencias archivadas y orden de migraciones, conforme a [arquitectura.md](../tecnica/arquitectura.md).

| Responsable | Entrega | Archivos de esta adaptación |
|---|---|---|
| **Diego — Pareja 3** | Migración adicional: `acciones.linea_accion_id UUID NULL`, FK `ON DELETE RESTRICT`, índice, triggers de integridad y bloqueo del cambio incompatible de Programa. Revisar asociaciones antiguas y dependencias, ajustar semillas y tipos, probar integridad y concurrencia | Migración nueva de estructura/integridad en `supabase/migrations/`; `supabase/seed.sql`, `scripts/seed-volumen.sql`, `src/types/database.types.ts` y archivos nuevos de prueba de integridad en `supabase/tests/` |
| **Bastián Salas — Pareja 2** | Permisos/RLS, pruebas de seguridad sobre tablas reales y revisión técnica de los cambios de base | SQL de permisos y pruebas de seguridad, en archivos propios acordados con Diego y distintos de los de integridad |
| **Alan y Pablo — Pareja 1** | Consultas, presentación y filtro de Programas de una Organización mediante Planes; sin duplicados y con antecedentes históricos consultables | `src/modules/organizaciones/queries.ts`, componentes y páginas afectados de Organizaciones |
| **José — Pareja 2** | Componente visual del selector opcional, navegación, breadcrumbs y acceso al catálogo global | Componentes del selector en `src/components/ui/` y navegación en `src/components/layout/`; integración visual acordada con Bastián Zamora |
| **Bastián Zamora — Pareja 3** | Operaciones y validaciones de Planes/Acciones; retirar asociación previa, validar línea, integrar formularios y retirar llamadas al flujo antiguo; pruebas unitarias y E2E | `src/modules/planes/`, `src/modules/acciones/`, catálogo y mutaciones antiguas afectados de `src/modules/lineas-accion/`, Actions delegadas, `src/components/planes/FormularioPlan.tsx`, `src/components/acciones/FormularioAccion.tsx` y páginas correspondientes |

Este reparto se limita a la adaptación; se conserva el de evidencias, indicadores y donaciones. Se acuerda un único responsable por archivo compartido y el orden del SQL de estructura y seguridad. Diego coordina ese orden con Bastián Salas.

**Datos y dependencias:** las Acciones existentes quedan con línea `NULL`. No se inventan Planes para justificar asociaciones antiguas ni se deducen líneas desde ellas. Antes de retirar `organizacion_programa` y `organizacion_linea_accion` se revisan datos, funciones/RPC, triggers, RLS, código y pruebas. Si aparecen datos de tratamiento no acordado, se conserva el antecedente y se resuelve antes de retirarlo. La 0034 del PR #11 aporta seguridad de Evidencias, Consentimientos, Indicadores y Donaciones; aún debe integrarse y ejecutar sus pruebas. Diego reserva `0035_adaptacion_planes_acciones_rf103.sql` para añadir estructura/integridad y preservar propagación de país. Salas adapta RLS en SQL separado; tras adaptar todos los consumidores, Diego retira las tablas puente en otra migración con número libre comprobado. No se reescriben migraciones anteriores ni se ejecutan limpiezas remotas desde este plan.

**Revisión:** el PR de Diego lo revisan Alan o Pablo, con Bastián Salas para seguridad/RLS. Los demás PR siguen la rotación. RF103 cierra cuando datos, permisos, lógica e interfaz estén integrados y comprobados, no al completar solo una parte.

**Capacidad:** este bloque se suma a los frentes originales de Fase 3. Las parejas secuencian ambas cargas con PO/SM; no se promete una fecha nueva ni se elimina alcance silenciosamente.

#### Comprobación de cierre del bloque

**Comprobado el 12 de octubre de 2026** sobre la integración de los PR #12 (Diego), #13 (pareja 1) y #14 (José) en `integracion/fase-3`, más las correcciones del cierre. Detalle en `docs/evidencias/s3-t01-rf103.md` (Diego) y `docs/evidencias/s3-t09-t10-seguridad-evidencias.md` (Bastián Salas).

- [x] Migración nueva aplicada sobre el esquema anterior y reconstrucción local completa comprobadas; semillas y carga de volumen válidas, tipos regenerados — `npm run db:reset` desde `0001` hasta `0044` con el seed, y tipos regenerados al cierre. La actualización incremental `0034 → 0035` con datos previos la ejecutó Diego en una copia aislada (`scripts/test-migracion-rf103.mjs`, 9 de octubre)
- [x] Plan sin asociación directa previa y múltiples Planes de la misma Organización y Programa (RF34) — `tests/28`
- [x] Programas de una Organización y filtro mediante Planes, sin duplicados; caso sin Planes e historial de Programas cerrados (RF21, RF33) — `e2e/organizaciones-planes.spec.ts`
- [x] Catálogo global y navegación conservan contexto y permisos; Programa cerrado impide nuevos Planes (RF14-RF15, RF19-RF21) — `tests/28` (RF15) y `e2e/navegacion.spec.ts`
- [x] Acción sin línea o con línea disponible del Programa de su Plan; servidor y base rechazan línea inexistente, de otro Programa o archivada en nueva asignación (RF103) — `tests/28`; el selector (`SelectorLineaAccion`) no ofrece líneas archivadas
- [x] Añadir, cambiar o quitar línea con permisos y auditoría, manteniendo concurrencia optimista — `tests/28` (versión y auditoría del cambio y de la retirada)
- [x] Línea archivada conservada en referencias históricas y al editar otros campos, excluida de nuevas asignaciones; FK impide borrado físico si está referenciada — `tests/28` y `SelectorLineaAccion.test.tsx`
- [x] Cambio de Programa rechazado si deja líneas incompatibles, también por escritura directa; quitar referencias explícitamente permite un cambio válido, sin limpieza automática — `tests/28`
- [x] Integridad ante escrituras concurrentes y aislamiento territorial comprobados sobre tablas reales — 12 escenarios concurrentes de Diego (`scripts/test-concurrencia-rf103.mjs`, copia aislada, 9 de octubre; no repetidos en el cierre) y aislamiento de Acciones en `tests/10` y `tests/16`. RF103 no agrega tablas, así que no requiere políticas nuevas
- [x] Estados y fórmula de avance conservados; consultas y formularios afectados pasan pruebas unitarias/E2E
- [x] Sin dependencias activas de asociaciones retiradas; tratamiento de datos e inventario técnico documentados — `0044` retira `organizacion_programa`, `organizacion_linea_accion` y sus dos funciones de vinculación, junto con la Action, el componente y el módulo que las usaban. Los únicos datos eran filas sintéticas del seed

### Cubre

| | Identificadores |
|---|---|
| **Historias** | HU18, HU19, HU20 · HU05 parcial (acceso documental) · HU03, HU05 y HU15 (RF103) |
| **Funcionales** | RF46, RF47, RF48, RF49, RF50, RF51, RF52, RF53, RF54, RF55, RF56, RF83, RF84, RF85, RF97, RF98, RF99, RF103 |
| **No funcionales** | RNF18, RNF19, RNF21, RNF36, RNF37, RNF39, RNF43 |

| Módulo | Contenido | Historias | Requerimientos |
|---|---|---|---|
| Adaptación de Planes y Acciones | Modelo mediante Planes y línea opcional; revalidaciones del bloque inicial | HU03, HU05, HU15 · HU08, HU13 y HU14 (revalidación) | RF103; revalidación de RF19-RF21 y RF33-RF34 |
| `evidencias/storage.ts` | Subida directa y acceso auditado mediante URL firmada | HU18, HU05 | RF46, RF48, RF97 · RNF18, RNF19, RNF21, RNF36, RNF37, RNF39 |
| `consentimientos` | Declaración para material con personas y solicitudes sobre datos personales | HU18 | RF83, RF98, RF99 · RNF43 |
| Galería y marca de publicable | Previsualización y selección de lo que puede salir al sitio público | HU18 | RF47, RF84 |
| `indicadores` | Catálogo cerrado, metas y resultados | HU19 | RF49-RF51, RF85 |
| `donaciones` | Donante, clasificación, valorización, estados y respaldos | HU20 | RF52-RF56 |

### Reparto del trabajo — frentes originales de evidencias

El bloque inicial tiene el reparto individual anterior; esta tabla conserva los frentes de evidencias, indicadores y donaciones.

Contrato de metadatos y firma: bucket privado `evidencias`, clave `<pais_id>/<organizacion_id>/evidencias/<uuid>.<ext>` con país/Organización derivados del origen autorizado. Sesión, origen y permiso se comprueban antes de firmar; la URL emitida dura como máximo cinco minutos, incluso tras logout. Las políticas binarias de `storage.objects` se verifican por separado de la RLS de metadatos de la 0034.

| Pareja | Frente | Requerimientos que cierra | Archivos propios |
|---|---|---|---|
| **1 — Alan y Pablo** | Subida directa a Storage: emisión de URL firmadas, compresión en el dispositivo, video, control de acceso y auditoría de documentos personales | RF46, RF48, RF97 · RNF18, RNF19, RNF21, RNF36, RNF37, RNF39 | `src/pages/api/storage/sign.ts`, `src/modules/evidencias/storage.ts`, `src/lib/compresion.ts` |
| **2 — Bastián Salas y José** | Interfaz de evidencias e indicadores: carga con progreso, galería con miniaturas, previsualización de PDF, marca de publicable y vistas de indicadores | RF47, RF84 · presentación de RF49-RF51 | `src/components/evidencias/`, `src/components/indicadores/`, `src/pages/app/evidencias/`, `src/pages/app/indicadores/`, `src/modules/evidencias/queries.ts` |
| **3 — Bastián Zamora y Diego** | Consentimiento, indicadores y donaciones: declaración para material con personas, catálogo, metas y resultados, y registro de aportes | RF49, RF50, RF51, RF52, RF53, RF54, RF55, RF56, RF83, RF85, RF98, RF99 · RNF43 | `src/modules/consentimientos/`, `src/modules/indicadores/`, `src/modules/donaciones/`, `src/modules/evidencias/schemas.ts`, `mutations.ts`, `src/pages/app/donaciones/`, `e2e/evidencia.spec.ts` |

Las tres parejas trabajan dentro de `src/modules/evidencias/` sobre archivos distintos.

La pareja 1 lleva el frente de mayor riesgo del proyecto: si a mitad del sprint la subida directa no funciona, es el momento de pedir ayuda y no de seguir insistiendo en solitario.

### Mapa individual de archivos — Sprint 3

Las carpetas del reparto anterior se delimitan por estos archivos. Este mapa prevalece sobre una lectura que atribuya toda la carpeta a más de un frente. Las rutas nuevas son contratos previstos, no implementación existente.

| Tarea | Titularidad e integración |
|---|---|
| S3-T01 | Diego (P3): `supabase/migrations/0035_adaptacion_planes_acciones_rf103.sql`, migraciones posteriores de retirada estructural, `supabase/seed.sql`, `scripts/seed-volumen.sql`, `src/types/database.types.ts` y pruebas pgTAP de integridad RF103. Las políticas y pruebas RLS son de Salas; la retirada final espera a los consumidores adaptados. |
| S3-T02 | Diego (P3): `src/modules/donaciones/`, `src/actions/donaciones.ts`, `src/pages/app/donaciones/` y sus pruebas de negocio. Reutiliza RLS de 0034 y el contrato de Storage de Alan; Zamora integra el registro en `src/actions/index.ts`. |
| S3-T03 | Zamora (P3): `src/modules/planes/`, `src/modules/acciones/` y mantenimiento de líneas, excepto consultas/avance de P1 y `acciones/urgencia.ts`, que se reutiliza; `src/actions/planes.ts`, `acciones.ts`, formularios y páginas de Planes/Acciones. Integra `src/actions/index.ts`; consume el selector de José sin editarlo. |
| S3-T04 | Zamora (P3): `src/modules/evidencias/schemas.ts`, `mutations.ts`, `src/modules/consentimientos/`, `src/modules/indicadores/`, sus Actions y `e2e/evidencia.spec.ts`. No modifica `evidencias/storage.ts`, `upload.ts`, `queries.ts` ni los componentes de P2. |
| S3-T05 | Alan (P1): `src/modules/organizaciones/queries.ts` y sus pruebas de consultas. Pablo consume ese contrato en los componentes y páginas de Organizaciones; Alan no modifica esas vistas. |
| S3-T06 | Alan (P1): `src/pages/api/storage/sign.ts`, `src/modules/evidencias/storage.ts` y pruebas de firma/integridad del objeto. Salas implementa SQL de `storage.objects` en archivos separados; Pablo consume este contrato desde `upload.ts`. |
| S3-T07 | Pablo (P1): `src/components/organizaciones/` y `src/pages/app/organizaciones/`, con sus pruebas de presentación. Consume las consultas de Alan y componentes reutilizables de P2 sin modificarlos. |
| S3-T08 | Pablo (P1): `src/lib/compresion.ts`, `src/modules/evidencias/upload.ts` y pruebas de compresión, cancelación y reintento. Alan integra cambios del contrato servidor en `storage.ts`; Zamora mantiene `e2e/evidencia.spec.ts`. |
| S3-T09 | Salas (P2): migraciones incrementales propias de RLS RF103/`storage.objects`, con numeración libre comprobada después de 0035, y pruebas pgTAP de seguridad separadas. No edita la 0035 ni los archivos de integridad, semillas o tipos de Diego. |
| S3-T10 | Salas (P2): `src/modules/evidencias/queries.ts`, `src/components/evidencias/GaleriaEvidencias.tsx`, `src/components/indicadores/`, listado/detalle de `src/pages/app/evidencias/` y `src/pages/app/indicadores/`. José mantiene el formulario de carga y su página. |
| S3-T11 | José (P2): `src/components/layout/`, `src/components/ui/SelectorLineaAccion.tsx` y recursos de tipografía en `src/styles/globals.css`. Zamora integra el selector en formularios y Pablo integra la fuente en el generador PDF. |
| S3-T12 | José (P2): `src/components/evidencias/FormularioEvidencia.tsx`, `src/pages/app/evidencias/crear.astro` y pruebas de interfaz de carga. Consume `upload.ts` de Pablo y schemas/Actions de Zamora; no modifica galería, consultas ni servidor de Storage. |

### Pruebas del sprint 3

Además de los casos siguientes, ejecutar pgTAP de integridad, concurrencia, RLS y auditoría del bloque inicial; Vitest de validaciones y Playwright de consulta mediante Planes, creación sin asociación previa y línea opcional. Registrar resultados según su comprobación de cierre.

| Qué se prueba | Casos |
|---|---|
| Consentimiento (Vitest) | Sin declaración la carga se rechaza; con menores exige el consentimiento de madre, padre o tutor; queda registrado quién declaró y cuándo |
| Marca de publicable (Vitest/Playwright) | Una Evidencia privada no recibe firmas públicas; retirar la marca bloquea nuevas consultas/firmas dinámicas y las URLs anteriores vencen en cinco minutos como máximo |
| Ruta del objeto (Vitest) | La clave de almacenamiento se construye con país y organización correctos |
| Tipos y tamaños (Vitest) | Imagen hasta 10 MB y video hasta 50 MB aceptados; un ejecutable o un tipo no declarado rechazado |
| Compresión (Vitest) | La imagen resultante no supera 2000 px de lado mayor ni 600 KB |
| Catálogo de indicadores (Vitest) | Solo admite los cinco del catálogo; la unidad de cada uno es la misma en los tres países |
| Meta obligatoria (Vitest) | Asociar un indicador sin meta falla; el resultado se puede registrar después |
| `donaciones/schemas.ts` (Vitest) | Rechaza cantidades negativas; exige unidad cuando el tipo la admite; valida los cuatro estados |
| Subida real (Playwright) | `evidencia.spec.ts`: subir una imagen y verificar en el panel de red que el archivo no viaja por el servidor |
| Acceso restringido (Playwright) | Sin sesión/permiso se rechaza emitir una URL privada; una URL ya emitida puede servir hasta cinco minutos aunque después se cierre sesión, y se rechaza tras expirar |
| Acceso documental (pgTAP/Playwright) | Abrir un documento personal autorizado registra el acceso; una consulta de listado no lo hace (RF97) |

### Gate 3

**Evaluado el 12 de octubre de 2026** sobre la integración de los PR #12, #13 y #14 con las correcciones del cierre. Batería: 368 casos pgTAP en 32 archivos, 415 unitarios y 60 end-to-end en escritorio y móvil (dos omitidos por ser de un solo perfil), estables en dos corridas seguidas; `npm run check` sin errores ni avisos, `npm run build` completo y `npm audit` sin vulnerabilidades.

- [x] Bloque inicial y RF103 integrados, con todas sus comprobaciones de cierre y revalidaciones en verde — ver «Comprobación de cierre del bloque»
- [x] Inventario técnico actualizado con las dependencias de adaptación y evidencias; pruebas y demostraciones con datos y archivos ficticios — `docs/evidencias/s3-t01-rf103.md`, `s3-t02-donaciones.md` y `s3-t09-t10-seguridad-evidencias.md`
- [x] Batería completa en verde: `npm run db:test`, `npm run test` y `npm run test:e2e`
- [x] Una imagen de 10 MB sube correctamente **desde un teléfono real**, no simulada, en 30 segundos como máximo (RNF18) — 12 de octubre, teléfono Android por la red local: una foto de 9,97 MB terminó en **5 segundos** y quedó guardada como WebP de 0,57 MB. La carga completa también está automatizada en `e2e/evidencia-carga.spec.ts`
- [x] Verificado en el panel de red del navegador: el archivo **no pasa por el servidor** — `e2e/evidencia-carga.spec.ts` mide las peticiones: el archivo de 300 KB va a Storage y ninguna petición al servidor supera 20 KB
- [x] Un video de hasta 50 MB sube con barra de progreso y en segundo plano (RNF36) — 12 de octubre, mismo teléfono: un video grabado de 43 MB se comprimió en el dispositivo y subió en **37 segundos** con la barra por etapas, y quedó guardado como MP4 de 10,49 MB
- [x] Imagen y video se comprimen **en el dispositivo** antes de enviarse (RNF19, RNF37) — `src/lib/compresion.test.ts`, y confirmado en el teléfono: 9,97 MB → 0,57 MB y 43 MB → 10,49 MB
- [x] Las URL firmadas expiran a los 5 minutos y dejan de servir el archivo (RNF39) — el token de la URL emitida dura exactamente 300 segundos (`e2e/evidencia-carga.spec.ts`). No se espera en tiempo real a que venza
- [x] El acceso a un documento con datos personales queda auditado y las consultas de listados no (RF97) — `0043`, `tests/32` y `e2e/evidencia-carga.spec.ts`
- [x] Sin sesión o permiso no se emiten URLs privadas; una URL previamente emitida conserva solo su vigencia máxima de cinco minutos, y se prueban ambos momentos — sin sesión, 401; sin permiso, `tests/32`; la URL emitida sirve el archivo sin sesión y dura 300 segundos
- [x] El formulario bloquea la carga si no se declara el consentimiento cuando corresponde (RF83) — `FormularioEvidencia.test.tsx`, el esquema de Zamora y `0040`
- [x] La declaración de consentimiento queda registrada con fecha y usuario (RF98) — `tests/25`
- [x] Solo Evidencias publicables y consentidas reciben nuevas firmas públicas; retirar la marca bloquea nuevas consultas/firmas sin rebuild ni caché obsoleta, con URLs anteriores limitadas a cinco minutos (RF84) — `0042`, y la firma y el binario siguen la misma regla en `tests/26`, `30` y `32`. El sitio público llega en la Fase 5
- [x] Corte de red, timeout y cancelación no confirman Evidencias ni conservan objetos truncados: las pruebas inspeccionan metadatos y Storage, verifican limpieza y reintento sin duplicados (RNF21) — `e2e/evidencia-carga.spec.ts` corta la subida, comprueba que no se confirma nada ni queda objeto huérfano y que el reintento deja una sola evidencia; `upload.test.ts` y `FormularioEvidencia.test.tsx` cubren cancelación y limpieza
- [x] El catálogo de indicadores es cerrado y su unidad es idéntica en los tres países (RF49, RF85) — `tests/25` e `indicadores/schemas.test.ts`
- [x] La prueba `e2e/evidencia.spec.ts` pasa

**Lo que hubo que resolver en la integración.**

- **La carga de evidencias no funcionaba de punta a punta.** Cada parte tenía sus pruebas, pero ninguna recorría el flujo real:
  - el formulario del PR #14 era una maqueta;
  - `upload.ts` verificaba el objeto con el cliente del navegador, que es anónimo porque la sesión vive en cookies `httpOnly`;
  - la Action de alta no podía ejecutar `pais_de_origen_evidencia()`;
  - los PDF se rechazaban.

  Se corrigieron las cuatro cosas y se agregó `e2e/evidencia-carga.spec.ts`.
- **Accesos sin auditar (RF97).** El registro de la apertura de un archivo lo descartaba RLS sin error, y su prueba unitaria comprobaba la llamada, no el registro. Lo corrige `0043`.
- **Presentación (S3-T10).** Faltaban la galería, el detalle con vista previa y marca de publicable, y la vista de indicadores.
- **Revisión del PR #11 (Diego).** Una evidencia podía apuntar al archivo privado de otro país; lo corrige `0039`.
- **Retiro de las tablas puente** (`0044`), con sus consumidores, y `SelectorLineaAccion` como componente del sistema de diseño (S3-T11).
- **Interfaz.** El menú móvil del Administrador dejaba «Cerrar sesión» fuera de la pantalla.

**Prueba con teléfono real.** Al hacerla apareció un último defecto: fuera de HTTPS el navegador no ofrece `crypto.randomUUID()`, y la carga quedaba en «Preparando» sin mensaje. `upload.ts` ahora cae a `crypto.getRandomValues()` y el formulario informa cualquier error al crear la sesión de carga.

### Evidencia y responsables del Gate 3

| Comprobación | Tareas que producen la evidencia |
|---|---|
| Adaptación, RF103, concurrencia, consultas y retirada sin dependencias | S3-T01, T03, T05, T07, T09 y T11; Diego consolida integridad y cada dueño aporta sus pruebas. |
| Storage privado, autorización, TTL y auditoría documental | Alan T06; Salas T09 verifica políticas binarias y Zamora T04 metadatos. |
| Imagen/video reales, compresión, progreso y limpieza de objetos truncados | Pablo T08 y José T12; Alan T06 verifica confirmación y limpieza en Storage. |
| Consentimiento, menores, RF99 y catálogo/metas/resultados | Zamora T04; Salas T10 y José T12 verifican presentación. |
| Donaciones, estados, valorización y respaldos | Diego T02, con pruebas funcionales e integridad. |
| Material publicable y retirada de nuevas firmas | Salas T10; Alan T06 aporta el contrato de firma/TTL. |
| Batería completa, inventario y datos ficticios | Cada tarea aporta resultados; Diego consolida H3-GATE sin acreditar pruebas por su mera presencia en un PR. |

### Contexto de trabajo — Fase 3

La Fase 3 comienza con la adaptación del modelo y RF103; tras comprobarla se integran las funcionalidades dependientes. Mantiene además las evidencias: las fotos de un techo que gotea, el acta firmada de una entrega, el PDF de unos estatutos. Es la parte del sistema con mayor riesgo técnico, de modo que conviene resolver lo estructural antes de ocuparse de la interfaz.

**La restricción que condiciona el diseño.** Vercel limita el cuerpo de una petición serverless a unos 4,5 MB. Una foto de 10 MB tomada con un teléfono no puede pasar por el servidor: simplemente falla. La única forma viable es que el navegador suba el archivo directamente a Supabase Storage mediante una URL firmada que el servidor emite. El servidor autoriza y guarda los metadatos; el binario nunca lo toca. Cualquier otro enfoque termina en un rediseño a mitad de camino.

El punto de partida es `src/pages/api/storage/sign.ts`, que ya existe como esqueleto y debe emitir esas URL resolviendo la ruta del objeto según el país y la organización, previa verificación de que el usuario tenga permiso sobre ese país.

Las imágenes se comprimen en el propio dispositivo antes de enviarse, a WebP, con un máximo de 2000 px en el lado mayor y menos de 600 KB. El video se comprime también en el dispositivo, a MP4 H.264. La compresión en servidor queda descartada: no cabe en una función serverless.

**Consentimiento.** Cuando el material muestra personas identificables, el formulario exige una declaración de que se cuenta con su consentimiento, y tratándose de menores de edad, el de su madre, padre o tutor legal. La fundación trabaja con niños en comedores solidarios y opera en tres países con leyes de protección de datos distintas, por lo que queda registro de la declaración, quién la hizo y cuándo. El sistema debe además poder atender solicitudes de acceso, rectificación o eliminación de datos personales, registrando la solicitud y su resolución.

**Publicable o no.** Cada evidencia lleva una marca que determina si puede salir al sitio público institucional. Lo que no está marcado no es accesible fuera del sistema de gestión. Es lo que permite que el sitio público se alimente del mismo repositorio sin exponer material sin autorización.

**Indicadores.** El catálogo es cerrado y se declara en el código: número de beneficiarios, participantes, capacitaciones, raciones y acciones ejecutadas. La definición y la unidad de cada uno son idénticas en los tres países, porque de otro modo los valores no serían comparables, que es justamente el propósito del indicador. Asociar un indicador a una acción exige registrar la meta; el resultado se registra después.

**Donaciones.** Se registran con fecha, país, organización receptora, programa cuando corresponda, donante, tipo de donante y origen. Se clasifican como dinero, producto, servicio, insumos u otro, con descripción, cantidad y unidad. Se valorizan indicando monto estimado, moneda y método. Pasan por cuatro estados —comprometida, recibida, entregada, cerrada— y admiten respaldos: comprobante, acta de entrega, certificado o fotografía. El Invitado no accede a la identidad del donante.

**Trabajo de fases posteriores.** Dashboard, semáforo, reportes, sitio público y módulo de cotización se desarrollan en Fases 4 y 5.

**Reglas que aplican durante toda la fase.** Las mismas de la Fase 0.

---

## Fase 4 — Visualización

> **Requisito de entrada: Gate 2 aprobado.** El dashboard y el semáforo agregan datos de acciones y compromisos, que nacen en la fase 2. No depende de la fase 3, por lo que ambas pueden avanzar en paralelo.

### Cubre

| | Identificadores |
|---|---|
| **Historias** | HU07, HU21 · HU22 parcial (base técnica PDF; entrega completa en Fase 5) |
| **Funcionales** | RF16, RF17, RF57, RF58, RF59, RF60, RF90 |
| **No funcionales** | RNF13, RNF14, RNF15, RNF16, RNF17 |

| Módulo | Contenido | Historias | Requerimientos |
|---|---|---|---|
| Dashboard | Métricas consolidadas del país, acceso al registro de origen | HU07 | RF16, RF17 |
| `seguimiento` | Nivel de urgencia y listados de próximas a vencer y vencidas | HU21 | RF57-RF60, RF90 |
| Base técnica PDF | Compilador y generador JavaScript real compatible con Vercel para medir exportación | HU22 parcial | RNF17; Reportes completos en Fase 5 |
| Medición | Rendimiento con el volumen de referencia, incluida la exportación PDF real | — | RNF14-RNF17 |

### Reparto del trabajo

Contrato previo: forma de las métricas que consume el dashboard y contrato de datos compilados que consume el generador PDF.

| Pareja | Frente | Requerimientos que cierra | Archivos propios |
|---|---|---|---|
| **1 — Alan y Pablo** | Cálculo de métricas y base PDF: consultas agregadas del país, avance y seguimiento; Alan compila los datos y Pablo implementa el generador JavaScript serverless reutilizable | RF17, RF60 · base técnica para RNF17 | `src/modules/seguimiento/queries.ts`, `src/modules/planes/avance.ts`, `src/modules/acciones/queries.ts`, `src/modules/reportes/`, `src/lib/pdf.ts` |
| **2 — Bastián Salas y José** | Dashboard completo: tarjetas de métricas, indicador de urgencia con etiqueta de texto y lista priorizada de acciones | RF16 · RNF13 | `src/components/dashboard/`, `src/pages/app/index.astro` |
| **3 — Bastián Zamora y Diego** | Reglas de urgencia y medición de rendimiento: aplicación de los umbrales, independencia de ejes y registro de las mediciones | RF57, RF58, RF59, RF90 · RNF14-RNF17 | `src/modules/seguimiento/urgencia-vistas.ts`, `e2e/dashboard.spec.ts`, `docs/proyecto/mediciones-rendimiento.md` |

Esta es la fase con más peso visual del proyecto, y por eso el dashboard entero va con la pareja de diseño. La pareja 2 consume las métricas que produce la pareja 1, así que ambas necesitan acordar su forma antes de empezar.

El cálculo de urgencia se apoya en `src/modules/acciones/urgencia.ts`, que ya está implementado y probado con los umbrales de 15 y 5 días. Se usa tal como está; no se reescribe.

**PDF adelantado, según el calendario aprobado.** La Pareja 1 entrega compilador y generador real en este sprint; Diego mide la exportación para RNF17. Corresponden a S4-T06, S4-T08 y S4-T02 del mapa individual de este sprint. La Fase 5 reutiliza esta base, completa Reportes y repite la medición.

### Mapa individual de archivos — Sprint 4

Las carpetas del reparto anterior se delimitan por estos archivos. Este mapa prevalece sobre una lectura que atribuya toda la carpeta a más de un frente. Las rutas nuevas son contratos previstos, no implementación existente.

| Tarea | Titularidad e integración |
|---|---|
| S4-T01 | Diego (P3): escenarios de medición de navegación/Dashboard y `docs/proyecto/mediciones-rendimiento.md`, que integra durante Sprint 4. Correcciones de consultas corresponden a P1 y de componentes a P2. |
| S4-T02 | Diego (P3): escenarios de medición PDF y `docs/proyecto/mediciones-rendimiento.md`. Alan corrige el compilador y Pablo `src/lib/pdf.ts`; Diego repite la medición sin editar esos archivos. |
| S4-T03 | Zamora (P3): `src/modules/seguimiento/urgencia-vistas.ts` y su `.test.ts`, adaptador compartido de fecha del país y urgencia. Reutiliza `src/modules/acciones/urgencia.ts` sin reescribirlo; P1/P2 integran el adaptador en sus archivos. |
| S4-T04 | Zamora (P3): `e2e/dashboard.spec.ts` y casos de regresión de avance/urgencia. Los fallos de consultas o interfaz se corrigen en los archivos propios de P1/P2. |
| S4-T05 | Alan (P1): `src/modules/organizaciones/queries.ts`, `src/modules/planes/queries.ts`, `avance.ts` y sus pruebas de métricas. No modifica `seguimiento/queries.ts`, que pertenece a Pablo. |
| S4-T06 | Alan (P1): `src/modules/reportes/schemas.ts`, `compilacion.ts`, `queries.ts` y pruebas del contrato compilado. Pablo consume ese contrato en `src/lib/pdf.ts`. |
| S4-T07 | Pablo (P1): `src/modules/seguimiento/queries.ts`, `src/modules/acciones/queries.ts` y pruebas de próximos/vencidos. Consume `seguimiento/urgencia-vistas.ts` de Zamora sin modificarlo. |
| S4-T08 | Pablo (P1): `src/lib/pdf.ts` y pruebas de generación serverless. Alan mantiene compilación/consultas; Diego integra dependencias en `package.json` y lockfile durante Sprint 4; Salas integra `astro.config.mjs` y despliegue. |
| S4-T09 | Salas (P2): pruebas de permisos/login, migraciones RLS necesarias y `docs/evidencias/rnf15.md`. Diego integra esas mediciones en `docs/proyecto/mediciones-rendimiento.md`; las correcciones de `src/modules/auth/permisos.ts` son de P3. |
| S4-T10 | Salas (P2): `src/components/dashboard/EstadoUrgencia.tsx`, sus pruebas y `src/styles/contraste.test.ts`. José integra el componente en tarjetas/listas y mantiene los cambios de estilos globales. |
| S4-T11 | José (P2): `src/components/dashboard/TarjetasDashboard.tsx`, `src/pages/app/index.astro` y pruebas de presentación. Reutiliza contratos de P1 y `EstadoUrgencia.tsx` de Salas. |
| S4-T12 | José (P2): `src/components/dashboard/ListadoSeguimiento.tsx` y sus pruebas. Consume `seguimiento/queries.ts` de Pablo y el indicador de Salas sin editar esos archivos. |

### Pruebas del sprint 4

| Qué se prueba | Casos |
|---|---|
| `calcularUrgencia` (Vitest) | Más de 15 días da verde; 15 días o menos y más de 5 da amarillo; 5 días o menos da rojo; vencida sigue roja |
| Estados terminales (Vitest) | Cumplida y Cancelada devuelven verde aunque la fecha esté vencida |
| Sin fecha de término (Vitest) | Una acción sin fecha no produce error y devuelve verde |
| Independencia de ejes (Vitest) | Una acción En desarrollo devuelve verde, amarillo o rojo según su fecha, no según su estado |
| `estaVencida` (Vitest) | Marca vencida una acción no terminal con fecha pasada; no marca las cumplidas ni las canceladas |
| `diasRestantes` (Vitest) | Hoy da 0; mañana 1; ayer −1; ignora la hora del día |
| Avance del plan (Vitest) | Sin acciones da 0 %; todas cumplidas 100 %; las canceladas no cuentan |
| Urgencia no almacenada (pgTAP) | Ninguna tabla tiene columna de urgencia ni de color |
| País por omisión (Playwright) | Al iniciar sesión, el dashboard abre en el país del usuario sin selección manual |
| Etiqueta de texto (Playwright) | Cada indicador de color va acompañado de su etiqueta, legible sin depender del color |
| Base técnica PDF | Compilación del conjunto de prueba y generación de un PDF válido en Astro SSR/Vercel mediante JavaScript, sin Puppeteer ni Chromium |
| Rendimiento | Medición con los datos semilla de navegación, login, dashboard y exportación PDF real frente a RNF14 a RNF17 |

### Gate 4

**Aprobado (GO técnico local) el 19 de octubre de 2026.** Evaluado sobre `integracion/fase-4`, con los PR 16, 17 y 18 fusionados y los ajustes de cierre documentados en [gate-4.md](../evidencias/gate-4.md). Batería: 409 comprobaciones pgTAP (35 archivos), 559 unitarias (72 archivos), 99 E2E aprobadas y cinco omisiones por ámbito de viewport, con `E2E_AUTH=1`; check sin errores ni advertencias y build Vercel completo.

- [x] Batería completa en verde: `npm run db:test`, `npm run test` y `npm run test:e2e`
- [x] Prueba unitaria de `urgencia.ts` cubriendo los tres tramos: más de 15 días, entre 15 y 6, y 5 o menos
- [x] El indicador de urgencia es independiente del estado: una acción En desarrollo puede estar verde, amarilla o roja según su fecha (RF90)
- [x] La urgencia no está almacenada en ninguna columna de la base de datos (RF59)
- [x] Cada indicador de color lleva etiqueta de texto, legible sin depender del color (RNF13)
- [x] El dashboard abre acotado al país del usuario sin selección manual (RF16)
- [x] El dashboard muestra organizaciones activas, planes activos, porcentaje de avance, acciones próximas a vencer y vencidas (RF17)
- [x] Desde cada elemento del dashboard se accede al registro de origen (RF60)
- [x] Compilador y generador PDF reales funcionan en Astro SSR/Vercel, con datos de referencia y sin navegador embebido; HU22 se completa en Fase 5
- [x] Rendimiento medido con el volumen de referencia y registrado: navegación, login, dashboard y exportación PDF real dentro de los umbrales de RNF14 a RNF17

**Evidencia de rendimiento:** 30 muestras por escenario de navegación/PDF; 100 de login y 200 por recorrido de permisos. p95: navegación habitual ≤ 346,64 ms, login 24,2 ms, permisos ≤ 3,5 ms, Dashboard habitual ≤ 556,89 ms, carga de 500 filas realmente visibles 2.341,47 ms, PDF completo 728,74 ms. Navegación y transporte PDF se limitan a 5 Mbps en laboratorio; el PDF conserva 52 Organizaciones, 302 Planes y 2.106 Acciones. Las muestras y las diferencias de entorno frente a las corridas históricas quedan registradas; la certificación de Cloud y sus condiciones reales se repite en S5-T01.

### Evidencia y responsables del Gate 4

| Comprobación | Tareas que producen la evidencia |
|---|---|
| Umbrales, fecha local, independencia de estado y no persistencia | Zamora T03/T04 con Vitest, pgTAP y E2E. |
| Métricas/avance, país inicial, próximas/vencidas y enlaces | Alan T05, Pablo T07 y José T11/T12; Zamora T04 verifica integración. |
| Etiquetas, contraste, teclado y móvil | Salas T10 y José T11/T12. |
| Compilación y PDF real ejecutable en Vercel | Alan T06 y Pablo T08; Diego T02 mide el recorrido completo. |
| RNF14–RNF17, volumen, muestras, red y p95 | Diego T01/T02 integra el registro; Salas T09 aporta login/permisos. RNF16/RNF17 exigen menos de tres segundos. |
| Batería completa e inventario | Las doce tareas aportan sus resultados a H4-GATE; medir no autoriza editar código de otra pareja. |

### Contexto de trabajo — Fase 4

La Fase 4 construye dashboard y seguimiento. No depende de los módulos de evidencias, indicadores y donaciones de Fase 3, por lo que pueden avanzar en paralelo. Las consultas dependientes del modelo modificado se integran tras comprobar el bloque inicial de adaptación; el trabajo independiente puede avanzar antes.

La lógica del semáforo ya está implementada y probada en `src/modules/acciones/urgencia.ts`, con sus pruebas en `urgencia.test.ts`. Se usa tal como está; no se reescribe.

**El concepto que la sostiene.** El estado de una acción y su urgencia son ejes independientes. El estado lo asigna la persona responsable: No iniciada, En desarrollo, Cancelada o Cumplida. La urgencia la calcula el sistema comparando la fecha de término con el día actual: verde si restan más de quince días, amarillo con quince o menos y más de cinco, rojo con cinco o menos y después de vencer. Una acción En desarrollo puede estar verde, amarilla o roja según su fecha. La urgencia no se almacena nunca: si se guardara, quedaría desactualizada el día en que nadie entre al sistema.

**Dashboard.** Muestra tarjetas con las métricas del país —organizaciones activas, planes activos, porcentaje de avance— y las acciones próximas a vencer y vencidas. Al entrar viene acotado al país del usuario, sin pedir selección. Desde cualquier elemento se llega al registro de origen conservando el contexto de la jerarquía, y toda vista de un plan muestra el nombre de la organización y del programa.

Cada indicador de color va acompañado de una etiqueta de texto, porque el estado no puede depender solo de la vista cromática: es requisito de accesibilidad, no una preferencia estética.

**Medición de rendimiento.** La fase cierra midiendo con los datos semilla ya cargados y dejando registrados los resultados frente a los umbrales del documento. Las condiciones de medición están fijadas: percentil 95 de las peticiones, volumen de referencia de 3 países, 50 organizaciones, 300 planes y 2.000 acciones, y conexión de al menos 5 Mbps. Sin esas condiciones, un número suelto no se puede aprobar ni rechazar.

**Base técnica PDF.** Se construyen la compilación de datos y la generación JavaScript para medir el recorrido real de exportación en RNF17. La utilidad se ejecuta en Astro SSR/Vercel y se reutiliza en Fase 5; no se mide un archivo estático o vacío.

**Fuera de alcance.** La entrega completa de Reportes —interfaz de filtros, previsualización, plantilla institucional, visibilidad y auditoría—, el sitio público, el módulo de cotización y el acceso de invitado se completan en Fase 5.

**Nota sobre avisos por correo.** Las notificaciones de vencimiento se conversaron con la contraparte en la primera reunión pero no forman parte del documento entregado. Están registradas como pendiente y requieren confirmación de FGE antes de incorporarse. Si se aprueban, entran como ampliación de esta fase.

**Reglas que aplican durante toda la fase.** Las mismas de la Fase 0.

---

## Fase 5 — Cierre

**Fase cerrada según confirmación del equipo.** El alcance de Fase 5 comprende catálogo, carrito y cotizaciones, Auditoría, Invitados, Reportes, sitio institucional y documentación. Los resultados y pendientes se contrastan con la evidencia de cada tarea y su versión.

> **Requisito de entrada: Gates 3 y 4 aprobados.** Los reportes consolidan evidencias, indicadores y donaciones (fase 3) y métricas de seguimiento (fase 4); no se pueden generar sin ambas cerradas.

### Cubre

| | Identificadores |
|---|---|
| **Historias** | HU22, HU23, HU24, HU25 · HU05 (pantalla de consulta) |
| **Funcionales** | RF09, RF10, RF11, RF12, RF61, RF62, RF63, RF65, RF69, RF70, RF86, RF87, RF88, RF89, RF91, RF92, RF93, RF94, RF95, RF100, RF101, RF102 |
| **No funcionales** | RNF6, RNF31, RNF32, RNF33, RNF35, RNF40, RNF41, RNF42, RNF44 |

| Módulo | Contenido | Historias | Requerimientos |
|---|---|---|---|
| `reportes` | Filtros, consolidación y exportación PDF | HU22 | RF61-RF63, RF91 |
| `invitados` | Solicitud, aprobación, enlace de un solo uso y revocación | HU23 | RF09-RF12, RF69 · RNF6 |
| `cotizaciones` | Formulario público y bandeja interna de solicitudes | HU24 | RF86-RF89, RF100-RF102 |
| Sitio público | Información institucional, cifras agregadas y los dos accesos | HU25 | RF92-RF95, RF70 |
| `auditoria` | Pantalla de consulta filtrable | HU05 | RF65 |
| Entrega | URL operativa en Vercel/Supabase Cloud, traspaso, respaldos y dossier técnico para TDT/Fundación | — | RNF31-RNF33, RNF35, RNF40-RNF42, RNF44 |

### Reparto del trabajo

Contrato previo: matriz de visibilidad por rol (`src/modules/visibilidad/matriz.ts`), que condiciona el trabajo de las tres parejas.

| Pareja | Frente | Requerimientos que cierra | Archivos propios |
|---|---|---|---|
| **1 — Alan y Pablo** | Reportes: filtros, compilación de datos, generación del PDF y versión agregada para terceros | RF61, RF62, RF63, RF91 | `src/modules/reportes/`, `src/lib/pdf.ts`, `src/pages/app/reportes/` |
| **2 — Bastián Salas y José** | Sitio público con los dos accesos, plantilla visual del reporte, matriz de visibilidad y producción/traspaso | RF70, RF92, RF93, RF94, RF95 · RNF31-RNF33, RNF35, RNF40, RNF41 | `src/pages/index.astro`, `src/pages/nosotros/`, `src/pages/programas/`, `src/components/publico/`, `src/components/reportes/`, `src/modules/visibilidad/`, `src/styles/globals.css`, `astro.config.mjs`, `package.json`, lockfile, configuración de producción, `docs/operacion/instalacion-traspaso.md`, `docs/tecnica/dossier-tecnico.md` |
| **3 — Bastián Zamora y Diego** | Módulo de cotización, acceso de invitado, auditoría consultable, manual y documentación de seguridad | RF09, RF10, RF11, RF12, RF65, RF69, RF86, RF87, RF88, RF89, RF100, RF101, RF102 · RNF6, RNF31-RNF33, RNF35, RNF41, RNF42 | `src/modules/cotizaciones/`, `src/modules/invitados/`, `src/modules/auditoria/`, `src/pages/cotizacion/`, `src/pages/solicitar-acceso/`, `src/pages/invitado/`, `src/pages/app/cotizaciones/`, `src/pages/admin/invitados/`, `src/pages/admin/auditoria/`, `docs/uso/manual-usuario.md`, `docs/operacion/seguridad-accesos.md` |

El sitio público es la cara visible del proyecto y la que verá la contraparte en la presentación final, por lo que va con la pareja de diseño. La plantilla visual del reporte también: José entrega `src/modules/reportes/plantilla-institucional.ts` y componentes de previsualización; Pablo integra el contrato en `src/lib/pdf.ts` y Alan en las páginas de Reportes. El archivo visual es la excepción explícita de P2 dentro del módulo compartido; José no modifica el generador.

La matriz de visibilidad ya existe en el repositorio como declaración; en esta fase se aplica efectivamente al serializar. La define la pareja 2 pero la consumen las tres, así que tiene que estar acordada en la sesión inicial de la fase.

Bastián Salas, encargado de producción, consolida URL, traspaso, instalación y dossier técnico. Zamora mantiene el manual y Diego la guía de seguridad. La Pareja 1 aporta esquema, migraciones, almacenamiento y respaldos; la Pareja 2 aporta permisos/RLS, auditoría y visibilidad. Cada pareja documenta durante el desarrollo; Fase 5 consolida y verifica ese material.

### Mapa individual de archivos — Sprint 5

Las carpetas del reparto anterior se delimitan por estos archivos. Este mapa prevalece sobre una lectura que atribuya toda la carpeta a más de un frente. Las rutas nuevas son contratos previstos, no implementación existente.

| Tarea | Titularidad e integración |
|---|---|
| S5-T01 | Salas (P2), encargado de producción: Vercel/Supabase Cloud, variables de producción, `astro.config.mjs`, `package.json` y lockfile; `docs/operacion/instalacion-traspaso.md` y `docs/tecnica/dossier-tecnico.md` durante Sprint 5. Cada autor conserva su guía técnica y aporta contenido; integridad/RLS mantienen sus dueños. |
| S5-T02 | Diego (P3): `src/modules/invitados/`, `src/actions/invitados.ts`, páginas de solicitud/consulta y administración de Invitados, y pruebas de sesión. Zamora integra `src/actions/index.ts`; Salas mantiene SQL y pruebas RLS. |
| S5-T03 | Zamora (P3): `src/modules/cotizaciones/`, `src/actions/cotizaciones.ts`, páginas públicas/internas de cotización y pruebas de negocio/correo. Integra `src/actions/index.ts` y consume componentes y visibilidad de P2. |
| S5-T04 | Zamora (P3): `src/modules/auditoria/`, `src/pages/admin/auditoria/`, pruebas de consulta y `docs/uso/manual-usuario.md`. Salas mantiene políticas/auditoría SQL y consolida el dossier técnico. |
| S5-T05 | Alan (P1): schemas/compilación/queries de `src/modules/reportes/`, `mutations.ts`, `src/pages/app/reportes/` y pruebas internas/exportación. Consume componentes de José; Pablo integra plantilla y cambios en `src/lib/pdf.ts`. |
| S5-T06 | Alan (P1): `docs/tecnica/esquema-base-datos.md` y comprobaciones de reconstrucción. Documenta las migraciones existentes sin reescribir SQL de Diego/Salas ni regenerar el archivo central de tipos. |
| S5-T07 | Pablo (P1): `src/modules/reportes/externo.ts` y pruebas del contrato agregado; `src/lib/pdf.ts` integra la generación externa y la plantilla institucional. Alan mantiene compilación interna y páginas. |
| S5-T08 | Pablo (P1): scripts/configuración de respaldo y restauración de datos/archivos y `docs/operacion/respaldos-recuperacion.md`. Salas integra configuración compartida de producción; el ensayo usa un destino aislado. |
| S5-T09 | Salas (P2): `src/modules/visibilidad/`, SQL/pruebas RLS, consultas de Evidencias y endpoints públicos dinámicos `src/pages/api/publico/`. Cada dueño integra el contrato de visibilidad en su módulo; Salas no modifica Reportes/cotizaciones/Invitados. |
| S5-T10 | Diego (P3): `docs/operacion/seguridad-accesos.md` y documentación de evidencias de seguridad; describe Auth, RLS, auditoría, URLs firmadas y publicación. Salas aporta resultados e integra la guía en el dossier sin editarla; conserva sus migraciones y pruebas SQL. |
| S5-T11 | José (P2): portada/páginas institucionales, `src/components/publico/`, manifiesto, recursos PWA y `src/styles/globals.css`. Consume endpoints dinámicos de Salas para publicaciones; no modifica queries ni firmas de Storage. |
| S5-T12 | José (P2): `src/components/reportes/` y `src/modules/reportes/plantilla-institucional.ts`, excepción de titularidad visual dentro del módulo de P1. Pablo integra ese contrato en `src/lib/pdf.ts`; Alan lo consume en previsualización. |

### Pruebas del sprint 5

| Qué se prueba | Casos |
|---|---|
| Filtrado del reporte (Vitest) | El reporte para donantes no incluye datos de contacto, documentos legales ni identidad de personas |
| Período vacío (Vitest) | Un rango sin registros devuelve aviso y no genera documento |
| Agregación de métricas (Vitest) | Los totales se agrupan correctamente por unidad de medida |
| Solicitud de invitado (Vitest) | Exige nombre y correo; institución y motivo son opcionales |
| Enlace de invitado (Vitest) | Vigente 24 horas desde el primer uso; caducado después; un enlace ya usado no vuelve a servir |
| Revocación (Vitest) | Revocar un acceso vigente invalida la sesión de inmediato |
| Matriz de visibilidad (Vitest) | Cada rol obtiene solo sus categorías; una categoría restringida pedida por un Invitado es denegada |
| Formulario de cotización (Vitest) | Exige nombre, correo, organización o tipo de producto y descripción; teléfono y cantidad son opcionales |
| Aislamiento de la cotización (Vitest) | El listado que ofrece el formulario contiene solo organizaciones activas, sin datos de contacto |
| Estados de la cotización (Vitest) | Solo admite los cinco estados; una solicitud enviada no otorga sesión |
| Sitio público (Playwright) | Ninguna página pública expone datos personales ni enlaces a documentos legales |
| Dos accesos (Playwright) | La portada ofrece los dos botones rotulados y cada uno lleva a un destino distinto |
| Acceso de invitado (Playwright) | Flujo completo: solicitar acceso, aprobación del Administrador, recibir enlace, entrar en modo lectura |
| Cotización (Playwright) | Enviar una solicitud desde el formulario público y verificar que aparece en la bandeja del Coordinador del país |
| Auditoría (Playwright) | El historial se filtra por usuario, fecha, país, tipo de operación y entidad, y no ofrece ninguna acción de edición |

### Gate 5

**Verificación del candidato — 27 de octubre de 2026.** Se conserva la comunicación
histórica de cierre del equipo y el cambio de alcance de `6827b57`. La revisión
técnica posterior registra resultados y pendientes en [gate-5.md](../evidencias/gate-5.md).
No acredita todavía el traspaso institucional, la recuperación funcional completa
ni el despliegue del candidato corregido. Las casillas históricas no se rellenan
por inferencia ni se equipara el cierre comunicado con pruebas no realizadas.

**Registro de cierre.** El equipo informa su cierre. La lista mantiene los criterios funcionales y las casillas registradas, sin atribuir comprobaciones retrospectivas ni recepción institucional.

- [ ] Batería completa en verde: `npm run db:test`, `npm run test` y `npm run test:e2e`
- [ ] El PDF se genera aplicando logotipo, tipografía y colores del Manual de Marca (RF63)
- [ ] El reporte para donantes externos no contiene datos de contacto, documentos legales ni identidad de personas (RF91)
- [ ] Si el período consultado no tiene registros, el sistema avisa y no emite un documento en blanco
- [ ] La solicitud de acceso de Invitado exige nombre y correo, y requiere aprobación del Administrador (RF09, RF10)
- [ ] El Invitado accede por enlace de un solo uso y su sesión caduca a las 24 horas del primer uso (RF10, RNF6)
- [ ] Cada acceso de Invitado queda registrado con identidad declarada, fecha y hora (RF11)
- [ ] Revocar un acceso invalida la sesión de inmediato (RF69)
- [ ] La matriz de visibilidad se aplica **en el servidor**, verificado con una petición fuera de la interfaz (RF70)
- [ ] La portada ofrece los dos accesos rotulados y separados, con destinos distintos (RF86, RF92)
- [ ] Una solicitud de cotización llega al Coordinador del país y aparece en su bandeja (RF89, RF100)
- [ ] Enviar una solicitud de cotización no otorga ningún acceso al sistema de gestión (RF102)
- [ ] El sitio público no expone ningún dato personal ni documento legal (RF93)
- [ ] El historial de auditoría es consultable y filtrable, y no puede editarse desde la plataforma (RF65)
- [ ] La aplicación es instalable como PWA (RNF40)
- [ ] **Aplicación desplegada en Vercel con Supabase Cloud, accesible en la URL pública operativa acordada**, con login y flujos principales comprobados; plan/configuración que sostengan servicio multipaís continuo, con límites y recuperación documentados (RNF35)
- [ ] **Cuentas de Supabase Cloud y Vercel y cuenta de Administrador traspasadas documentalmente a la persona designada por FGE**, con acceso comprobado y sin depender de cuentas personales del equipo (RNF41)
- [ ] Respaldos automáticos diarios verificados (RNF31)
- [ ] Procedimiento de recuperación documentado y probado (RNF32)
- [ ] Manual de usuario entregado a la contraparte
- [ ] Dossier técnico e instalación entregados a TDT/Fundación: esquema, migraciones, servicios/dependencias, configuración, permisos, archivos, despliegue y respaldos (RNF33)
- [ ] Datos y cuentas de demostración separados de la entrega operativa, catálogos/cuentas necesarios identificados y preparación/carga inicial documentada
- [ ] Migración posterior a AWS consignada a cargo de TDT Media Tech y Fundación; no se exige AWS desplegado ni se promete una fecha

### Evidencia y responsables del Gate 5

| Comprobación | Tareas que producen la evidencia |
|---|---|
| Reportes internos/externos, PDF institucional, filtros, auditoría y período vacío | Alan T05, Pablo T07 y José T12; Pablo integra la plantilla en el generador. |
| Solicitud/aprobación, enlace de un uso, sesión 24 h y revocación | Diego T02; Salas T09 verifica límites de acceso. |
| Cotización pública, correo, bandeja y ausencia de sesión de gestión | Zamora T03; catálogo/destinatario mantienen su pendiente real. |
| Consulta de auditoría y manual | Zamora T04; los eventos siguen protegidos por SQL de Salas. |
| Visibilidad, publicaciones vigentes y URLs de hasta cinco minutos | Salas T09; cada dueño integra el contrato. José T11 prueba retirada sin rebuild/caché. |
| PWA, marca y accesos públicos separados | José T11/T12. |
| URL Cloud, cuentas/Administrador, continuidad, datos ficticios y dossier | Salas T01; Alan T06 y Diego T10 aportan guías verificables. |
| Respaldos diarios de base/archivos y recuperación en cuatro horas | Pablo T08 documenta un ensayo aislado; traspasar cuentas no sustituye probar la restauración. |
| Batería completa, esquema e instalación reproducible | Las doce tareas aportan evidencia; Alan T06 contrasta esquema y Diego consolida H5-GATE. |

### Contexto de trabajo — Fase 5

La Fase 5 tiene dos mitades: completar lo que le falta al sistema para ser útil hacia afuera, y dejarlo efectivamente entregado a la fundación. La segunda se pasa por alto con frecuencia y es la que decide si el trabajo sirve o queda archivado.

**Reportes de impacto.** Son lo que la fundación usa para rendir cuentas a quienes la financian. El módulo genera un PDF filtrable por rango de fechas, país, programa, organización e indicadores, que consolida organizaciones y beneficiarios, planes y acciones, acciones ejecutadas, compromisos cumplidos, donaciones e indicadores con sus resultados, aplicando el logotipo, la tipografía y los colores del Manual de Marca. Debe poder previsualizarse antes de exportarlo, y si el período no tiene registros, avisar en lugar de emitir un documento en blanco. Cada exportación queda en la auditoría con sus filtros.

La generación reutiliza la biblioteca JavaScript pura y el compilador/generador entregados en Fase 4, como `pdfmake` o `@react-pdf/renderer` según la elección comprobada. En Fase 5 se completan los filtros, previsualización, plantilla, visibilidad y auditoría, y se repite RNF17 con el Reporte completo. Puppeteer y Chromium quedan descartados.

Cuando el reporte va dirigido a donantes o instituciones externas contiene solo información agregada.

**Acceso de invitado.** Permite que una empresa donante, o alguien que evalúa colaborar, consulte el avance del trabajo. El formulario pide nombre y correo, y opcionalmente institución y motivo. El Administrador aprueba o rechaza, y solo la aprobación genera el envío del enlace, de un solo uso y con vigencia de veinticuatro horas desde su primera utilización. La sesión resultante es de solo lectura, está asociada al correo aprobado y su alcance lo determina la matriz de visibilidad. Cada acceso queda registrado, y el Administrador puede revocarlo con efecto inmediato.

**Módulo de cotización.** Es un ente externo al sistema de gestión, decidido así en la reunión de revisión: una persona que quiere comprar un producto de una organización acompañada no entra a la plataforma. Desde la portada llega a un formulario público, sin cuenta ni credenciales, que le pide nombre, correo, organización o tipo de producto y descripción de lo requerido. El listado que ofrece ese formulario proviene del sistema de gestión —solo organizaciones activas, sin datos de contacto ni antecedentes internos—, la solicitud se remite por correo al Coordinador del país y queda en una bandeja dentro de la plataforma, donde recibe su estado.

Su alcance está deliberadamente acotado: sin pasarela de pago, sin cálculo de despacho y sin seguimiento de pedidos. Enviar una solicitud no otorga acceso alguno al sistema de gestión.

**Sitio público.** Prerenderiza contenido institucional estable con la identidad del Manual de Marca. Las cifras y publicaciones se consultan en ejecución mediante endpoints dinámicos autorizados de `src/pages/api/publico/`, sin incrustar URLs de Evidencias ni respuestas sensibles en HTML estático, CDN o caché de la PWA. El servidor comprueba publicable y consentimiento antes de cada nueva respuesta/firma; retirar la marca bloquea nuevos accesos sin rebuild. Las URLs emitidas antes pueden servir hasta su vencimiento máximo de cinco minutos. No se exponen datos personales ni documentos legales. La portada conserva accesos separados a plataforma interna y cotización; las rutas de gestión sin sesión redirigen al acceso sin revelar la existencia del registro.

Junto con él se aplica efectivamente la matriz de visibilidad por rol. El servidor deniega cualquier petición de una categoría que exceda el rol de quien la hace, aunque la interfaz no la muestre.

**Auditoría consultable.** La pantalla permite filtrar por usuario, rango de fechas, país, tipo de operación y entidad afectada. Solo el Administrador accede. Los registros no pueden editarse ni eliminarse desde la plataforma por ningún perfil.

**Entrega operativa.** Desplegar la aplicación en Vercel con Supabase Cloud, en la URL pública acordada para el Gate 5. Verificar login, flujos principales y acceso de la persona designada por FGE a las cuentas entregadas. RNF41 exige traspasar las cuentas utilizadas y Administrador; estos proveedores son la decisión de esta entrega, no una obligación tecnológica permanente del requisito.

Comprobar respaldos diarios de base y archivos y recuperación dentro de cuatro horas (RNF31-RNF32). El plan de servicio y su configuración deben sostener esos compromisos: transferir las cuentas no demuestra disponibilidad ni recuperación. Entregar manual de usuario y procedimiento de preparación/carga inicial. Separar datos de demostración de información operativa; el uso de datos reales requiere entorno y tratamiento definidos y autorizados.

**Dossier de arquitectura técnica.** Bastián Salas lo consolida con los aportes del equipo y lo entrega a Fundación/TDT junto con el código y la documentación de instalación. Incluye:

- Esquema PostgreSQL, relaciones, restricciones, índices, migraciones versionadas, funciones/triggers, RLS e instalación; adaptación del modelo y RF103.
- Inventario con finalidad y ubicación en código de Auth/sesiones, Storage/buckets, Edge Functions —incluida `auth-login`—, API de datos/RPC y dependencias de identidad/RLS. Distinguir implementado, configurado y previsto; Realtime y otros servicios según uso comprobado.
- Configuración Astro/Vercel y conexión a Supabase Cloud, versiones/dependencias, nombres de variables y procedimientos por entorno, sin credenciales publicadas.
- Permisos, aislamiento territorial, auditoría, archivos y URL firmadas; puntos del código que dependen de Supabase.
- Respaldos y restauración de base y archivos, preparación del entorno operativo y separación de datos de prueba.
- Instalación, operación, traspaso de cuentas y dependencias que TDT deberá evaluar para AWS.

**Migración posterior.** TDT Media Tech y Fundación ejecutarán la migración a infraestructura propia AWS después de esta entrega. El equipo entrega la aplicación operativa en Vercel/Supabase y el dossier; no implementa ahora un despliegue alternativo ni decide equivalencias de servicios AWS. Gate 5 no exige ese alojamiento posterior.

**Reglas que aplican durante toda la fase.** Las mismas de la Fase 0.

---

## Fase 6 — QA, correcciones y cierre técnico (Sprint 6)

**Fechas:** lunes 26 a viernes 30 de octubre de 2026, conforme al calendario vigente. La semana del 2–6 de noviembre queda como margen de estabilización sin nuevo sprint. Revalida el alcance vigente de Fases 0–5 y corrige defectos; no agrega funcionalidades. El equipo comunica Gate 5 cerrado y H6-CIERRE conserva su revisión independiente. Doce tareas técnicas, dos por integrante; no se afirma aquí que Sprint 6 esté iniciado en Jira.

**Trabajo actualizado antes de ejecutar Sprint 6.** Se sustituyen las actividades comerciales por cuatro comprobaciones de la candidata de gestión: recuperación/sesión en Cloud (Salas T02), consistencia de metas/resultados, avance y Donaciones (Zamora T03), recorridos de gestión con filtros y paginación en escritorio/móvil (Zamora T04), y privacidad tras logout o revocación (Diego T10). Las fichas completas están en `planificacion-jira.md`; estas comprobaciones no se dan por realizadas ni se presuponen fallos. Primero se contrasta la evidencia existente para no repetir trabajo ya acreditado en la misma candidata.

### Reparto y archivos — Sprint 6

La persona responsable de cada tarea reproduce, corrige y vuelve a comprobar los defectos de su alcance con apoyo de su pareja. La pareja revisora asignada valida la entrega; la autoría previa del archivo no limita quién puede corregirlo. Los solapamientos se coordinan por tarea y archivo concreto, sin duplicar la corrección. Los cambios SQL son incrementales y su numeración se comprueba contra el historial real.

**Ensayos reutilizables sin dependencias entre integrantes.** Cada tarea puede ejecutarse por separado. Si ya existe evidencia que cubra los mismos criterios, versión, entorno y condiciones, puede reutilizarse sin esperar a otra persona ni repetir el ensayo. Se identifica qué se comprobó y se repite lo que falte o cambie. La única coordinación general es avisar si se van a editar simultáneamente los mismos archivos; la revisión por la pareja asignada se mantiene.

**Términos de los ensayos.** Restaurar la base significa recuperar una copia de seguridad en una base de prueba separada y comprobar que tablas, registros y relaciones vuelven correctamente; también se recuperan los archivos de Storage desde su propio respaldo. El ensayo no reemplaza ni borra la base operativa. PWA significa aplicación web progresiva: esta misma web se puede instalar con un icono en un móvil o computador. Se verifica su instalación, apertura y cierre de sesión; no se presupone funcionamiento completo sin Internet.

E2E significa prueba de extremo a extremo: recorrer la aplicación como un usuario, desde iniciar sesión y completar un formulario hasta comprobar que el dato guardado aparece correctamente. Puede automatizarse con Playwright; no es solo una prueba de una función aislada.

**Datos para medir rendimiento.** El conjunto de referencia es `scripts/seed-volumen.sql`: agrega 50 Organizaciones con nombre `Volumen %`, 300 Planes y 2.100 Acciones distribuidas entre Chile, Argentina y Uruguay. Los totales de la base pueden ser mayores si también hay datos base o demo. `supabase/seed.sql` prepara los datos base y `scripts/seed-demo.sql` añade una demo pequeña (2 Planes y 6 Acciones); ninguno sustituye por sí solo al conjunto de rendimiento. Antes de medir se comprueban conteos, filtros y sesión; se conserva la misma carga para comparar versiones, porque las fechas del script de volumen incluyen aleatoriedad. La carga se realiza únicamente en una base de pruebas separada de la demo y del Supabase Cloud operativo, preferentemente local. Se identifica el destino antes de cargar y no se ejecutan cargas de volumen ni resets sobre los entornos conservados.

| Tarea | Responsable y alcance de ejecución |
|---|---|
| S6-T01 | Diego (P3): comprobar migraciones, integridad RF103, semillas, volumen y tipos; corregir los archivos necesarios y coordinar la numeración SQL con las demás tareas. |
| S6-T02 | Salas (P2): publicar la candidata y comprobar acceso/recuperación en Cloud. Si aún no existe una cuenta institucional o receptor designado, basta una cuenta demo autorizada para la validación técnica; los datos de entrega al cliente quedan identificados como pendientes. |
| S6-T03 | Zamora (P3): verificar Indicadores, Donaciones y avance con datos conocidos; reproducir, corregir y comprobar los fallos encontrados en reglas, consultas, formularios o sesiones. [Evidencia](../evidencias/s6-t03-indicadores-donaciones-avance.md). |
| S6-T04 | Zamora (P3): ejecutar recorridos de gestión en escritorio/móvil, filtros/paginación y sesiones; ajustar Playwright y los archivos necesarios para corregir fallos. Reutilizar escenarios comunes con las otras tareas sin repetir pruebas equivalentes. [Evidencia](../evidencias/s6-t04-recorridos-gestion.md). |
| S6-T05 | Alan (P1): medir la candidata con los datos identificados de `scripts/seed-volumen.sql` y consolidar `docs/proyecto/mediciones-rendimiento.md`; aplicar las optimizaciones necesarias y contrastar contenido y permisos. |
| S6-T06 | Alan (P1): contrastar datos, consultas y Reportes; corregir consultas, agregaciones, índices, tipos y consumidores afectados y comprobar los resultados. |
| S6-T07 | Pablo (P1): comprobar y corregir el flujo móvil de carga con un conjunto pequeño y conocido de imágenes y video: previsualización, procesamiento, subida, confirmación, interrupción, reintento y acceso privado. Usar la conexión disponible y registrar condiciones; no exigir 4G ni una velocidad mínima para aprobar el flujo funcional. |
| S6-T08 | Pablo (P1): comprobar respaldos de base y archivos, restaurarlos en un destino de prueba separado y validar datos y servicios. Ajustar scripts y documentar los pasos y resultados del ensayo. |
| S6-T09 | Salas (P2): verificar y corregir autorización, RLS, RPC, Storage, Auth y auditoría afectados por la tarea; repetir los casos corregidos y presentar pruebas a la pareja revisora. |
| S6-T10 | Diego (P3): comprobar y corregir privacidad, revocación y consentimiento en Reportes, Invitados, publicaciones y archivos. Cubrir logout, atrás, recarga y otra pestaña; distinguir bloqueo de nuevas firmas y expiración de URLs previas. |
| S6-T11 | José (P2): verificar y corregir navegadores, móvil, accesibilidad e instalación de la web como PWA; puede ajustar páginas, formularios, estilos y configuración de pruebas necesarios. |
| S6-T12 | José (P2): consolidar manual, instalación y dossier de la misma candidata, con aportes del equipo. Cualquier integrante puede aportar cambios documentales de su tarea, coordinando archivos simultáneos; José verifica coherencia y recepción. |

### Evidencia de la candidata

| Comprobación | Responsable / tareas |
|---|---|
| Reset/actualización, semillas, tipos, RF103 y concurrencia | Diego T01; Alan T06 persistencia ordinaria, Salas T09 RLS. |
| URL Vercel/Supabase, commit/build identificados y humo Cloud | Salas T02; Zamora T04 configura destino Cloud sin servidor local. |
| Unitarias y E2E de módulos, errores y permisos | Zamora T03/T04 con casos de cada frente y datos independientes. |
| p95 RNF14–RNF17, volumen/red/muestras y RNF18 | Alan T05 consolida; Pablo T07 prueba archivos en teléfono real. RNF16/RNF17 son inferiores a tres segundos. |
| Archivos íntegros, reintento/cancelación, firma/TTL y consentimiento | Pablo T07 ejecuta y corrige el recorrido; comparte tiempos con Alan T05 y escenarios pertinentes con T09/T10, sin reservar archivos por autor. |
| Respaldos diarios y recuperación aislada en cuatro horas | Pablo T08 verifica datos, objetos, referencias y servicios recuperados. |
| RLS, RPC, Invitados, contratos externos y retirada sin rebuild | Salas T09 y Diego T10 comparten escenarios y coordinan correcciones por tarea; las URLs anteriores expiran en cinco minutos. |
| WCAG, teclado, móvil, PWA y versiones exigidas | José T11; Zamora configura Playwright. Ensayo real cuando el runner no reproduce una versión; WebKit no acredita ambas versiones reales de Safari. |
| Documentación y recepción de la misma versión | José T12 consolida los aportes del equipo; Salas T02 aporta acceso comprobado y las demás tareas sus resultados de la misma candidata. |

### H6-CIERRE — decisión de término técnico

El estado y las decisiones vigentes se registran en [el expediente de Gate 6](../evidencias/gate-6.md). El 3 de noviembre Bastián autorizó publicación y cierre técnico con la desviación de login Cloud de 909 ms aceptada, versiones/Safari omitidos por falta de equipos y revisión técnica separada por agente. Se conservan esos límites, la identidad real de quien autoriza y la condición de CI/despliegue/humo exitosos; las casillas siguientes describen la lista original y no sustituyen ese registro ni convierten omisiones en pruebas aprobadas.

- [ ] La candidata final tiene trazabilidad de commit, build, configuración y URL; Playwright selecciona explícitamente local o Cloud.
- [ ] `npm run check`, `npm run build`, `npm run db:test`, `npm run test` y `npm run test:e2e` pasan; los ensayos no automatizables conservan evidencia.
- [ ] RF103, permisos, visibilidad, multimedia, consentimiento, fechas y concurrencia están revalidados; firmas/retirada respetan el TTL aprobado y no quedan objetos truncados.
- [ ] Rendimiento p95, compatibilidad con versiones identificadas, accesibilidad/PWA, respaldos y recuperación cumplen sus criterios; RNF16/RNF17 exigen menos de tres segundos.
- [ ] Los defectos que afectan un criterio están corregidos y comprobados de nuevo; un defecto sin resolver impide cerrar ese criterio.
- [ ] URL, cuentas/Administrador, manual, instalación y dossier corresponden a la misma versión y tienen registro de entrega; los pendientes no se dan por resueltos.
- [ ] PO/SM y revisión independiente registran aprobado o no aprobado con evidencia; Gate 5 está aprobado, sin autoaprobación ni aprobación por fecha.
- [ ] El 6 de noviembre es el término técnico; los hitos administrativos posteriores se mantienen separados y no exigen migración AWS por este equipo.

---


## Riesgos conocidos por fase

| Fase | Riesgo | Mitigación acordada |
|---|---|---|
| 0 | Las políticas RLS con cobertura temporal son difíciles de escribir bien | Pruebas pgTAP antes que cualquier pantalla |
| 0 a 5 | Usar `service_role` para saltar RLS cuando algo no funciona | Regla escrita en README, criterio explícito de revisión de código |
| 1 | La búsqueda insensible a acentos resuelta en JavaScript obligaría a traer todas las filas | Columna generada con `unaccent` en PostgreSQL, decidida desde el diseño |
| 2 | Tres coordinadores editando el mismo registro | Control de concurrencia optimista en compromisos, acciones, organizaciones y planes |
| 3 | Subida de archivos grandes: Vercel limita el cuerpo de petición a ~4,5 MB | Subida directa a Storage con URL firmada, decidida desde el diseño |
| 3 | La compresión de video en el navegador es costosa en tiempo de desarrollo | Se aborda después de que la subida de imágenes esté cerrada; si no cabe, se escala al equipo antes de la mitad del sprint |
| 4 | Los umbrales de rendimiento sin condiciones de medición no se pueden aprobar ni rechazar | Percentil, volumen y red fijados en el documento y en el gate |
| 4 y 5 | Generación de PDF con Chromium no cabe en funciones serverless | Librería JavaScript pura verificada en Fase 4 y reutilizada en los Reportes completos de Fase 5 |
| 5 | El entorno contratado no sostiene disponibilidad, respaldos o recuperación | Verificar plan y configuración Vercel/Supabase, respaldos y restauración; documentar operación, sin asumir que traspasar cuentas resuelve continuidad |
| 5 | Definición del catálogo de productos y destino de solicitudes comerciales | Confirmar con Fundación los productos vinculados a Organizaciones activas y los destinatarios por país; verificar catálogo, carrito, registro y correo en el entorno de entrega. |
| 3 | Adaptación y RF103 aumentan la carga de evidencias | Secuenciar con PO/SM según capacidad, sin integrar trabajo dependiente antes de comprobar el bloque |
| 3 y 4 | Consultas o pruebas siguen usando asociaciones retiradas | Inventariar y adaptar RPC, semillas, consultas y pruebas; revalidar antes de integrar |
| 5 | Dossier incompleto obliga a redescubrir dependencias al migrar | Inventario progresivo verificado con código; ejecución posterior AWS a cargo de TDT/Fundación |
| Todas | Datos ficticios y reales se mezclan | Datos/archivos de prueba durante desarrollo y preparación operativa separada; datos reales solo con tratamiento autorizado |
| Todas | El alcance comprometido supera el tiempo disponible | Priorizar por fase; recortar desde la fase 5 hacia atrás, nunca desde la 0 |

---

## Hitos de entrega

| Fecha | Compromiso |
|---|---|
| 6 de noviembre de 2026 | H6-CIERRE: término técnico de desarrollo, QA y correcciones |
| 20 de noviembre de 2026 | Presentación final en auditorio |
| 23 de noviembre de 2026 | Documentación e instalación final: URL Vercel/Supabase Cloud, traspaso y dossier para TDT/Fundación |

La migración posterior a AWS no recibe una fecha en estos hitos ni condiciona el Gate 5.
