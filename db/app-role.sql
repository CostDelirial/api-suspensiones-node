-- Usuario dedicado de la API (sin superusuario) y propiedad de la base controlductos.
-- No es una migración: lo ejecuta una vez un superusuario, pasando la contraseña por stdin:
--   { printf "\\set pw '%s'\n" "$PASSWORD_NUEVA"; cat db/app-role.sql; } \
--     | docker exec -i postgres psql -v ON_ERROR_STOP=1 -U postgres -d controlductos
-- Luego en .env: DATABASE_URL=postgresql://suspensiones_app:<password>@localhost:5432/controlductos
-- CREATEDB permite que la API cree la base en el primer arranque (DB_AUTO_SETUP).
SELECT format('CREATE ROLE suspensiones_app LOGIN CREATEDB NOSUPERUSER NOCREATEROLE PASSWORD %L', :'pw')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'suspensiones_app') \gexec
SELECT format('ALTER ROLE suspensiones_app LOGIN CREATEDB NOSUPERUSER NOCREATEROLE PASSWORD %L', :'pw') \gexec

ALTER DATABASE controlductos OWNER TO suspensiones_app;

DO $$
DECLARE r record;
BEGIN
    FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
        EXECUTE format('ALTER TABLE public.%I OWNER TO suspensiones_app', r.tablename);
    END LOOP;
END $$;
