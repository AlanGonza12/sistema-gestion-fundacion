-- Datos base de gestión. Ejecutar después del esquema, antes del administrador.

-- Transacción atómica y reintentos sin sobrescribir datos existentes.

BEGIN;

DO $fge_guard$
DECLARE tabla text; tiene_datos boolean;
BEGIN
  FOR tabla IN SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename LOOP
    EXECUTE format('LOCK TABLE public.%I IN SHARE ROW EXCLUSIVE MODE',tabla);
    IF tabla NOT IN ('paises','programas','lineas_accion','indicadores','auditoria') THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)',tabla) INTO tiene_datos;
      IF tiene_datos THEN RAISE EXCEPTION 'El destino contiene registros en %. Se requiere una instalación inicial.',tabla; END IF;
    END IF;
  END LOOP;
END $fge_guard$;

CREATE TEMP TABLE _fge_paises ("codigo" text, "nombre" text, "codigo_telefonico" text, "zona_horaria" text, "activo" boolean) ON COMMIT DROP;

INSERT INTO _fge_paises VALUES
('CL', 'Chile', '+56', 'America/Santiago', true),
('AR', 'Argentina', '+54', 'America/Argentina/Buenos_Aires', true),
('UY', 'Uruguay', '+598', 'America/Montevideo', true);

INSERT INTO public.paises ("codigo", "nombre", "codigo_telefonico", "zona_horaria", "activo") SELECT "codigo", "nombre", "codigo_telefonico", "zona_horaria", "activo" FROM _fge_paises ON CONFLICT (codigo) DO NOTHING;

DO $fge_comparar$ BEGIN IF EXISTS ((SELECT * FROM _fge_paises EXCEPT SELECT "codigo", "nombre", "codigo_telefonico", "zona_horaria", "activo" FROM public.paises) UNION ALL (SELECT "codigo", "nombre", "codigo_telefonico", "zona_horaria", "activo" FROM public.paises EXCEPT SELECT * FROM _fge_paises)) THEN RAISE EXCEPTION 'Los datos de paises difieren del paquete. La transacción se revierte.'; END IF; END $fge_comparar$;

CREATE TEMP TABLE _fge_programas ("nombre" text, "objetivo_general" text, "objetivos_especificos" text, "descripcion" text, "resultados_esperados" text, "referencias_ods_esg" text, "imagen_url" text, "estado" public.estado_programa, "eliminado_en" timestamptz) ON COMMIT DROP;

