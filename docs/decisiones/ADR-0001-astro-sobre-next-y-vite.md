# ADR-0001 — Astro como framework, sobre Next.js y React + Vite

- **Fecha:** 2026-08-26
- **Estado:** Aceptada
- **Decide:** equipo de desarrollo

## Contexto

El sistema tiene dos superficies con necesidades opuestas:

1. Un sitio público institucional (RF37 / HU24), que debe ser indexable y cargar rápido.
2. Una plataforma interna autenticada, con formularios extensos, tablero de compromisos, galería multimedia y dashboard.

Se evaluaron tres opciones: Astro SSR, Next.js y React + Vite.

## Decisión

Se adopta **Astro 7 con `output: 'server'`** e islas React.

## Alternativas descartadas

### React + Vite — descartada

Vite es un empaquetador, no un framework: no aporta servidor, rutas de API, middleware ni SSR. El sistema requiere lógica de servidor para sesión con cookies, control de acceso por país, emisión de URLs firmadas para Storage, generación de PDF, canje del enlace de invitado y envío de notificaciones.

Con React + Vite habría que construir un backend aparte (Express o similar). Eso significa dos proyectos y dos despliegues en lugar de uno: más complejidad, no menos.

### Next.js — viable, no elegida

Next.js resuelve el mismo problema y tiene un ecosistema más denso para dashboards. Se descartó por dos razones:

- El equipo ya tiene experiencia previa con Astro y ninguna con el App Router.
- El modelo de caché del App Router es una fuente frecuente de errores difíciles de diagnosticar sin experiencia previa, y el plazo de entrega es el 20 de noviembre de 2026.

La decisión se toma por conocimiento del equipo y calendario, no por capacidad técnica: ambos frameworks habrían servido.

## Consecuencias

**A favor**

- El sitio público se prerenderiza sin JavaScript.
- Modelo mental más simple: sin React Server Components ni capas de caché implícitas.
- Astro Actions cubre la validación tipada de formularios de extremo a extremo.

**En contra**

- Menos ejemplos de "Astro + Supabase" que de "Next + Supabase"; la documentación de Supabase prioriza Next.
- El estado no se comparte entre islas. **Mitigación:** cada formulario complejo se implementa como una sola isla, no como varias coordinadas.
- Ecosistema de componentes de dashboard más delgado.

## Nota

La elección del framework no es el riesgo principal del proyecto. Los riesgos reales son las políticas RLS, la subida de archivos y el alcance comprometido.
