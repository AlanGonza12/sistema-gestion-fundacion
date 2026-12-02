# RNF15 — login Cloud final, 3 noviembre 2026

**Resultado funcional: 100/100 accesos válidos y sus 100 sesiones cerradas localmente. Resultado temporal: p95 909,0 ms frente al límite de 500 ms; no cumple ese límite. Bastián autorizó expresamente aceptar y documentar la desviación para el cierre.** No se modifica el umbral ni se presenta como una prueba de tiempo aprobada.

## Versión y procedimiento

- Base publicada: 0490a869fa145f007fa2d2080d7dc97c0a025747. Supabase ncairbgkkyjtsuiknors, auth-login ACTIVE v3; fuente desplegada igual al archivo de esa base tras normalizar saltos de línea. La medición no incluye las correcciones locales de contraste, que no cambian este servicio.
- Inicio: 2026-11-04 00:55:01,708 UTC. Fin: 01:17:48,109 UTC; en Chile, 21:55:01–22:17:48 del 3 de noviembre. Duración 22 min 46 s.
- Cliente: Windows 10.0.26200, Node v24.22.1, HTTPS secuencial. Custodio declara WiFi, 65,4 Mbps descarga y 12,9 Mbps subida; no se atribuye esa declaración a una medición independiente del asistente.
- Cuenta de prueba ingresada directamente en terminal, contraseña oculta y transmitida por stdin. No se escribieron credenciales, tokens ni identidad en el resultado. No se crearon cuentas ni se cambió ninguna contraseña o perfil.
- Se hicieron 100 llamadas reales a POST /functions/v1/auth-login. Cada tiempo abarca petición HTTPS y lectura JSON, incluyendo red. Cero calentamientos excluidos; se conserva la primera muestra lenta. No se descartan errores ni se reintentan muestras rechazadas; en este ensayo no hubo rechazos.
- Cada sesión creada se cerró mediante /auth/v1/logout?scope=local, fuera de la medición, antes de la pausa de 13 s. No se solicitó cierre global. El ensayo genera los eventos de login previstos por el sistema, sin escrituras de negocio ni modificación de límites Auth.

## Resultados recalculados desde las muestras

| Magnitud | Milisegundos |
| --- | ---: |
| Mínimo | 490,55 |
| Promedio | 660,94 |
| p50 | 611,34 |
| p95 nearest-rank | **909,02** |
| Máximo | 2.485,61 |

El consolidado comprobó índices 1–100, HTTP 200 en todas las muestras, duración positiva, cierre de cien sesiones y coincidencia del resumen con las muestras. El p95 corresponde a la posición 95 del arreglo ordenado de cien elementos. [Muestras y metadatos sin credenciales](rendimiento/login-cloud-fase6-final.json).

## Contraste con el proveedor y límites

Una consulta de function_edge_logs por ventana exacta, función y User-Agent del ensayo obtuvo 99 invocaciones disponibles, todas v3/HTTP 200 en sa-east-1. Su p95 de execution_time_ms es 751 ms (mínimo 370, p50 434, máximo 2.237). Es una captura parcial y una magnitud distinta; no sustituye las cien mediciones HTTPS del cliente ni se resta de su p95 para inferir latencia de red. [Captura de duraciones del proveedor](rendimiento/login-cloud-fase6-servidor.json).

No se atribuye el exceso exclusivamente a red ni a CPU: no se instrumentaron por separado las llamadas internas de Auth/RPC. El p95 histórico de 990,7 ms se conserva con su fecha y entorno; la diferencia frente a 909,0 ms no demuestra una optimización, porque no se desplegó un cambio de login y las condiciones de cliente/red son distintas.

## Decisión del usuario

Ante las opciones «Optimizar para cumplir el límite» y «Aceptar y documentar los 909 ms», Bastián seleccionó **«Aceptar y documentar los 909 ms»** el 3 de noviembre. Se registra la desviación como aceptada para el alcance de cierre solicitado, junto a la omisión autorizada de versiones/Safari por falta de equipos. No se modifica la evidencia numérica ni se atribuye una firma de PO/SM o de otra persona a esa decisión.
