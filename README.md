# Sistema de Gestión Interna — Fundación Gestionar Esperanzas

Aplicación web multi-país (Chile, Argentina y Uruguay) diseñada para centralizar la planificación territorial, el seguimiento operativo, el resguardo documental y la trazabilidad administrativa de **Fundación Gestionar Esperanzas**.

> [!NOTE]
> Este repositorio se presenta como **código ejecutable en entorno local** con fines de portafolio técnico y revisión de arquitectura.

---

## Problema que resuelve

La operación distribuida en múltiples países exige coordinar organizaciones aliadas, programas institucionales, planes de trabajo y acciones en terreno sin perder consistencia ni control de acceso. El sistema reemplaza planillas dispersas y flujos manuales por una plataforma única con:

- **Aislamiento y control territorial por país**: cada coordinador opera sobre su jurisdicción asignada (con soporte de coberturas temporales auditadas) y la administración global supervisa la operación completa.
- **Trazabilidad y respaldo verificable**: control de versiones optimista, registro de auditoría, consentimientos vinculados a evidencias y generación de reportes PDF paginados.
- **Colaboración externa controlada y canal público**: acceso acotado para invitados mediante enlaces de un solo uso y sesiones revocables, junto con un catálogo público de productos y servicios con carrito y bandeja interna de cotizaciones.

---

## Módulos principales

| Módulo | Capacidades principales |
| --- | --- |
| **Organizaciones** | Registro y ficha institucional por país, ubicación, contacto, beneficiarios y estado operativo. |
| **Programas y Líneas** | Catálogo institucional de programas, líneas de acción e indicadores de seguimiento. |
| **Planes** | Planificación anual/operativa por organización y programa, con objetivos, responsables y vigencia. |
| **Acciones y Seguimiento** | Tareas asociadas a planes, estados de avance, multiselección de indicadores y métricas de dashboard. |
| **Actas y Compromisos** | Registro de reuniones, acuerdos y seguimiento de compromisos derivados. |
| **Donaciones** | Control de ingresos y aportes vinculados a la gestión territorial. |
| **Evidencias y Consentimientos** | Carga de archivos con validación MIME/tamaño, almacenamiento privado y firma temporal auditada. |
| **Reportes PDF** | Vistas de reporte paginadas, filtros consolidados y exportación directa a PDF en formato institucional. |
| **Auditoría** | Bitácora de eventos y cambios críticos para trazabilidad administrativa. |
| **Coberturas temporales** | Delegación temporal de permisos entre países otorgada y revocable por administración. |
| **Invitados temporales** | Solicitudes aprobadas, emisión de token de un solo uso, sesión opaca por cookie y revocación inmediata. |
| **Catálogo público y Cotizaciones** | Vitrina pública (`/cotizacion`), carrito sin registro y bandeja interna (`/app/cotizaciones`) con avisos por correo. |

---

## Arquitectura y seguridad

El proyecto sigue una arquitectura de **monolito modular** con frontera de autorización en base de datos:

| Capa | Tecnología / Implementación |
| --- | --- |
| **Frontend y SSR** | **Astro 7** (`output: 'server'`) + islas interactivas en **React 19** |
| **Estilos y validación** | **Tailwind CSS 4** + esquemas **Zod** compartidos por dominio |
| **Base de datos y seguridad** | **Supabase PostgreSQL** con **RLS** (Row-Level Security), funciones **RPC**, Auth y Storage |
| **Edge Functions** | `auth-login` y `firmar-documento` (más endpoint `publicar-multimedia` retirado con HTTP 410) |
| **Correo transaccional** | **Resend** (notificaciones de cotizaciones por país y acuse al solicitante) |
| **Pruebas y calidad** | **Vitest** (unitarias), **Playwright** (E2E escritorio y móvil), **pgTAP** (RLS/SQL) y **TypeScript / astro check** |

### Principios clave de diseño

- `src/pages/` y `src/actions/` actúan únicamente como adaptadores HTTP; la validación y reglas de negocio viven en `src/modules/`.
- Las sesiones autenticadas se resuelven en servidor con cookies `httpOnly` y el cliente del navegador utiliza únicamente credenciales públicas (`PUBLIC_SUPABASE_ANON_KEY`).
- La autorización real reside en **PostgreSQL mediante políticas RLS y RPC**, verificada automáticamente mediante suites `pgTAP` (`supabase/tests/`).
- La clave privilegiada (`SUPABASE_SERVICE_ROLE_KEY`) está restringida exclusivamente a `scripts/` y `supabase/functions/`.

---

## Puesta en marcha y pruebas en local

### Requisitos previos

- **Git**
- **Node.js 24** y **npm**
- **Docker** (necesario para levantar el stack local de Supabase y ejecutar `pgTAP`)

### 1. Instalación y configuración

```bash
# 1. Instalar dependencias
npm ci

# 2. Crear archivo de variables de entorno local
cp .env.example .env
```

*(En PowerShell: `Copy-Item .env.example .env`)*

### 2. Levantar Supabase local y cargar cuentas de prueba

