-- S6-T09 · RF77/RF97, RNF38/RNF39: SELECT de Storage también autoriza
-- descargas y firmas directas, que omitían los RPC de auditoría. Solo Edge
-- firma binarios tras ejecutar el RPC con la identidad real. Se conservan
-- las políticas territoriales y los permisos de metadatos/carga/limpieza.
create policy documentos_solo_firma_auditada
on storage.objects as restrictive for select to authenticated
using (
  bucket_id not in ('evidencias', 'legal')
  or storage.allow_any_operation(array[
    'object.list', 'object.list_v2',
    'object.get_authenticated_info', 'object.head_authenticated_info',
    'object.info_authenticated',
    'object.sign_upload_url', 'object.upload', 'object.upload_signed',
    'object.upload_update', 'object.delete', 'object.delete_many'
  ])
);
