-- El código usa la columna "name" en todos los catálogos (commit "name", feb-2026).
-- Las bases creadas con el script anterior tienen "nombre" en 5 tablas: se renombra.
-- Idempotente: solo renombra si existe "nombre" y aún no existe "name".
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['cat_ducto', 'cat_motivo', 'cat_puesto', 'cat_role', 'cat_semaforo'] LOOP
        IF EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = t AND column_name = 'nombre')
           AND NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = t AND column_name = 'name') THEN
            EXECUTE format('ALTER TABLE %I RENAME COLUMN nombre TO name', t);
            RAISE NOTICE 'Tabla %: nombre -> name', t;
        END IF;
    END LOOP;
END $$;
