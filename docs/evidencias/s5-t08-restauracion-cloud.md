# S5-T08 - Evidencia de restauración Supabase Cloud

**Fecha:** 25 de octubre de 2026
**Proyecto:** Fundación Gestionar
**Tipo de ensayo:** Recuperación de un respaldo real de Supabase Cloud en un entorno local independiente.

## 1. Respaldo utilizado

- Ejecución de GitHub Actions: `40222238126`.
- Artefacto cifrado: `supabase-backup-40222238126`.
- Descifrado GPG realizado correctamente.
- Validación de manifiesto y archivos SQL completada.
- Respaldo compuesto por nueve archivos SQL y siete objetos de Storage.

No se incluyen credenciales ni datos personales en este documento.

## 2. Compatibilidad y recuperación PostgreSQL

- Imagen del primer ensayo: PostgreSQL `17.11.0.004`.
- Imagen del segundo ensayo: PostgreSQL `17.11.0.006`.
- Ambas restauraciones aisladas terminaron sin errores.
- Ensayo aislado con imagen `17.11.0.006`: 17 segundos.

El tiempo de 17 segundos corresponde a la restauración aislada, no al RTO completo del sistema.

## 3. Recuperación funcional

Entorno independiente: `FGE_Recuperacion_Cloud`.

Componentes recuperados:

- 28 tablas del esquema `public`, incluyendo sus datos.
- Cinco usuarios de Supabase Auth.
- Tres buckets de Supabase Storage.
- Siete objetos y sus archivos físicos.

Resultados:

- La API Auth reconoció las cinco cuentas restauradas.
- Una cuenta ficticia pudo iniciar sesión y validar su token.
- La cuenta ficticia fue eliminada al finalizar.
- Los siete archivos se descargaron mediante la API de Storage.
- Las siete descargas fueron idénticas al respaldo.

## 4. Comparación de datos y seguridad

- Las 28 tablas de `public` conservaron la cantidad de filas de la copia Cloud.
- Se verificaron 64 políticas del esquema `public`.
- Las firmas de las definiciones de políticas coincidieron.
- Las 28 tablas conservaron la configuración de RLS.
- Las pruebas de acceso sin autorización no lograron descargar documentos privados.

Estas verificaciones no sustituyen una prueba positiva con un usuario legítimamente autorizado.

## 5. Hallazgo de calidad documental

Se identificaron cinco archivos con problemas de formato:

- Cuatro PNG de 67 bytes, con estructura incompleta.
- Un PDF de 68 bytes, sin índice `startxref`.

Los cinco archivos fueron comparados con descargas directas de Supabase Cloud:

- Cinco archivos idénticos.
- Cero diferencias binarias.

**Conclusión:** el respaldo conserva el contenido servido por Cloud. Los defectos documentales observados no fueron introducidos durante la restauración.

Queda pendiente investigar si corresponden a archivos de prueba o documentos originalmente defectuosos.

## 6. Limitaciones y pendientes

1. Validar un acceso positivo con un usuario autorizado y sus permisos reales.
2. Medir y documentar el tiempo completo de recuperación (RTO), incluyendo preparación, descifrado, restauración y pruebas funcionales.
3. Confirmar la ejecución diaria del workflow una vez integrado en la rama principal.
4. Revisar la seguridad del entorno de ensayo: Docker publica puertos en todas las interfaces; se aplicó una regla de firewall, pero no se ha demostrado aislamiento completo.
5. Revisar la validez de los documentos pequeños y registrar su tratamiento.

## 7. Conclusión

El ensayo demuestra la viabilidad técnica de recuperar los datos,
usuarios y objetos de Storage desde una copia cifrada de Supabase Cloud.

La restauración funcional básica resultó exitosa, pero S5-T08
no debe declararse completamente cerrado hasta resolver
los pendientes indicados.
