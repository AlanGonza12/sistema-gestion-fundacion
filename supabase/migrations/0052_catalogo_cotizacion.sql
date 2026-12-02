-- S5-T03 · Catálogo público y carrito de cotización.
-- Los productos son datos administrables de cada Organización. El visitante
-- solo recibe una proyección mínima mediante la RPC pública.

create table public.productos_cotizacion (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  pais_id uuid not null references public.paises (id),
  nombre text not null check (length(trim(nombre)) between 1 and 200),
  descripcion text not null default '' check (length(descripcion) <= 1000),
  unidad text not null default 'unidad' check (length(trim(unidad)) between 1 and 50),
  precio_referencial numeric check (precio_referencial is null or precio_referencial >= 0),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  eliminado_en timestamptz
);

create index productos_cotizacion_publicos on public.productos_cotizacion (pais_id, activo, organizacion_id);

create table public.solicitudes_cotizacion_detalle (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes_cotizacion (id) on delete cascade,
  producto_id uuid not null references public.productos_cotizacion (id),
  organizacion_id uuid not null references public.organizaciones (id),
  producto_nombre text not null,
  organizacion_nombre text not null,
  cantidad numeric not null check (cantidad > 0),
  precio_referencial numeric check (precio_referencial is null or precio_referencial >= 0),
  creado_en timestamptz not null default now()
);

create index solicitudes_cotizacion_detalle_solicitud on public.solicitudes_cotizacion_detalle (solicitud_id);

alter table public.productos_cotizacion enable row level security;
alter table public.solicitudes_cotizacion_detalle enable row level security;
revoke all on table public.productos_cotizacion from anon, authenticated;
revoke all on table public.solicitudes_cotizacion_detalle from anon, authenticated;

create or replace function public.listar_productos_cotizacion(p_pais_id uuid default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pc.id,
    'organizacionId', pc.organizacion_id,
    'organizacionNombre', o.nombre,
    'paisId', pc.pais_id,
    'paisCodigo', p.codigo,
    'paisNombre', p.nombre,
    'nombre', pc.nombre,
    'descripcion', pc.descripcion,
    'unidad', pc.unidad,
    'precioReferencial', pc.precio_referencial
  ) order by p.codigo, o.nombre, pc.nombre, pc.id), '[]'::jsonb)
  from public.productos_cotizacion pc
  join public.organizaciones o on o.id = pc.organizacion_id and o.estado = 'activa' and o.eliminado_en is null
  join public.paises p on p.id = pc.pais_id and p.activo
  where pc.activo and pc.eliminado_en is null and (p_pais_id is null or pc.pais_id = p_pais_id);
$$;

grant execute on function public.listar_productos_cotizacion(uuid) to anon, authenticated;

