-- =====================================================================
-- 0022 · Politicas de lineas de accion y de su asociacion con las
--        organizaciones
--
-- PROPIEDAD: Pareja 2 (Bastian Salas y Franccesco).
-- Requerimientos: RF33, RF72, RF78 · RNF3, RNF26, RNF38 · HU13.
-- Pruebas: supabase/tests/11_rls_lineas_accion.sql
--
-- Estas tres tablas nunca tuvieron RLS activado, de modo que cualquier
-- cuenta con sesion podia leerlas y escribirlas: 0012 cubrio las tablas de
-- acceso y 0014 solo cuatro tablas de gestion. Aqui se activa y se les da
-- politica, que es lo que la Pareja 3 necesita para cerrar RF78 en la
-- Fase 1. Las demas tablas sin politica se cierran al final del archivo.
--
-- El criterio es el mismo de siempre: la lectura es multipais para toda
-- cuenta activa (RF05c) y la escritura vive donde vive el aislamiento.
-- Las tablas de asociacion no llevan `pais_id` propio, asi que el pais lo
-- aporta la Organizacion a la que pertenecen.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Pais de una Organizacion, para que las politicas de las tablas de
-- asociacion no tengan que hacer una subconsulta sujeta a RLS por cada
-- fila. SECURITY DEFINER y STABLE: la resuelve una sola vez por consulta.
-- ---------------------------------------------------------------------
create or replace function public.pais_de_organizacion(p_organizacion_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select pais_id from public.organizaciones where id = p_organizacion_id;
$$;

comment on function public.pais_de_organizacion(uuid) is
  'Pais al que pertenece una Organizacion. La usan las politicas de las tablas de asociacion, que no llevan pais_id propio.';

revoke all on function public.pais_de_organizacion(uuid) from public, anon;
grant execute on function public.pais_de_organizacion(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Sin esto las politicas de abajo no se evaluan: una politica sobre una
-- tabla con RLS apagado se ignora por completo.
-- ---------------------------------------------------------------------
alter table public.lineas_accion              enable row level security;
alter table public.organizacion_programa      enable row level security;
alter table public.organizacion_linea_accion  enable row level security;

-- ---------------------------------------------------------------------
-- lineas_accion (RF72)
--   Forman parte de la definicion de un Programa Institucional, que es
--   global. Las lee toda cuenta activa; las escribe el Administrador,
--   igual que los Programas (0021).
--   Una linea con organizaciones asociadas no se elimina: se marca
--   `eliminado_en` (RNF26).
-- ---------------------------------------------------------------------
create policy lineas_accion_lectura_autenticada
  on public.lineas_accion for select
  to authenticated
  using (true);

create policy lineas_accion_alta_administrador
  on public.lineas_accion for insert
  to authenticated
  with check (public.es_administrador());

create policy lineas_accion_edicion_administrador
  on public.lineas_accion for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke delete on public.lineas_accion from anon, authenticated;

-- ---------------------------------------------------------------------
-- organizacion_programa (RF33)
--   Que Programas acompanan a una Organizacion. El pais lo pone la
--   Organizacion: quien puede escribir en ese pais puede asociarla.
--   La fila solo tiene su clave primaria, de modo que no hay nada que
--   modificar: se crea o se quita.
-- ---------------------------------------------------------------------
create policy organizacion_programa_lectura
  on public.organizacion_programa for select
  to authenticated
  using (public.puede_leer_pais(public.pais_de_organizacion(organizacion_id)));

create policy organizacion_programa_alta
  on public.organizacion_programa for insert
  to authenticated
  with check (public.puede_escribir_pais(public.pais_de_organizacion(organizacion_id)));

-- RNF26 prohibe la eliminacion fisica de nodos con registros dependientes
-- activos. Esta fila es la marca de una seleccion, no un nodo con
-- dependientes: las Acciones cuelgan de los Planes, no de la asociacion.
-- Quitar un Programa mal asociado tiene que ser posible.
create policy organizacion_programa_baja
  on public.organizacion_programa for delete
  to authenticated
  using (public.puede_escribir_pais(public.pais_de_organizacion(organizacion_id)));

revoke update on public.organizacion_programa from anon, authenticated;

-- ---------------------------------------------------------------------
-- organizacion_linea_accion (RF78)
--   Que lineas de accion aplican a cada Organizacion. Mismo criterio.
--   Agregar lineas despues no altera las ya registradas, porque cada
--   asociacion es una fila independiente.
-- ---------------------------------------------------------------------
create policy organizacion_linea_accion_lectura
  on public.organizacion_linea_accion for select
  to authenticated
  using (public.puede_leer_pais(public.pais_de_organizacion(organizacion_id)));

create policy organizacion_linea_accion_alta
  on public.organizacion_linea_accion for insert
  to authenticated
  with check (public.puede_escribir_pais(public.pais_de_organizacion(organizacion_id)));

create policy organizacion_linea_accion_baja
  on public.organizacion_linea_accion for delete
  to authenticated
  using (public.puede_escribir_pais(public.pais_de_organizacion(organizacion_id)));

revoke update on public.organizacion_linea_accion from anon, authenticated;

-- ---------------------------------------------------------------------
-- El resto de las tablas de gestion, que pertenecen a fases posteriores
-- (RNF38)
--
-- Ninguna tenia RLS activado, asi que cualquier cuenta con sesion podia
-- leerlas, escribirlas y borrarlas. Comprobado con una sesion de Invitado
-- sobre `indicadores`: insertaba y borraba sin encontrar resistencia, en
-- contra de RNF3.
--
-- Se activa RLS sin declarar politicas, que es la postura segura por
-- omision: sin politica no hay acceso. Cada fase declara las suyas cuando
-- construye sus pantallas, igual que se hizo con organizaciones, planes y
-- acciones. `service_role` no se ve afectado, de modo que el seed y los
-- scripts siguen funcionando.
-- ---------------------------------------------------------------------
do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'diagnosticos', 'diagnostico_versiones', 'expedientes_legales', 'documentos_legales',
    'actas', 'acta_asistentes', 'compromisos',
    'evidencias', 'consentimientos',
    'indicadores', 'accion_indicador',
    'donaciones', 'donacion_respaldos',
    'solicitudes_cotizacion', 'solicitudes_invitado', 'accesos_invitado'
  ]
  loop
    execute format('alter table public.%I enable row level security', v_tabla);
  end loop;
end
$$;
