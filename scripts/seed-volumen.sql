-- =====================================================================
-- Datos de volumen para medir rendimiento (RNF14-RNF18).
--
-- Volumen de referencia del plan: 50 Organizaciones, 300 Planes y mas de
-- 2.000 Acciones. Vivia en seed.sql; la Fase 1 dejo el seed con los datos
-- de trabajo diario (22 Organizaciones, sin Planes) y el volumen paso a
-- este script, que se carga a pedido:
--
--   npm run seed:volumen
--
-- Todas las Organizaciones llevan el prefijo "Volumen" para distinguirlas
-- de las del seed; supabase/tests/13 las excluye. Correr el script dos
-- veces no duplica nada. Para volver al estado sin volumen: npm run db:reset.
-- =====================================================================

do $$
declare
  v_prog_id  uuid;
  v_pais_id  uuid;
  v_resp_id  uuid;
  v_org_id   uuid;
  v_plan_id  uuid;
  v_linea_id uuid;
  v_dias     integer;
  i integer;
  j integer;
  k integer;
begin
  if exists (select 1 from public.organizaciones where nombre like 'Volumen %') then
    raise notice 'Los datos de volumen ya estaban cargados; no se agrega nada.';
    return;
  end if;

  select id into v_prog_id from public.programas where nombre = 'Programa de Formalización';
  -- RF103: referencia explicita de prueba, nunca inferida desde una asociacion.
  select id into v_linea_id from public.lineas_accion
    where programa_id = v_prog_id and eliminado_en is null order by orden, id limit 1;

  for i in 1..50 loop
    -- Mismo reparto que el volumen original: 20 Chile, 15 Argentina, 15 Uruguay.
    select p.id, pf.id into v_pais_id, v_resp_id
    from public.paises p
    join public.perfiles pf on pf.pais_id = p.id and pf.rol = 'coordinador' and pf.activo
    where p.codigo = case when i <= 20 then 'CL' when i <= 35 then 'AR' else 'UY' end
    limit 1;

    insert into public.organizaciones (
      nombre, representante, telefono, correo, redes_sociales, pais_id, region, comuna,
      direccion, tipo, publico_objetivo, beneficiarios_atendidos, descripcion
    ) values (
      'Volumen ' || i, 'Representante ' || i,
      '{"numero": "+123456789", "tipo": "movil", "titular": "organizacion"}',
      '{"posee": false}', '{"posee": false}', v_pais_id, 'Region', 'Comuna', 'Direccion ' || i,
      'comedor_solidario_merendero', 'Poblacion vulnerable', 100 + i, 'Organizacion de carga.'
    ) returning id into v_org_id;

    -- 6 Planes por Organizacion = 300.
    for j in 1..6 loop
      insert into public.planes (
        organizacion_id, programa_id, pais_id, nombre, situacion, objetivo_general,
        objetivos_especificos, resultado_esperado, fecha_inicio, fecha_termino, responsable_id
      ) values (
        v_org_id, v_prog_id, v_pais_id, 'Plan de carga ' || j, 'Diagnostico inicial.',
        'Formalizar la organizacion.', 'Inicio de actividades.', 'Personalidad juridica.',
        current_date - 30, current_date + 150, v_resp_id
      ) returning id into v_plan_id;

      -- 7 Acciones por Plan = 2.100, con vencimientos repartidos para que
      -- el semaforo tenga verdes, amarillos y rojos (RF57-RF59).
      for k in 1..7 loop
        v_dias := (random() * 60 - 20)::integer;
        insert into public.acciones (
          plan_id, pais_id, nombre, responsable_id, fecha_inicio, fecha_termino, estado, linea_accion_id
        ) values (
          v_plan_id, v_pais_id, 'Accion ' || k || ' del Plan ' || j, v_resp_id,
          current_date - 30, current_date + v_dias,
          case when k % 4 = 0 then 'cumplida' else 'en_desarrollo' end::public.estado_accion,
          case when k % 2 = 0 then v_linea_id else null end
        );
      end loop;
    end loop;
  end loop;

  raise notice 'Cargados: 50 Organizaciones, 300 Planes y 2.100 Acciones de volumen.';
end $$;
