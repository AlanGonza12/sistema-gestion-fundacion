-- Activar rls 
ALTER TABLE public.organizaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acciones ENABLE ROW LEVEL SECURITY;

-- Organizaciones
CREATE POLICY "Lectura de organizaciones por pais"
ON public.organizaciones FOR SELECT
TO authenticated
USING (public.puede_leer_pais(pais_id));

CREATE POLICY "Escritura de organizaciones por pais"
ON public.organizaciones FOR ALL
TO authenticated
USING (public.puede_leer_pais(pais_id))
WITH CHECK (public.puede_leer_pais(pais_id));

-- Programas
CREATE POLICY "Lectura global de programas"
ON public.programas FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Escritura global de programas"
ON public.programas FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Planes
CREATE POLICY "Lectura de planes por pais"
ON public.planes FOR SELECT
TO authenticated
USING (public.puede_leer_pais(pais_id));

CREATE POLICY "Escritura de planes por pais"
ON public.planes FOR ALL
TO authenticated
USING (public.puede_leer_pais(pais_id))
WITH CHECK (public.puede_leer_pais(pais_id));

-- Acciones
CREATE POLICY "Lectura de acciones por pais"
ON public.acciones FOR SELECT
TO authenticated
USING (public.puede_leer_pais(pais_id));

CREATE POLICY "Escritura de acciones por pais"
ON public.acciones FOR ALL
TO authenticated
USING (public.puede_leer_pais(pais_id))
WITH CHECK (public.puede_leer_pais(pais_id));