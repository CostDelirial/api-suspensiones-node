import { NextFunction, Request, Response } from 'express';
import IResponse from '../interfaces/response.interface';
import { ITokenUser } from '../interfaces/auth.interface';
import logger from '../../lib/logger';
import { AuthDAO, isActive } from '../daos/auth.dao';
import JWTUtil from '../utils/jwt.util';

const jwtUtil = new JWTUtil();

function unauthorized(res: Response, message: string) {
    const response: IResponse = { ok: false, message, response: null, code: 401 };
    return res.status(response.code).json(response);
}

/**
 * Valida un token y lo contrasta con el estado actual del usuario en la base:
 * debe existir, estar activo y conservar la misma versión de sesión (no revocada).
 * Devuelve el usuario con su rol ACTUAL (no el que traía el token) o null.
 */
export async function resolveSession(token: string): Promise<{ user: ITokenUser; exp?: number } | null> {
    const decoded = jwtUtil.decodeToken(token);
    const uuid = decoded?.payload?.uuid;
    if (!uuid) return null;

    const current = await AuthDAO.findSessionUser(uuid);
    if (!current || !isActive(current.status)) return null;
    if (Number(decoded.payload.tv ?? 0) !== Number(current.token_version)) return null;

    return {
        user: {
            uuid: current.uuid,
            name: current.name,
            ficha: current.ficha,
            status: current.status,
            role: current.role,
            tv: Number(current.token_version),
        },
        exp: decoded.exp,
    };
}

export default class Authenticate {
    static async autetication(req: Request, res: Response, next: NextFunction) {
        // Idempotente: si ya se autenticó en un nivel superior del router, no repite la consulta
        if (req.user) return next();

        const header = req.headers.authorization;
        if (!header) {
            return unauthorized(res, 'La petición no tiene la cabecera de autenticación.');
        }

        const session = await resolveSession(header);
        if (!session) {
            logger.warn({ evento: 'sesion_invalida', metodo: req.method, ruta: req.originalUrl.split('?')[0], ip: req.ip }, 'Sesión inválida o expirada');
            return unauthorized(res, 'Sesión inválida o expirada. Inicia sesión de nuevo.');
        }

        req.user = session.user;
        next();
    }
}
