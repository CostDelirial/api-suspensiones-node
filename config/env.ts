import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function required(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`La variable de entorno ${name} no está definida (revisa el archivo .env)`);
    }
    return value;
}

// HS512 necesita un secreto largo: uno corto se puede romper por fuerza bruta y falsificar tokens
function jwtSecret(): string {
    const value = required('JWT_SECRET');
    if (value.length < 32) {
        throw new Error(
            'JWT_SECRET debe tener al menos 32 caracteres. Genera uno con: ' +
            "node -e \"console.log(require('crypto').randomBytes(64).toString('base64url'))\". " +
            'Si el .env ya tiene uno largo, la terminal trae un JWT_SECRET viejo en su entorno ' +
            '(tiene prioridad sobre el .env): abre una terminal nueva.',
        );
    }
    return value;
}

function parseTrustProxy(value: string | undefined): boolean | number | string {
    if (!value || value === 'false') return false;
    if (/^\d+$/.test(value)) return Number(value);
    if (value === 'true') return 1; // "true" se trata como un solo proxy, por seguridad
    return value; // 'loopback', 'uniquelocal', lista de IPs...
}

export const env = {
    port: Number(process.env.PORT) || 5002,
    socketPort: Number(process.env.SOCKET_PORT) || 5003,
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: jwtSecret(),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '4h',
    loggerLevel: process.env.LOGGER_LEVEL || 'info',
    // Orígenes permitidos para CORS, separados por coma
    corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:3000')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    // Proxys de confianza para obtener la IP real del cliente (Express "trust proxy").
    // false (por defecto): la API recibe las peticiones directamente.
    // 1: hay un proxy delante (p. ej. el nginx del front). También acepta 'loopback' o IPs.
    // No usar "true": permitiría falsificar la IP con X-Forwarded-For y saltarse el límite de intentos.
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    // Intentos fallidos de login permitidos por IP en la ventana de tiempo
    loginMaxAttempts: Number(process.env.LOGIN_MAX_ATTEMPTS) || 10,
    // Intentos fallidos por ficha (desde cualquier IP). Más alto que el de IP para que sea
    // más difícil bloquear a propósito la cuenta de otra persona
    loginMaxAttemptsFicha: Number(process.env.LOGIN_MAX_ATTEMPTS_FICHA) || 20,
    loginWindowMinutes: Number(process.env.LOGIN_WINDOW_MINUTES) || 15,
    // Tamaño máximo del cuerpo de las peticiones
    bodyLimit: process.env.BODY_LIMIT || '1mb',
    // Al arrancar: crea la base si no existe, aplica migraciones, carga catálogos base
    // y crea el administrador si aún no hay usuarios. Poner DB_AUTO_SETUP=false para desactivarlo.
    dbAutoSetup: process.env.DB_AUTO_SETUP !== 'false',
    // Administrador inicial (solo se usa cuando la tabla "user" está vacía).
    // Si no se define ADMIN_PASSWORD se genera una aleatoria y se muestra una sola vez en el log.
    admin: {
        ficha: Number(process.env.ADMIN_FICHA) || 111111,
        password: process.env.ADMIN_PASSWORD || '',
        name: process.env.ADMIN_NAME || 'Administrador',
        email: process.env.ADMIN_EMAIL || 'admin@suspensiones.local',
    },
};