INSERT INTO _fge_programas VALUES
('Donación de Recursos a Organizaciones Comunitarias', 'Proveer apoyo y recursos a las organizaciones comunitarias.', 'Organizar campañas recurrentes.
Entregar asistencia permanente según las necesidades de cada organización.', 'Programa para canalizar alimentos y otros recursos hacia organizaciones comunitarias.', 'Organizaciones abastecidas mediante campañas especiales y asistencia permanente.', NULL, NULL, 'activo', NULL),
('Espacios con Valor', 'Gestionar recursos que mejoren los espacios donde las organizaciones de la red desarrollan sus actividades.', 'Fortalecer la infraestructura.
Generar condiciones dignas para las familias.', 'Programa de mejoramiento de infraestructura para los espacios de atención comunitaria.', 'Espacios adecuados, sostenibles y capaces de brindar un servicio de calidad a la comunidad.', NULL, NULL, 'activo', NULL),
('Programa de Formalización', 'Acompañar a las organizaciones comunitarias en su proceso de formalización y fortalecimiento institucional.', 'Definir valores institucionales.
Conformar equipos directivos.
Capacitar para la mejora continua.
Gestionar trámites administrativos.
Fortalecer la comunicación en redes sociales.', 'Acompañamiento para que las organizaciones desarrollen una estructura formal, capacidades de gestión y mejores canales de comunicación.', 'Organizaciones más autónomas, capaces de articularse con organismos públicos y privados, recibir donaciones y ampliar su alcance.', NULL, NULL, 'activo', NULL),
('Referentes al Frente', 'Promover la gestión y el liderazgo de los dirigentes sociales.', 'Crear espacios de aprendizaje colectivo.
Acompañar individualmente a los líderes en el área de la salud.', 'Programa de fortalecimiento de líderes comunitarios mediante formación y acompañamiento.', 'Líderes con mejores herramientas para impulsar el desarrollo y la transformación social de sus comunidades.', NULL, NULL, 'activo', NULL),
('Una vuelta +', 'Promover la economía circular mediante la transformación de materiales corporativos en desuso en productos con impacto ambiental y social medible.', 'Fortalecer organizaciones comunitarias y sus proyectos productivos.
Reducir el impacto ambiental.
Generar beneficios medibles para las empresas participantes.', 'Programa que vincula a empresas y organizaciones comunitarias para valorizar residuos y desarrollar productos corporativos sostenibles.', 'Materiales recuperados y transformados, productos elaborados, organizaciones beneficiadas, personas impactadas e ingresos genuinos.', 'ODS 8: Trabajo decente y crecimiento económico.
ODS 10: Reducción de las desigualdades.
ODS 12: Producción y consumo responsables.
ODS 13: Acción por el clima.
ODS 17: Alianzas para lograr los objetivos.
ESG: economía circular, gestión responsable de residuos, compras sostenibles e impacto social en comunidades vulnerables.', NULL, 'activo', NULL),
('Voluntariado Corporativo «Una hora para salvar al mundo»', 'Articular acciones de voluntariado con el ámbito corporativo.', 'Involucrar a colaboradores de empresas.
Promover la inclusión social.', 'Programa de voluntariado corporativo que conecta a equipos de empresas con organizaciones comunitarias.', 'Colaboradores movilizados en actividades conjuntas que fortalecen la solidaridad, la cohesión social y el apoyo comunitario.', NULL, NULL, 'activo', NULL);

INSERT INTO public.programas ("nombre", "objetivo_general", "objetivos_especificos", "descripcion", "resultados_esperados", "referencias_ods_esg", "imagen_url", "estado", "eliminado_en") SELECT "nombre", "objetivo_general", "objetivos_especificos", "descripcion", "resultados_esperados", "referencias_ods_esg", "imagen_url", "estado", "eliminado_en" FROM _fge_programas ON CONFLICT (nombre) DO NOTHING;

DO $fge_comparar$ BEGIN IF EXISTS ((SELECT * FROM _fge_programas EXCEPT SELECT "nombre", "objetivo_general", "objetivos_especificos", "descripcion", "resultados_esperados", "referencias_ods_esg", "imagen_url", "estado", "eliminado_en" FROM public.programas) UNION ALL (SELECT "nombre", "objetivo_general", "objetivos_especificos", "descripcion", "resultados_esperados", "referencias_ods_esg", "imagen_url", "estado", "eliminado_en" FROM public.programas EXCEPT SELECT * FROM _fge_programas)) THEN RAISE EXCEPTION 'Los datos de programas difieren del paquete. La transacción se revierte.'; END IF; END $fge_comparar$;

CREATE TEMP TABLE _fge_indicadores ("id" text, "nombre" text, "unidad" text) ON COMMIT DROP;

INSERT INTO _fge_indicadores VALUES
('acciones_ejecutadas', 'Acciones ejecutadas', 'acciones'),
('numero_beneficiarios', 'Número de beneficiarios', 'personas'),
('numero_capacitaciones', 'Número de capacitaciones', 'capacitaciones'),
('numero_participantes', 'Número de participantes', 'personas'),
('numero_raciones', 'Número de raciones', 'raciones');

-- RF49: el catálogo usa id text y se cargaba antes de instalar el trigger que espera UUID.
-- Solo la carga inicial, bajo bloqueo y en esta transacción, suspende ese trigger.
ALTER TABLE public.indicadores DISABLE TRIGGER indicadores_auditoria_trigger;

INSERT INTO public.indicadores ("id", "nombre", "unidad") SELECT "id", "nombre", "unidad" FROM _fge_indicadores ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.indicadores ENABLE TRIGGER indicadores_auditoria_trigger;

DO $fge_comparar$ BEGIN IF EXISTS ((SELECT * FROM _fge_indicadores EXCEPT SELECT "id", "nombre", "unidad" FROM public.indicadores) UNION ALL (SELECT "id", "nombre", "unidad" FROM public.indicadores EXCEPT SELECT * FROM _fge_indicadores)) THEN RAISE EXCEPTION 'Los datos de indicadores difieren del paquete. La transacción se revierte.'; END IF; END $fge_comparar$;

CREATE TEMP TABLE _fge_lineas_accion ("programa" text, "nombre" text, "resultado_esperado" text, "orden" smallint, "eliminado_en" timestamptz) ON COMMIT DROP;

INSERT INTO _fge_lineas_accion VALUES
('Donación de Recursos a Organizaciones Comunitarias', 'Campañas recurrentes', 'Donaciones organizadas en fechas de especial necesidad, como regreso a clases o festividades.', 1, NULL),
('Donación de Recursos a Organizaciones Comunitarias', 'Asistencia permanente', 'Alimentos y otros recursos entregados de acuerdo con las necesidades de las organizaciones.', 2, NULL),
('Espacios con Valor', 'Fortalecimiento de la infraestructura', 'Servicios prestados en condiciones adecuadas y sostenibles.', 1, NULL),
('Espacios con Valor', 'Condiciones dignas para las familias', 'Entorno de atención mejorado y servicio comunitario de calidad.', 2, NULL),
('Programa de Formalización', 'Definición de valores institucionales', 'Principios establecidos para guiar la actuación de la organización.', 1, NULL),
('Programa de Formalización', 'Conformación de equipos directivos', 'Estructuras de liderazgo efectivas conformadas.', 2, NULL),
('Programa de Formalización', 'Capacitación para la mejora continua', 'Organización con formación para adaptarse y crecer.', 3, NULL),
('Programa de Formalización', 'Gestión de trámites administrativos', 'Personalidad jurídica y trámites necesarios para operar legalmente gestionados.', 4, NULL),
('Programa de Formalización', 'Comunicación y redes sociales', 'Comunicación digital activa y mayor alcance del trabajo de la organización.', 5, NULL),
('Referentes al Frente', 'Talleres y aprendizaje colectivo', 'Experiencias y buenas prácticas compartidas entre dirigentes.', 1, NULL),
('Referentes al Frente', 'Acompañamiento individual en salud', 'Líderes con apoyo emocional y psicológico en el área de la salud.', 2, NULL),
('Una vuelta +', 'Fortalecimiento de proyectos productivos', 'Producción ampliada e ingresos incrementados en las organizaciones participantes.', 1, NULL),
('Una vuelta +', 'Valorización de residuos', 'Materiales corporativos en desuso transformados en productos útiles y trazables.', 2, NULL),
('Una vuelta +', 'Diferenciación corporativa', 'Productos personalizados y alineados con la estrategia de sostenibilidad de la empresa.', 3, NULL),
('Una vuelta +', 'Medición de impacto', 'Indicadores de material recuperado, productos elaborados, organizaciones y personas beneficiadas registrados.', 4, NULL),
('Voluntariado Corporativo «Una hora para salvar al mundo»', 'Involucramiento de colaboradores', 'Sentido de comunidad y solidaridad fortalecido mediante actividades conjuntas.', 1, NULL),
('Voluntariado Corporativo «Una hora para salvar al mundo»', 'Promoción de la inclusión social', 'Acciones corporativas ejecutadas en favor de la cohesión social y las organizaciones comunitarias.', 2, NULL);

INSERT INTO public.lineas_accion (programa_id,nombre,resultado_esperado,orden,eliminado_en) SELECT p.id,e.nombre,e.resultado_esperado,e.orden,e.eliminado_en FROM _fge_lineas_accion e JOIN public.programas p ON p.nombre=e.programa ON CONFLICT (programa_id,nombre) DO NOTHING;

DO $fge_comparar$ BEGIN IF EXISTS ((SELECT * FROM _fge_lineas_accion EXCEPT SELECT p.nombre programa,l.nombre,l.resultado_esperado,l.orden,l.eliminado_en FROM public.lineas_accion l JOIN public.programas p ON p.id=l.programa_id) UNION ALL (SELECT p.nombre programa,l.nombre,l.resultado_esperado,l.orden,l.eliminado_en FROM public.lineas_accion l JOIN public.programas p ON p.id=l.programa_id EXCEPT SELECT * FROM _fge_lineas_accion)) THEN RAISE EXCEPTION 'Los datos de lineas_accion difieren del paquete. La transacción se revierte.'; END IF; END $fge_comparar$;

COMMIT;
