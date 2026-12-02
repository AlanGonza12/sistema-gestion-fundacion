-- Demostración local de Fase 3. Personas, donantes y contactos son ficticios.
-- Ejecutar con psql -v ON_ERROR_STOP=1 contra Supabase LOCAL, como postgres.
-- Los UUID reservados identifican cada registro; repetir no duplica ni
-- sobrescribe ediciones hechas durante la demo. Las fechas se fijan al cargar.
-- Para recuperar las fechas relativas y el estado limpio: npm run db:reset,
-- y volver a ejecutar este archivo. No modifica esquemas ni supabase/seed.sql.

begin;
set local timezone = 'America/Santiago';
-- Evita dos cargas simultáneas de este mismo conjunto.
select pg_advisory_xact_lock(hashtext('fge-seed-demo-fase3'));

do $$
declare
  v_ar uuid;
  v_cl uuid;
  v_org_ar uuid;
  v_org_cl uuid;
  v_resp_ar uuid;
  v_resp_cl uuid;
  v_admin uuid;
  v_formalizacion uuid;
  v_espacios uuid;
  v_linea_formalizacion uuid;
  v_linea_espacios uuid;
  v_hoy_ar date;
  v_hoy_cl date;
  v_plan_ar constant uuid := 'd3e00000-0000-4000-8000-000000000101';
  v_plan_cl constant uuid := 'd3e00000-0000-4000-8000-000000000102';
  v_acta constant uuid := 'd3e00000-0000-4000-8000-000000000501';
