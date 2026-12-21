-- Versión de sesión por usuario: cada token lleva la versión vigente al emitirse ("tv").
-- Incrementarla invalida al instante todos los tokens y sockets de ese usuario
-- (cambio de contraseña, rol o estatus, o logout).
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0;