create or replace function public.solicitar_cotizacion_carrito(
  p_pais_id uuid,
  p_items jsonb,
  p_remitente_nombre text,
  p_remitente_email text,
  p_remitente_telefono text,
  p_mensaje text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_codigo text;
  v_item jsonb;
  v_producto_id uuid;
  v_cantidad numeric;
  v_nombre text;
  v_resumen text := '';
  v_total numeric := 0;
  v_organizacion_id uuid;
  v_organizaciones_distintas boolean := false;
  v_producto record;
begin
  if p_pais_id is null or not exists (select 1 from public.paises where id = p_pais_id and activo) then
    raise exception using errcode = '22023', message = 'El país no está disponible';
  end if;
  if nullif(trim(p_remitente_nombre), '') is null or length(trim(p_remitente_nombre)) > 200 then
    raise exception using errcode = '22023', message = 'El nombre no es válido';
  end if;
  if p_remitente_email is null or length(trim(p_remitente_email)) > 254
     or trim(p_remitente_email) !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using errcode = '22023', message = 'El correo no es válido';
  end if;
  if p_remitente_telefono is not null and length(trim(p_remitente_telefono)) > 50 then
    raise exception using errcode = '22023', message = 'El teléfono no es válido';
  end if;
  if nullif(trim(p_mensaje), '') is null or length(trim(p_mensaje)) > 3000 then
    raise exception using errcode = '22023', message = 'La descripción no es válida';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception using errcode = '22023', message = 'Selecciona al menos un producto';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    begin v_producto_id := (v_item->>'productoId')::uuid; exception when others then raise exception using errcode = '22023', message = 'Producto inválido'; end;
    begin v_cantidad := (v_item->>'cantidad')::numeric; exception when others then raise exception using errcode = '22023', message = 'Cantidad inválida'; end;
    if v_cantidad < 1 or v_cantidad > 10000 or v_cantidad <> trunc(v_cantidad) then
      raise exception using errcode = '22023', message = 'La cantidad no es válida';
    end if;
    select pc.id, pc.organizacion_id, pc.nombre, pc.precio_referencial, o.nombre as organizacion_nombre
      into v_producto
    from public.productos_cotizacion pc
    join public.organizaciones o on o.id = pc.organizacion_id and o.estado = 'activa' and o.eliminado_en is null
    where pc.id = v_producto_id and pc.pais_id = p_pais_id and pc.activo and pc.eliminado_en is null;
    if not found then raise exception using errcode = '22023', message = 'Uno de los productos ya no está disponible'; end if;
    if v_organizacion_id is null then v_organizacion_id := v_producto.organizacion_id;
    elsif v_organizacion_id <> v_producto.organizacion_id then v_organizaciones_distintas := true;
    end if;
    v_total := v_total + v_cantidad;
    v_resumen := concat_ws(', ', nullif(v_resumen, ''), v_producto.nombre || ' x' || v_cantidad::text);
  end loop;
  if v_organizaciones_distintas then v_organizacion_id := null; end if;

  select codigo into v_codigo from public.paises where id = p_pais_id;
  insert into public.solicitudes_cotizacion (organizacion_id, pais_id, remitente_nombre, remitente_email, remitente_telefono, producto, mensaje, cantidad_estimada)
  values (v_organizacion_id, p_pais_id, trim(p_remitente_nombre), lower(trim(p_remitente_email)), nullif(trim(p_remitente_telefono), ''), v_resumen, trim(p_mensaje), v_total)
  returning id into v_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_producto_id := (v_item->>'productoId')::uuid;
    v_cantidad := (v_item->>'cantidad')::numeric;
    select pc.organizacion_id, pc.nombre, pc.precio_referencial, o.nombre as organizacion_nombre into v_producto
    from public.productos_cotizacion pc join public.organizaciones o on o.id = pc.organizacion_id where pc.id = v_producto_id;
    insert into public.solicitudes_cotizacion_detalle (solicitud_id, producto_id, organizacion_id, producto_nombre, organizacion_nombre, cantidad, precio_referencial)
    values (v_id, v_producto_id, v_producto.organizacion_id, v_producto.nombre, v_producto.organizacion_nombre, v_cantidad, v_producto.precio_referencial);
  end loop;
  return jsonb_build_object('id', v_id, 'paisCodigo', v_codigo, 'resumen', v_resumen, 'cantidad', v_total);
end;
$$;

grant execute on function public.solicitar_cotizacion_carrito(uuid, jsonb, text, text, text, text) to anon, authenticated;

-- Productos ficticios para la demostración local. Se reemplazan por el
-- catálogo acordado con FGE sin cambiar el contrato ni la interfaz.
with paises_demo as (
  select id, codigo from public.paises where codigo in ('CL', 'AR', 'UY') and activo
), organizaciones_demo as (
  select distinct on (o.pais_id) o.id, o.pais_id, p.codigo
  from public.organizaciones o join paises_demo p on p.id = o.pais_id
  where o.estado = 'activa' and o.eliminado_en is null order by o.pais_id, o.nombre
), catalogo_demo(codigo, nombre) as (
  values ('CL', 'Mochila artesanal'), ('CL', 'Canasto de fibras naturales'),
         ('AR', 'Vela aromática natural'), ('UY', 'Taza cerámica artesanal')
)
insert into public.productos_cotizacion (organizacion_id, pais_id, nombre, descripcion, unidad)
select od.id, od.pais_id, cd.nombre,
  'Producto elaborado por una Organización acompañada por FGE.', 'unidad'
from organizaciones_demo od join catalogo_demo cd on cd.codigo = od.codigo
where not exists (select 1 from public.productos_cotizacion pc where pc.organizacion_id = od.id and pc.nombre = cd.nombre);
