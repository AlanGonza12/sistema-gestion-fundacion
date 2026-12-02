-- Gate 4 · RNF16: completa la carga hasta superar 500 Acciones visibles.
-- Solo Supabase LOCAL y datos ficticios. No cambia el volumen original.
-- Alta: psql -v ON_ERROR_STOP=1 -f scripts/fixture-rnf16.sql
-- Limpieza logica: agregar -v limpiar=1 al mismo comando.
begin;
\if :{?limpiar}
  update public.acciones set eliminado_en=now()
    where plan_id='e4440000-0000-4000-8000-000000000001' and eliminado_en is null;
  update public.planes set eliminado_en=now()
    where id='e4440000-0000-4000-8000-000000000001' and eliminado_en is null;
\else
  do $$
  declare
    pais uuid; org uuid; prog uuid; responsable uuid; hoy date;
  begin
    if exists (select 1 from public.planes where id='e4440000-0000-4000-8000-000000000001') then
      raise exception 'La fixture ya se ejecuto; usar una base reiniciada para repetir';
    end if;
    select id into strict pais from public.paises where codigo='CL';
    select id into strict responsable from public.perfiles where correo='coord.cl@fge.org' and activo;
    select id into org from public.organizaciones where pais_id=pais and estado='activa'
      and eliminado_en is null and nombre not like 'Volumen %' and nombre not like 'Zz E2E%' order by id limit 1;
    select id into prog from public.programas where estado='activo' and eliminado_en is null order by id limit 1;
    hoy := public.fecha_local_pais(pais);
    insert into public.planes(id,organizacion_id,programa_id,pais_id,responsable_id,nombre,
      situacion,objetivo_general,objetivos_especificos,resultado_esperado,fecha_inicio,fecha_termino)
      values ('e4440000-0000-4000-8000-000000000001',org,prog,pais,responsable,
        'Zz E2E RNF16 carga maxima','Prueba','Prueba','Prueba','Prueba',hoy,hoy+30);
    insert into public.acciones(plan_id,pais_id,responsable_id,nombre,estado,fecha_inicio,fecha_termino)
      select 'e4440000-0000-4000-8000-000000000001',pais,responsable,
        'Zz E2E RNF16 Accion '||lpad(i::text,3,'0'),'en_desarrollo',hoy,hoy+3
      from generate_series(1,100) i;
  end $$;
\endif
commit;
