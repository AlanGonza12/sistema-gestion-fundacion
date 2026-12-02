# Administrador institucional inicial

Fundación/TDT confirma el titular y el proveedor de identidad. El paquete de estructura y datos base se puede revisar e instalar en referencia antes de disponer de esa identidad. Este procedimiento se completa con TDT cuando defina la autenticación del destino.

## Contrato del sistema actual

- La identidad y el perfil usan el mismo UUID. `public.perfiles.id` referencia `auth.users.id` en la implementación Supabase.
- El perfil inicial debe tener rol `administrador`, estar activo y corresponder al correo y nombre del titular designado.
- El administrador puede tener `pais_id` nulo y actuar globalmente. El índice `perfiles_un_solo_administrador` limita el sistema a un administrador activo.
- La recuperación, el login y la desactivación deben conservar los controles y auditoría del sistema.
- La RPC `crear_coordinador` crea coordinadores mediante el modelo Auth actual. El primer administrador requiere una operación técnica del propietario y la identidad correspondiente.

## Procedimiento a completar con TDT

1. Confirmar titular, correo institucional y custodio de recuperación mediante el canal acordado.
2. TDT define la correspondencia de la identidad AWS con el UUID de perfil y adapta las referencias a Auth y sus RPC. Revisar si requiere una capa de correspondencia para identificadores del proveedor.
3. El titular establece su credencial directamente en el proveedor y completa la verificación de cuenta y factores que exija la institución.
4. El operador autorizado vincula la identidad con el perfil inicial, dentro de una operación controlada, respetando el índice de administrador único y las claves foráneas del modelo adaptado.
5. Verificar login real, cuenta activa, rol efectivo, acceso administrativo, alta de coordinador, cambio de país, recuperación y logout.
6. Confirmar ausencia de cuentas de desarrollo y registrar la aceptación del acceso por el titular. El acta contiene la identidad del responsable y la referencia de custodia que corresponda.
7. TDT conserva un procedimiento de recuperación y cambio de titular que respete la auditoría y el administrador único.

Los nombres y valores de la credencial se configuran por el titular en su entorno. El paquete contiene esquema y procedimiento, con cero usuarios en su estado inicial de referencia. La creación efectiva y aceptación del administrador institucional siguen pendientes de esa coordinación.

## Datos que faltan

- Titular y correo institucional.
- Proveedor de identidad elegido por TDT y correspondencia de identificadores.
- Responsable y mecanismo de recuperación.
- Fecha y evidencia del ensayo de acceso.
