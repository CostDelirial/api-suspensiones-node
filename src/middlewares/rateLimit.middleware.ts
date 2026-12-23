import { Request, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '../../config/env';
import logger from '../../lib/logger';

const windowMs = env.loginWindowMinutes * 60 * 1000;

function tooManyAttempts(evento: string) {
    return (req: Request, res: Response) => {
        logger.warn({ evento, ip: req.ip, uuid: req.user?.uuid }, 'Límite de intentos excedido');
        res.status(429).json({
            ok: false,
            message: `Demasiados intentos fallidos. Intenta de nuevo en ${env.loginWindowMinutes} minutos.`,
            response: null,
            code: 429,
        });
    };
}

/** Intentos fallidos de login por IP. */
export const loginIpLimiter = rateLimit({
    windowMs,
    limit: env.loginMaxAttempts,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: tooManyAttempts('login_limite_ip'),
});

/**
 * Intentos fallidos de login por ficha, sin importar la IP: frena ataques repartidos entre varias IPs.
 * Se normaliza con Number() igual que en el login, para que "123" y "0123" cuenten como la misma ficha.
 */
export const loginFichaLimiter = rateLimit({
    windowMs,
    limit: env.loginMaxAttemptsFicha,
    skipSuccessfulRequests: true,
    standardHeaders: false,
    legacyHeaders: false,
    keyGenerator: (req) => {
        const ficha = Number(req.body?.ficha);
        return Number.isFinite(ficha) ? `ficha:${ficha}` : `ip:${ipKeyGenerator(req.ip ?? '')}`;
    },
    handler: tooManyAttempts('login_limite_ficha'),
});

/** Contraseña actual incorrecta (401) al cambiar contraseña, por usuario autenticado. */
export const updatePassLimiter = rateLimit({
    windowMs,
    limit: env.loginMaxAttempts,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${req.user!.uuid}`,
    handler: tooManyAttempts('cambio_password_limite'),
});
