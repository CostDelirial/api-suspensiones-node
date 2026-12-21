import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import HttpServer from '../config/server.config';
import SocketServer from '../config/socket.server';
import { env } from '../config/env';
import { pool } from '../config/db';
import logger from '../lib/logger';
import routers from './routes/routes';
import { setupDatabase } from './bootstrap/setup';

const server = HttpServer.instance;
const socketServer = SocketServer.instance;

server.app.set('trust proxy', env.trustProxy);
// Cabeceras de seguridad (oculta X-Powered-By, nosniff, HSTS, frameguard, etc.)
server.app.use(helmet());
server.app.use(cors({ origin: env.corsOrigins, credentials: true }));
server.app.use(express.urlencoded({ extended: true, limit: env.bodyLimit }));
server.app.use(express.json({ limit: env.bodyLimit }));

// Freno a ataques de fuerza bruta: solo cuentan los intentos fallidos, por IP
const loginLimiter = rateLimit({
    windowMs: env.loginWindowMinutes * 60 * 1000,
    limit: env.loginMaxAttempts,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
        res.status(429).json({
            ok: false,
            message: `Demasiados intentos fallidos. Intenta de nuevo en ${env.loginWindowMinutes} minutos.`,
            response: null,
            code: 429,
        });
    },
});
server.app.use('/auth/login', loginLimiter);
// En Express 5 req.body es undefined si la petición no trae cuerpo
server.app.use((req, _res, next) => {
    req.body ??= {};
    // Compatibilidad con el front: algunos formularios envían "nombre" en lugar de "name"
    if (req.body.name === undefined && typeof req.body.nombre === 'string') {
        req.body.name = req.body.nombre;
    }
    next();
});

server.app.get('/health', (_req, res) => {
    res.json({ ok: true });
});

server.app.use(routers);

// Ruta no encontrada
server.app.use((req: Request, res: Response) => {
    res.status(404).json({ ok: false, message: `Ruta no encontrada: ${req.method} ${req.path}`, response: null, code: 404 });
});

// Manejador global de errores (JSON mal formado, errores no capturados, etc.)
server.app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const code = Number(err?.status || err?.statusCode) || 500;
    if (code >= 500) logger.error(`[app/error]: ${err?.stack || err}`);
    res.status(code).json({
        ok: false,
        message: code === 500 ? 'Error interno del servidor' : err.message,
        response: null,
        code,
    });
});

// Errores que indican que Postgres todavía no está disponible (p. ej. el contenedor está arrancando)
const RETRYABLE = new Set(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', '57P03']);

async function prepareDatabase() {
    const maxAttempts = 10;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            if (env.dbAutoSetup) {
                await setupDatabase();
            } else {
                await pool.query('SELECT 1');
            }
            logger.info('Conexión a PostgreSQL correcta');
            return;
        } catch (err: any) {
            if (RETRYABLE.has(err?.code) && attempt < maxAttempts) {
                logger.warn(`PostgreSQL no disponible (${err.code}), reintento ${attempt}/${maxAttempts - 1} en 3 s...`);
                await new Promise((r) => setTimeout(r, 3000));
                continue;
            }
            // No detenemos el arranque: el pool reintenta en cada consulta
            logger.error(`No se pudo preparar la base de datos: ${err?.message || err}`);
            return;
        }
    }
}

async function main() {
    await prepareDatabase();

    await server.start();
    await socketServer.start();
}

async function shutdown(signal: string) {
    logger.info(`${signal} recibido, cerrando servidores...`);
    await Promise.allSettled([server.stop(), socketServer.stop()]);
    await pool.end();
    process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

main().catch((err) => {
    logger.fatal(`Error al iniciar el servidor: ${err?.message || err}`);
    process.exit(1);
});
