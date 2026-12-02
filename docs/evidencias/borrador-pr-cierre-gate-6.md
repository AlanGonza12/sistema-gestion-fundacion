# PR preparado — correcciones de recuperación y accesibilidad de Fase 6

Origen: feat/fase-6-pareja-2. Destino: integracion/fase-6. Base publicada: 0490a86. Estado: texto local; PR no creado.

## Descripción propuesta

La recuperación en un destino Supabase nuevo heredaba permisos adicionales y permitía a anon ejecutar funciones restringidas en Cloud. El restaurador ahora neutraliza los defaults del destino antes de reponer los ACL del volcado; la recuperación Cloud completa repite roles/RF103/Storage y conserva los permisos efectivos del origen.

Se corrige también el contraste de controles/textos verdes y el rol del grupo de gráficos. Se consolida la evidencia de recuperación, Android/PWA/4G y accesibilidad para la candidata publicada, manteniendo explícitos los pendientes de Gate 6.

Validación: recuperación Cloud aislada en 49 min 20 s; once objetos con hashes idénticos; 64 recuentos y 59 FK correctos; ACL de 82 funciones y 90 pares tabla/rol coincidentes; 78 pgTAP tras reproducir y corregir el fallo; 36 unitarias focales de respaldo y regresión unitaria completa; 54 vistas de contraste/navegación y cuatro recorridos focales de menú/semántica. Tipos y build se conservan con sus resultados finales en el expediente.

Revisión técnica independiente por agente realizada: un hallazgo de estilo de ficha corregido y verificado, sin defectos bloqueantes confirmados. No se atribuye a una aprobación humana de P3. Login Cloud medido: 100/100 válidos, p95 909,02 ms frente a 500 ms; Bastián aceptó expresamente documentar la desviación. Versiones exigidas/Safari omitidos por instrucción del usuario por falta de equipos, sin presentarlos como comprobados. El cierre formal registra esas decisiones y la aprobación real, sin firmas supuestas.
