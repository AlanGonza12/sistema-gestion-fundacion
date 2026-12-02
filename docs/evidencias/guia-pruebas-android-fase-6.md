# Ensayo Android y PWA de Fase 6

Preparación: 2 de noviembre de 2026. Este documento es una guía y formulario; **no constituye evidencia de una prueba ya realizada**. Se usan datos ficticios. Los resultados se atribuyen a la fecha y a quien realmente ejecuta cada paso.

## Antes de empezar

La persona responsable del despliegue debe entregar una URL HTTPS y la identificación del commit candidato de F6. La URL pública actual sigue en a555e8b (F5); probarla no acredita la nueva candidata. No hace falta trasladar el sistema a AWS para realizar este ensayo.

Se prepara una cuenta de prueba por canal privado y un Plan/Acción con nombre «Zz E2E cierre móvil». No usar beneficiarios ni donantes reales. Las cuentas y archivos de ensayo se retiran al terminar por el procedimiento definido, conservando auditoría y referencias.

## Preparación que realiza Bastián en su Android

1. Anotar modelo, versión Android y versión de Chrome. En Chrome, abrir menú → Configuración → Información de Chrome.
2. Fotografiar una hoja que diga «FGE — PRUEBA», con una flecha hacia arriba y texto legible. Hacer una foto horizontal y otra vertical. Grabar un video breve de 5–10 segundos de esa misma hoja. Usar JPEG/PNG y MP4 cuando sea posible; anotar el formato real. No superar 10 MB por imagen ni 50 MB por video.
3. Guardar nombres, formatos y pesos originales. Anotar si la conexión es WiFi o móvil. No instalar herramientas ni cambiar la red para simular un resultado.
4. Las capturas o grabaciones de evidencia comienzan después de iniciar sesión. No incluyen contraseñas ni enlaces firmados. Se conservan resultados y fallos, aunque la prueba luego se repita.

## A. Flujo móvil de archivos — S6-T07

1. Abrir la URL candidata en Chrome e iniciar sesión con la cuenta autorizada.
2. Abrir el registro ficticio preparado y su opción de carga de Evidencia.
3. Seleccionar la foto horizontal. Comprobar previsualización, orientación y lectura del texto/flecha. Anotar peso/formato procesado si la interfaz lo muestra. Escribir una descripción identificable, por ejemplo «Zz E2E horizontal».
4. Iniciar la carga. Registrar hora/duración desde inicio hasta confirmación; comprobar que la aplicación no anuncie éxito antes de confirmar.
5. Recargar la galería. Debe aparecer una sola Evidencia asociada al registro correcto. Abrir el archivo y comprobar que su contenido es completo.
6. Repetir con foto vertical y video breve. Comprobar orientación y reproducción del video. Se registra un error real de formato/procesamiento si ocurre; no se marca aprobado por haber seleccionado el archivo.
7. Intentar cancelar o interrumpir una carga mientras esté en proceso. Si se corta la conexión, reconectar y usar el reintento de la aplicación. Debe quedar un único registro final, íntegro y abrible. Si la carga termina demasiado rápido para interrumpirla, registrar «no se pudo ejecutar el corte»; no inventar ese resultado. El responsable técnico contrasta además Storage y la cobertura automatizada.
8. Registrar cualquier mensaje de error y el paso exacto. Una corrección requiere repetir ese paso.

La comprobación funcional de S6-T07 no exige 4G/5 Mbps ni un tiempo fijo. Para RNF18 se necesita una medición separada con las condiciones del requisito: imagen de hasta 10 MB, red identificada con al menos 5 Mbps de subida y máximo de 30 s. La guía no convierte una carga pequeña por WiFi en certificación de todas las condiciones de RNF18.

## B. Instalación y sesión PWA — parte de S6-T11

1. Abrir la URL HTTPS candidata en Chrome, fuera de incógnito.
2. Menú de Chrome → «Añadir a pantalla de inicio» → «Instalar», si se ofrece. Anotar el texto real mostrado. Si únicamente permite un acceso directo o no ofrece instalación, registrar ese resultado; no asumir que equivale a PWA instalada.
3. Abrir desde el icono creado y comprobar nombre, icono, acceso y navegación. Registrar si abre como aplicación o solo como pestaña común.
4. Iniciar sesión, consultar el registro ficticio y navegar entre Organizaciones/Planes. Comprobar que menú y botones se pueden usar sin desbordamiento horizontal; girar el teléfono y volver a vertical.
5. Cerrar completamente la aplicación y abrirla otra vez; registrar el comportamiento de sesión sin asumir que cerrar la ventana equivale a logout.
6. Cerrar sesión mediante el control de la aplicación. Después pulsar Atrás, cerrar/reabrir y probar una ruta protegida. Debe impedir nuevo acceso a información privada.
7. Después de logout, desactivar temporalmente la conexión y abrir de nuevo. Puede aparecer un aviso sin conexión; no se exige trabajo completo offline. No debe mostrar registros privados conservados.
8. Restaurar la conexión y comprobar que se puede iniciar sesión nuevamente.

Una URL de archivo firmada antes del logout puede seguir siendo válida hasta su TTL. Eso se distingue del permiso para emitir una firma nueva. El responsable técnico comprueba emisión, auditoría y expiración; no se comparten esos tokens.

La evidencia Android no acredita las dos versiones reales de Safari ni toda la matriz Chrome/Firefox/Edge. Esas comprobaciones se registran aparte.

## Formulario de resultados

Copiar y completar sin credenciales:

- Fecha/hora y persona que ejecuta:
- URL candidata y commit comunicado:
- Modelo Android:
- Versión Android:
- Versión Chrome:
- Conexión:
- Imagen horizontal: nombre / formato / bytes originales / bytes finales si visibles / duración / resultado:
- Imagen vertical: nombre / formato / bytes originales / bytes finales si visibles / duración / resultado:
- Video: nombre / formato / bytes / duración observada / reproducción / resultado:
- Corte o cancelación: paso / mensaje / reintento / número de registros finales:
- Instalación: opción mostrada / icono / apertura como app o pestaña:
- Navegación y controles:
- Logout + Atrás + reapertura:
- Reapertura sin conexión después de logout:
- Errores encontrados y capturas conservadas:

## Restauración — trabajo del responsable técnico y del custodio

El usuario no debe ejecutar un reset ni importar una copia sobre el Supabase operativo.

1. Tener Docker Desktop disponible y confirmar si la contraseña de cifrado del respaldo está custodiada fuera de GitHub.
2. El responsable técnico identifica una copia Cloud ya existente y registra su fecha, versión y artefacto. No se sustituye por un respaldo generado desde una base local.
3. El custodio descifra localmente mediante una entrada segura; la contraseña no se envía al chat ni se imprime en logs.
4. Se verifica manifiesto/inventario y se recupera en un Supabase nuevo y separado, incluyendo Auth, base, objetos de Storage y código/configuración de funciones.
5. Se cronometra todo el recorrido y se prueban login, Plan, apertura de archivo, permisos positivos/negativos y hashes de objetos. El objetivo es RTO total ≤4 horas.
6. Se registra el acceso del receptor a las copias y la guía. Una importación SQL o un manifiesto correcto por sí solos no prueban recuperación funcional.

Referencia de instalación Android: [Ayuda oficial de Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=es).
