import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function required(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`La variable de entorno ${name} no está definida (revisa el archivo .env)`);
    }
    return value;
}

export const env = {
    port: Number(process.env.PORT) || 5002,
    socketPort: Number(process.env.SOCKET_PORT) || 5003,
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: required('JWT_SECRET'),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '4h',
    loggerLevel: process.env.LOGGER_LEVEL || 'info',
    // Orígenes permitidos para CORS, separados por coma
    corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:3000')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    // Al arrancar: crea la base si no existe, aplica migraciones, carga catálogos base
    // y crea el administrador si aún no hay usuarios. Poner DB_AUTO_SETUP=false para desactivarlo.
    dbAutoSetup: process.env.DB_AUTO_SETUP !== 'false',
    // Administrador inicial (solo se usa cuando la tabla "user" está vacía).
    // Si no se define ADMIN_PASSWORD se genera una aleatoria y se muestra una sola vez en el log.
    admin: {
        ficha: Number(process.env.ADMIN_FICHA) || 1,
        password: process.env.ADMIN_PASSWORD || '',
        name: process.env.ADMIN_NAME || 'Administrador',
        email: process.env.ADMIN_EMAIL || 'admin@suspensiones.local',
    },
};
