# Revisión de pantallas — José, commit 2c44b87

Revisión de Salas, Pareja 2, realizada el sábado 24 de octubre de 2026 sobre el trabajo pendiente del viernes 23. Se contrastaron las observaciones de la reunión del martes con el commit `2c44b876e496f5811da45921e7572c6275942a38`, incorporado por avance directo a la rama compartida. El informe es feedback entre compañeros; no constituye aprobación de la propia pareja.

## Resultado

**Requiere correcciones antes de integrar o presentar como terminado.** Se comprobaron mejoras visuales y cuatro problemas funcionales/de seguridad. La clave secreta publicada no se utilizó para acceder al proyecto ajeno, no se reproduce en el informe y su revocación todavía requiere confirmación de su titular.

### P1 — Clave privilegiada publicada y URL de configuración incorrecta

`.env.example:6–13` incorporó una clave secreta de Supabase y valores del proyecto `yjuuaiklogeozmdjrjcb`, distinto del Cloud FGE. Las claves secretas permiten saltarse RLS. Se restauró localmente la plantilla a `http://127.0.0.1:55321`, con ambas claves vacías. La eliminación del texto no revoca la clave ni la retira del historial. Corresponde eliminarla en Settings → API Keys del proyecto afectado y reemplazarla en los consumidores legítimos. No se comparte la nueva clave por chat ni se usa `PUBLIC_*` para un secreto. [Procedimiento oficial](https://supabase.com/docs/guides/getting-started/api-keys#rotate-a-leaked-or-compromised-key).

La URL publicada terminaba en `/rest/v1/`; `PUBLIC_SUPABASE_URL` debe ser la raíz, pues la aplicación agrega `/rest/v1`, `/auth/v1` y `/functions/v1`. Es un mecanismo comprobable de configuración defectuosa; el error exacto del equipo de José todavía no fue aportado. Tampoco se verificó el esquema/Edge/Auth de ese proyecto particular.

### P1 — El selector de año no filtra datos

En `src/pages/app/index.astro:19–31`, el año solo se lee para seleccionar una opción; no interviene en `obtenerMetricasDashboard`, `obtenerSeguimientoAcciones` ni en la presentación de sus resultados. Se prepararon dos Planes/Acciones propios, de 2024 y 2026. Al visitar los años 2024, 2025 y 2026, la lista devolvió el mismo total y mantuvo visible «Zz E2E José acción 2024». Incluso 2025, sin registros propios, conserva el resultado de 2024.

Corresponde acordar con P1 un intervalo de fechas por día calendario en la zona del país y aplicarlo consistentemente a tarjetas, gráficos, seguimiento y paginación. Debe definirse qué fecha rige el período y cómo se tratan registros que cruzan años. El filtro se valida en servidor; necesita casos de dos años distintos, un año vacío y un parámetro inválido. No basta reducir lo mostrado después de descargar todos los años si se pretende limitar el crecimiento de las consultas.

### P1 — className en HTML Astro bloquea tipos y reduce el control a 21 px

En `src/pages/app/index.astro:85` y `:106`, las etiquetas nativas `select` y `time` usan `className`. En Astro corresponde `class`; `className` se usa dentro de React. CI registra dos errores TS2322. El navegador confirmó atributo `classname`, ausencia de `class` y selector de solo **21 px de alto** en 390, 1024 y 1440 px, frente a los 48 de RNF11.

Corresponde cambiar esas dos propiedades y comprobar tipos, altura y foco por teclado. Este fallo de CI ocurre antes de ejecutar las unitarias del job; no debe describirse como un fallo de login.

### P2 — Menú reducido antes de completar los accesos de reemplazo

`src/components/layout/navegacion.ts:17–24` retira Actas, Compromisos, Donaciones e Indicadores. La ficha del Plan conserva «Nueva Acta», «Ver evidencias» y «Nueva Acción», pero no incorpora accesos explícitos a Donaciones o Compromisos. Existe «Ver indicadores» en un gráfico del Inicio; no se afirma que Indicadores haya quedado completamente inaccesible.

Corresponde completar y comprobar los recorridos contextuales antes de retirar las entradas equivalentes. Compromisos mantiene su relación con Actas, y Donaciones su relación de negocio vigente: un atajo no autoriza cambiar el modelo de datos. Debe poder alcanzarse cada operación por navegación visible, conservando país, Organización/Plan y permisos.

La prueba `src/components/layout/navegacion.test.ts` conserva expectativas anteriores: 3 fallos. No corresponde borrarlas para ocultar la regresión; deben actualizarse al contrato acordado y acompañarse de una prueba del recorrido que reemplaza cada entrada.

## Contraste con la reunión

| Observación | Estado comprobado |
| --- | --- |
| Indicadores confusos e Inicio con demasiada información | Parcial: se reduce el menú, pero Inicio conserva seis tarjetas y tres paneles de gráficos/alertas. Falta validar la comprensión; ocultar la entrada no redefine el indicador. |
| Chile y fecha junto a «Resumen del territorio» | Ubicación implementada. El estilo de la fecha queda afectado por `className`. |
| Filtro del Inicio para evitar acumular años | No cumple: cambia la selección, no los datos. |
| Seguimiento fuera del cuadro | No hubo desplazamiento horizontal en 390, 1024 y 1440 px. Se usan `min-w-0` y columnas acotadas; no se certifican todos los tamaños/textos posibles. |
| País y «Gestión y acompañamiento» a la derecha | Implementado junto al título del seguimiento. |
| Inscribir Organización comprimido | Mejora comprobada en escritorio: formulario de ancho disponible y campos organizados por grupos. La carga/edición funcionó. |
| Tamaños distintos entre Organizaciones y Planes | Los títulos de ambos listados midieron 24 px en escritorio. Inscribir usa 30 px como página de formulario. |
| Mejorar formularios | Parcial: se ajustan contenedores; la prueba de inscripción conserva controles de 48 px. No se cambian todos los componentes de formulario. |
| Ajustar indicadores | Pendiente de definición funcional; el commit no modifica sus consultas ni reglas. |
| Agregar atajos en Planes y retirar módulos equivalentes | Incompleto; véase el hallazgo de navegación. |
| Actas, Compromisos y Donaciones dentro del contexto del Plan | Actas tiene entrada visible; falta completar/probar el acceso contextual a las otras operaciones. |
| Edición de Programas | El diálogo abre a 1024 px de ancho en escritorio y permite leer/editar los campos. El cambio es global en `DialogoEdicion`; queda por comprobar sus otros consumidores y el diálogo en móvil antes de declararlo cerrado. |

## Pruebas y límites

- Stack local aislado `FGE_S5_V24`, 49 migraciones, API 55421, Astro 4365. Se conservó el stack de Valdés e Hijas y no se modificó `.env`.
- Batería completa: 755 unitarias aprobadas y 3 fallidas, todas de navegación. Una repetición posterior encontró además dos timeouts de workers del entorno; no se atribuyen a la interfaz ni sustituyen el resultado completo anterior.
- CI de `2c44b87`: tipos fallan por los dos `className`; pgTAP y Playwright figuran aprobados. El job de aplicación no llegó a sus unitarias.
- Tres E2E focalizados aprobados: controles/validación, inscripción-edición-archivo-reactivación y creación de Plan con avance 0 %. Son pruebas existentes ejecutadas en escritorio.
- Navegador real: filtro entre tres años, geometría de tres viewports, títulos, enlaces del Plan y apertura del editor de Programa. No se enviaron formularios de Programa ni se alteraron catálogos.
- Se confirmó mediante SQL que quedaron **cero Organizaciones, Planes y Acciones Zz E2E activas**. Los fixtures se retiraron por borrado lógico.
- Capturas y resultados privados en `test-results/revision-jose/`, fuera de Git. No se certifican Cloud, PWA, entrega de correo ni preferencias de los profesores por una captura local.

## Guía local para José

1. Actualizar la rama compartida y restaurar `.env.example` sin valores secretos; conservar las credenciales únicamente en `.env`, ignorado por Git.
2. Abrir Docker Desktop. Ejecutar `npm ci`, `npm run db:start` y consultar `npx supabase status` en su propia terminal privada.
3. Completar `.env` con la URL raíz y las claves de ese **mismo stack local**. No usar la URL `/rest/v1/`, una clave de otro proyecto ni datos Cloud para ejecutar `seed:auth`.
4. Ejecutar `npm run seed:auth` y `npm run dev`. Las cuentas locales de prueba usan `fge2026`; no es la contraseña de demo Cloud.
5. Corregir los dos `className` y ejecutar `npm run check`. Si el login falla, comprobar que `auth-login` responda y que las migraciones/cuentas correspondan al mismo destino. `db:reset` ya reinicia los servicios y se reserva al entorno local descartable.
6. Si una isla queda vacía después de cambiar build/dev, detener Astro y retirar únicamente su caché `node_modules/.vite`, preservando dependencias y datos. No usar reset de base como arreglo de CSS.

Los puertos 554xx usados en este ensayo son una excepción local por reservas de Windows; no se indica a José que cambie sus puertos sin comprobar un conflicto real. Sigue pendiente su mensaje/captura de error para confirmar el diagnóstico de su equipo.