begin
  select id into v_ar from public.paises where codigo = 'AR';
  select id into v_cl from public.paises where codigo = 'CL';
  select id into v_org_ar from public.organizaciones
    where pais_id = v_ar and estado = 'activa' and eliminado_en is null
    order by nombre, id limit 1;
  select id into v_org_cl from public.organizaciones
    where pais_id = v_cl and estado = 'activa' and eliminado_en is null
    order by nombre, id limit 1;
  select id into v_resp_ar from public.perfiles
    where pais_id = v_ar and rol = 'coordinador' and activo order by id limit 1;
  select id into v_resp_cl from public.perfiles
    where pais_id = v_cl and rol = 'coordinador' and activo order by id limit 1;
  select id into v_admin from public.perfiles
    where correo = 'admin@fge.org' and rol = 'administrador' and activo;
  select id into v_formalizacion from public.programas
    where nombre = 'Programa de Formalización' and estado = 'activo' and eliminado_en is null;
  select id into v_espacios from public.programas
    where nombre = 'Espacios con Valor' and estado = 'activo' and eliminado_en is null;
  select id into v_linea_formalizacion from public.lineas_accion
    where programa_id = v_formalizacion and nombre = 'Gestión de trámites administrativos' and eliminado_en is null;
  select id into v_linea_espacios from public.lineas_accion
    where programa_id = v_espacios and nombre = 'Condiciones dignas para las familias' and eliminado_en is null;

  if v_org_ar is null or v_org_cl is null or v_resp_ar is null or v_resp_cl is null
     or v_admin is null or v_linea_formalizacion is null or v_linea_espacios is null then
    raise exception 'Faltan organizaciones, responsables o catálogos activos del seed local. No se insertó la demo.';
  end if;
  v_hoy_ar := public.fecha_local_pais(v_ar);
  v_hoy_cl := public.fecha_local_pais(v_cl);
  -- Atribución a la cuenta semilla de administración; los triggers de
  -- auditoría e integridad siguen activos durante toda la carga.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  insert into public.planes (
    id, organizacion_id, programa_id, pais_id, responsable_id, nombre,
    situacion, objetivo_general, objetivos_especificos, resultado_esperado,
    fecha_inicio, fecha_termino
  ) values
    (v_plan_ar, v_org_ar, v_formalizacion, v_ar, v_resp_ar,
     '[Demo] Formalización del comedor comunitario',
     'El comedor necesita ordenar su documentación y fortalecer la gestión del equipo directivo.',
     'Preparar la documentación para la formalización y mejorar la continuidad del servicio.',
     'Actualizar antecedentes; acordar responsabilidades; capacitar al equipo de gestión.',
     'Carpeta de antecedentes completa y equipo con funciones acordadas.', v_hoy_ar - 20, v_hoy_ar + 60),
    (v_plan_cl, v_org_cl, v_espacios, v_cl, v_resp_cl,
     '[Demo] Espacio digno y alimentación para las familias',
     'La organización requiere mejoras del espacio de atención y apoyo para las entregas alimentarias.',
     'Mejorar las condiciones del espacio y sostener la atención alimentaria de 120 personas.',
     'Coordinar insumos; distribuir raciones; levantar necesidades de infraestructura.',
     'Espacio evaluado y 500 raciones distribuidas con registro de beneficiarios.', v_hoy_cl - 20, v_hoy_cl + 60)
  on conflict (id) do nothing;

  insert into public.acciones (
    id, plan_id, pais_id, responsable_id, nombre, fecha_inicio, fecha_termino, estado, linea_accion_id
  ) values
    ('d3e00000-0000-4000-8000-000000000201', v_plan_ar, v_ar, v_resp_ar,
     '[Demo] Completar carpeta de antecedentes', v_hoy_ar - 10, v_hoy_ar + 3, 'en_desarrollo', v_linea_formalizacion),
    ('d3e00000-0000-4000-8000-000000000202', v_plan_ar, v_ar, v_resp_ar,
     '[Demo] Revisar estatutos con el equipo directivo', v_hoy_ar - 5, v_hoy_ar + 10, 'en_desarrollo', null),
    ('d3e00000-0000-4000-8000-000000000203', v_plan_ar, v_ar, v_resp_ar,
     '[Demo] Taller de gestión del comedor', v_hoy_ar - 2, v_hoy_ar + 25, 'en_desarrollo', null),
    ('d3e00000-0000-4000-8000-000000000204', v_plan_cl, v_cl, v_resp_cl,
     '[Demo] Distribuir raciones a las familias', v_hoy_cl - 10, v_hoy_cl + 4, 'en_desarrollo', v_linea_espacios),
    ('d3e00000-0000-4000-8000-000000000205', v_plan_cl, v_cl, v_resp_cl,
     '[Demo] Actualizar registro de beneficiarios', v_hoy_cl - 5, v_hoy_cl + 12, 'en_desarrollo', null),
    ('d3e00000-0000-4000-8000-000000000206', v_plan_cl, v_cl, v_resp_cl,
     '[Demo] Evaluar mejoras del espacio comunitario', v_hoy_cl - 2, v_hoy_cl + 30, 'no_iniciada', v_linea_espacios)
  on conflict (id) do nothing;

  insert into public.accion_indicador (accion_id, indicador_id, meta, resultado, resultado_en) values
    ('d3e00000-0000-4000-8000-000000000203', 'numero_capacitaciones', 3, 1, now()),
    ('d3e00000-0000-4000-8000-000000000204', 'numero_raciones', 500, 450, now()),
    ('d3e00000-0000-4000-8000-000000000205', 'numero_beneficiarios', 120, 84, now())
  on conflict (accion_id, indicador_id) do nothing;

  insert into public.donaciones (
    id, organizacion_id, programa_id, pais_id, fecha, donante, tipo_donante,
    origen, tipo, descripcion, cantidad, unidad, valor_estimado, moneda,
    metodo_valorizacion, estado, registrada_por
  ) values
    ('d3e00000-0000-4000-8000-000000000401', v_org_ar, v_formalizacion, v_ar,
     v_hoy_ar, 'Cooperativa Horizonte (ficticia)', 'Empresa', 'Campaña local de apoyo comunitario',
     'dinero', '[Demo] Aporte comprometido para trámites y capacitación del comedor.',
     250000, 'ARS', 250000, 'ARS', 'Importe monetario comprometido', 'comprometida', v_resp_ar),
    ('d3e00000-0000-4000-8000-000000000402', v_org_cl, v_espacios, v_cl,
     v_hoy_cl - 2, 'Red de Alimentos del Barrio (ficticia)', 'Organización', 'Colecta solidaria vecinal',
     'insumos', '[Demo] Cajas de alimentos no perecibles recibidas para las familias atendidas.',
     50, 'cajas', 750000, 'CLP', '50 cajas valorizadas a CLP 15.000 según referencia de mercado', 'recibida', v_resp_cl)
  on conflict (id) do nothing;

  insert into public.actas (id, plan_id, pais_id, fecha, objetivo, notas, creada_por) values
    (v_acta, v_plan_cl, v_cl, v_hoy_cl - 1,
     '[Demo] Coordinar distribución de alimentos y mejoras del espacio comunitario',
     'Reunión ficticia: se revisó el avance de las entregas y se acordaron responsables y plazos.', v_resp_cl)
  on conflict (id) do nothing;
  insert into public.acta_asistentes (id, acta_id, perfil_id, nombre_externo) values
    ('d3e00000-0000-4000-8000-000000000511', v_acta, v_resp_cl, null),
    ('d3e00000-0000-4000-8000-000000000512', v_acta, null, 'Carolina Rojas (representante ficticia)'),
    ('d3e00000-0000-4000-8000-000000000513', v_acta, null, 'Martín Soto (voluntario ficticio)')
  on conflict (id) do nothing;
  insert into public.compromisos (
    id, acta_id, accion_id, pais_id, descripcion, responsable, contacto, fecha_limite, estado
  ) values
    ('d3e00000-0000-4000-8000-000000000601', v_acta, 'd3e00000-0000-4000-8000-000000000204', v_cl,
     '[Demo] Confirmar la distribución de las 50 raciones restantes y registrar la entrega.',
     'Carolina Rojas (ficticia)', 'carolina.rojas@example.invalid', v_hoy_cl + 3, 'pendiente'),
    ('d3e00000-0000-4000-8000-000000000602', v_acta, 'd3e00000-0000-4000-8000-000000000206', v_cl,
     '[Demo] Solicitar dos presupuestos para mejorar el espacio de atención.',
     'Martín Soto (ficticio)', 'martin.soto@example.invalid', v_hoy_cl + 10, 'pendiente')
  on conflict (id) do nothing;
  raise notice 'Demo disponible: 2 Planes, 6 Acciones, 3 metas/resultados, 2 Donaciones, 1 Acta y 2 Compromisos.';
end $$;
commit;
