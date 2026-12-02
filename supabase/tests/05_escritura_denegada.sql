BEGIN;

SELECT plan(1);

-- 1. Simulamos que somos un usuario autenticado estándar
SET LOCAL role = authenticated;
SELECT set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-000000000000"}', true);

-- 2. Intentamos insertar una organización con todos sus datos obligatorios correctos, 
-- PERO en un pais_id inventado al que no tenemos acceso.
SELECT throws_ok(
    $$ INSERT INTO public.organizaciones (
        nombre, representante, telefono, correo, redes_sociales,
        pais_id, region, comuna, direccion, tipo,
        publico_objetivo, beneficiarios_atendidos, descripcion
    ) VALUES (
        'Organización Hacker', 
        'Mr. Robot', 
        '{"numero": "12345678", "tipo": "movil", "titular": "Mr. Robot"}', 
        '{"posee": false}', 
        '{"posee": false}', 
        '11111111-1111-1111-1111-111111111111', 
        'Metropolitana', 
        'Santiago', 
        'Calle Falsa 123', 
        'centro_comunitario', 
        'Jóvenes', 
        50, 
        'Intento de vulnerar el sistema'
    ) $$,
    '42501',
    NULL,
    'Debe denegar la escritura en un pais no autorizado'
);

SELECT * FROM finish();
ROLLBACK;