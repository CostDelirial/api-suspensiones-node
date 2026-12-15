-- Esquema inicial del sistema de suspensiones (control de ductos).
-- Tomado del esquema real de controlductos, ya con la columna "name" en todos los catálogos.
-- Usa IF NOT EXISTS: en una base que ya tiene las tablas no hace nada.

CREATE TABLE IF NOT EXISTS cat_role (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(100) NOT NULL,
    fecha_creacion timestamp without time zone DEFAULT now(),
    fecha_actualizacion timestamp without time zone,
    usuario_creacion character varying(100) NOT NULL,
    usuario_actualizacion character varying(100),
    status boolean DEFAULT true
);

CREATE TABLE IF NOT EXISTS cat_puesto (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(150) NOT NULL,
    nivel integer NOT NULL,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100),
    status boolean DEFAULT true,
    fecha_creacion date
);

CREATE TABLE IF NOT EXISTS cat_gerencia (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(150) NOT NULL,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100),
    status boolean DEFAULT true,
    fecha_creacion timestamp without time zone DEFAULT now(),
    siglas character varying(150) NOT NULL
);

CREATE TABLE IF NOT EXISTS cat_subgerencia (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(150) NOT NULL,
    uuidgerencia uuid NOT NULL REFERENCES cat_gerencia(uuid) ON DELETE CASCADE,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100),
    status boolean DEFAULT true,
    fecha_creacion timestamp without time zone,
    siglas character varying(150) NOT NULL
);

CREATE TABLE IF NOT EXISTS cat_superintendencia (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(150) NOT NULL,
    uuidsubgerencia uuid NOT NULL REFERENCES cat_subgerencia(uuid) ON DELETE CASCADE,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100),
    status boolean DEFAULT true,
    fecha_creacion timestamp without time zone,
    siglas character varying(150) NOT NULL
);

CREATE TABLE IF NOT EXISTS cat_semaforo (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(100) NOT NULL,
    color text NOT NULL,
    status boolean DEFAULT true,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100)
);

CREATE TABLE IF NOT EXISTS cat_motivo (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(150) NOT NULL,
    logistico boolean DEFAULT false,
    status boolean DEFAULT true,
    uuid_semaforo uuid NOT NULL REFERENCES cat_semaforo(uuid) ON DELETE RESTRICT,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100)
);

CREATE TABLE IF NOT EXISTS cat_ducto (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(100) NOT NULL,
    status boolean DEFAULT true,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100)
);

CREATE TABLE IF NOT EXISTS tablerocontrol (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    uuid_ducto uuid NOT NULL REFERENCES cat_ducto(uuid) ON DELETE RESTRICT,
    uuid_motivo uuid NOT NULL REFERENCES cat_motivo(uuid) ON DELETE RESTRICT,
    fecha_usuario timestamp without time zone DEFAULT now() NOT NULL,
    fecha_creacion timestamp without time zone DEFAULT now() NOT NULL,
    usuario_creacion character varying(100) NOT NULL,
    fecha_actualizacion timestamp without time zone,
    usuario_actualizacion character varying(100),
    status boolean DEFAULT true NOT NULL,
    km numeric(10,3),
    observaciones text
);

CREATE TABLE IF NOT EXISTS "user" (
    uuid uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name character varying(150) NOT NULL,
    ficha integer NOT NULL UNIQUE,
    password character varying(255) NOT NULL,
    status boolean DEFAULT true,
    role uuid NOT NULL,
    nivel uuid NOT NULL REFERENCES cat_puesto(uuid) ON DELETE RESTRICT,
    salt character varying(255) NOT NULL,
    gerencia uuid NOT NULL REFERENCES cat_gerencia(uuid) ON DELETE RESTRICT,
    subgerencia uuid REFERENCES cat_subgerencia(uuid) ON DELETE SET NULL,
    superintendencia uuid REFERENCES cat_superintendencia(uuid) ON DELETE SET NULL,
    rubrica character varying(50),
    fechacreacion timestamp without time zone DEFAULT now(),
    usuariocreacion character varying(100) NOT NULL,
    fechaactualizacion timestamp without time zone,
    usuarioactualizacion character varying(100),
    email character varying(150) NOT NULL UNIQUE,
    phone character varying(20)
);
