import { NextFunction, Request, Response } from 'express';
import logger from '../../lib/logger';

export const ROLES = {
    ADMIN: 'ADMIN',
    USER: 'USER',
    VISITA: 'VISITA',
} as const;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function forbidden(req: Request, res: Response) {
    logger.warn(
        { evento: 'acceso_denegado', ficha: req.user?.ficha, role: req.user?.role, metodo: req.method, ruta: req.originalUrl.split('?')[0], ip: req.ip },
        'Acceso denegado',
    );
    return res.status(403).json({
        ok: false,
        message: 'No tienes permisos para realizar esta acción.',
        response: null,
        code: 403,
    });
}

/** Permite el paso solo a los roles indicados. Requiere que el middleware de autenticación ya haya corrido. */
export function requireRole(...roles: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        if (req.user && roles.includes(req.user.role)) return next();
        return forbidden(req, res);
    };
}

/** Lecturas (GET) para cualquier usuario autenticado; escrituras solo para los roles indicados. */
export function writesRequire(...roles: string[]) {
    const check = requireRole(...roles);
    return (req: Request, res: Response, next: NextFunction) => {
        if (SAFE_METHODS.has(req.method)) return next();
        return check(req, res, next);
    };
}

/** El propio usuario (según :uuid) o un ADMIN. */
export function selfOrAdmin(param = 'uuid') {
    return (req: Request, res: Response, next: NextFunction) => {
        if (req.user?.role === ROLES.ADMIN) return next();
        if (req.user?.uuid && req.user.uuid === req.params[param]) return next();
        return forbidden(req, res);
    };
}