```bash
# 3. Iniciar contenedores locales de Supabase (PostgreSQL, Auth, Storage, Studio)
npm run db:start
```

Una vez iniciado Supabase, consulta las credenciales locales generadas:

```bash
npx supabase status -o env
```

Copia `API_URL`, `ANON_KEY` y `SERVICE_ROLE_KEY` en tu archivo `.env` como `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`, respectivamente.

Luego crea los usuarios de prueba locales y ejecuta el servidor de desarrollo:

```bash
# 4. Poblar cuentas de desarrollo en Supabase Auth (clave local: fge2026)
npm run seed:auth

# 5. Iniciar aplicación en modo desarrollo
npm run dev
```

Abre [http://localhost:4321](http://localhost:4321) en el navegador.

Cuentas locales creadas por `npm run seed:auth`:
- `admin@fge.org` (Administrador Global)
- `coord.cl@fge.org`, `coord.ar@fge.org`, `coord.uy@fge.org` (Coordinadores territoriales)
- `invitado@fge.org` (Cuenta técnica de invitado)

### 3. Comandos de verificación y pruebas

| Comando | Propósito |
| --- | --- |
| `npm run check` | Verificación de tipos con `astro check` y TypeScript |
| `npm test` | Pruebas unitarias y de módulos con Vitest |
| `npm run build` | Compilación de producción de Astro |
| `npm run db:test` | Pruebas de base de datos, RLS y funciones en `pgTAP` (requiere `db:start`) |
| `npm run db:reset` | Reconstruye la base local desde migraciones y `supabase/seed.sql` |
| `npm run test:e2e` | Pruebas end-to-end en navegador con Playwright (escritorio y móvil) |
| `npm run test:all` | Ejecuta pruebas unitarias y E2E |
| `node entrega/base-inicial/verificar.mjs` | Verifica integridad del paquete SQL inicial |

---

## Documentación e historial técnico

El repositorio conserva la documentación técnica, operativa, el paquete de entrega y los registros de pruebas generados durante el desarrollo:

- **Índice general**: [docs/README.md](docs/README.md)
- **Arquitectura y esquema de datos**: [docs/tecnica/arquitectura.md](docs/tecnica/arquitectura.md) · [docs/tecnica/esquema-base-datos.md](docs/tecnica/esquema-base-datos.md) · [docs/tecnica/dossier-tecnico.md](docs/tecnica/dossier-tecnico.md)
- **Operación y seguridad**: [docs/operacion/instalacion-traspaso.md](docs/operacion/instalacion-traspaso.md) · [docs/operacion/seguridad-accesos.md](docs/operacion/seguridad-accesos.md) · [docs/operacion/respaldos-recuperacion.md](docs/operacion/respaldos-recuperacion.md)
- **Guía de entrega técnica y paquete base SQL**: [entrega/README.md](entrega/README.md) · [entrega/base-inicial/README.md](entrega/base-inicial/README.md)
- **Evidencias y mediciones**: [docs/evidencias/README.md](docs/evidencias/README.md) · [docs/proyecto/fases.md](docs/proyecto/fases.md)
- **Sistema visual y requerimientos**: [DESIGN.md](DESIGN.md) · [docs/requerimientos/REQUERIMIENTOS FINAL.md](<docs/requerimientos/REQUERIMIENTOS FINAL.md>)

---

## Estructura del repositorio

```text
.
├── docs/               # Documentación técnica, operativa, requerimientos y evidencias
├── e2e/                # Pruebas end-to-end con Playwright
├── entrega/            # Guía de entrega técnica y paquete SQL limpio de base inicial
├── public/             # Activos estáticos públicos
├── scripts/            # Utilidades de seed, respaldo, restauración y verificación
├── src/
│   ├── actions/        # Adaptadores HTTP de Astro Actions
│   ├── components/     # Componentes visuales e islas React
│   ├── layouts/        # Plantillas base de páginas
│   ├── lib/            # Clientes Supabase, manejo de sesión, archivos y motor PDF
│   ├── modules/        # Validación Zod y lógica de dominio por módulo
│   ├── pages/          # Rutas públicas, endpoints API y vistas internas (/app)
│   └── middleware.ts   # Resolución de sesión y contexto por solicitud
└── supabase/
    ├── functions/      # Edge Functions (auth-login, firmar-documento, publicar-multimedia)
    ├── migrations/     # Migraciones SQL versionadas (0001–0060)
    ├── tests/          # Suites pgTAP para RLS, RPCs y restricciones
    └── seed.sql        # Fixtures de desarrollo local
```

---

## Equipo y créditos

Proyecto desarrollado de forma colaborativa por el equipo universitario:

- **Alan Gonzalez** — Métricas de dashboard, reportes paginados y exportación PDF, multiselección de indicadores, auditoría e inventario de esquema/migraciones
- **Diego Semprun**
- **Bastián Salas**
- **Bastián Zamora**
- **Pablo Pizarro**
- **José Sánchez**
- **Sofía Díaz**
- **Franchesco Castillo**

---

## Licencia

Distribuido bajo la licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más detalles.
