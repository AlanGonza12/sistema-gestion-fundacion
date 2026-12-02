# Pruebas Android F6 — resultados comunicados el 3 noviembre 2026

Ejecutor: Bastián. Fuente: reporte del usuario en el chat; sin observación directa del asistente ni capturas adjuntas. La fecha corresponde al reporte; hora de ejecución pendiente. URL indicada para el ensayo: https://proyecto-fundacion-01.vercel.app. Publicación preparada: commit 0490a869fa145f007fa2d2080d7dc97c0a025747; versión efectiva durante el ensayo sin corroboración independiente.

## Resultados reportados

- Dispositivo: Samsung S24, Android 16, Chrome 156.0.8078.75; conexión WiFi. Versiones transcritas del reporte del usuario.
- Cuatro archivos subidos en total. Pesos tal como los muestra el teléfono, sin conversión a bytes exactos:

| Archivo | Peso reportado | Tiempo reportado | Resultado |
| --- | --- | --- | --- |
| Foto normal | 117 KB | 2,88 s | Se abre completa y con orientación correcta |
| Foto horizontal | 108 KB | 3,64 s | Se abre completa y con orientación correcta |
| Video normal | 1,48 MB | 10,43 s | Reproducción correcta |
| Video con interrupción y reintento | 14,50 MB | No medido/reportado | Recuperación correcta, sin duplicados |

- Interrupción de carga apagando internet, reconexión y recuperación: resultado correcto y sin duplicados según el usuario.
- Chrome ofrece «Instalar» y «Crear acceso directo»; este último abre en Chrome. El usuario confirma que eligió «Instalar» y abrió correctamente la aplicación desde el icono.
- Navegación: el usuario reporta que todo se ve en orden y funciona.
- Cierre de sesión: funcionamiento correcto según el usuario. Al reabrir sin internet aparece la pantalla que exige conexión para continuar y no se muestran datos privados. La acción Atrás no fue desglosada en la respuesta.

## Datos pendientes para completar el registro

- Nombres y formatos originales; pesos exactos en bytes si se requieren para reproducir la medición.
- Hora de ejecución y capturas disponibles. No se exige repetir lo ya reportado para completar estos metadatos.
- Tiempo del video interrumpido no disponible; no se atribuye el tiempo del video normal al reintento.
- Capturas disponibles, sin credenciales ni enlaces firmados.

Estos resultados acreditan mediante reporte del ejecutor el recorrido funcional móvil, la instalación Android y la reapertura sin conexión después de logout. Aportan evidencia para S6-T07 y la parte Android/PWA de S6-T11. No certifican por sí solos RNF18 (no se midió la velocidad de subida y las imágenes son pequeñas), Safari, toda la matriz de navegadores, restauración Cloud ni cierre de Gate 6.

## Medición adicional en 4G — en curso

Bastián confirmó que pudo seleccionar 4G en su Samsung S24 y comunicó una medición de 48,6 Mbps de descarga y 33,8 Mbps de subida. La subida supera el mínimo de 5 Mbps. Se solicitó mantener WiFi desactivado y registrar peso/formato de una foto de hasta 10 MB, tiempo desde inicio hasta confirmación, apertura completa y ausencia de duplicados. El resultado de esa carga aún no se ha comunicado; no se marca RNF18 aprobado solo por la medición de red. La medición anterior por WiFi conserva su alcance.

Resultado comunicado posteriormente: imagen original JPG (.jpg), 132 KB según el teléfono; confirmación de subida en 2,94 s. Cumple los límites de tamaño (hasta 10 MB), velocidad de subida y tiempo para esta muestra reportada en 4G. Se solicitó comprobar tras recarga que abre completa y aparece una sola vez; esa confirmación está pendiente. No constituye una prueba de un archivo cercano al máximo de 10 MB ni una distribución p95 de cargas.

Confirmación final del ejecutor: después de recargar, la nueva foto abre correctamente y no está duplicada. **RNF18: aprobado para esta muestra funcional reportada en 4G**, con subida medida de 33,8 Mbps y 2,94 s hasta confirmación. Se conserva el límite de tamaño ensayado de 132 KB, sin atribuirle una prueba de 10 MB.
