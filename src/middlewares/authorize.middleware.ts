import { NextFunction, Request, Response } from 'express';

export const ROLES = {
    ADMIN: 'ADMIN',
    USER: 'USER',
    VISITA: 'VISITA',
} as const;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function forbidden(res: Response) {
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
        return forbidden(res);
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
        return forbidden(res);
    };
}
