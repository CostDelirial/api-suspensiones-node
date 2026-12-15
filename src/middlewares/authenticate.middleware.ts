import { NextFunction, Request, Response } from 'express';
import IResponse from '../interfaces/response.interface';
import JWTUtil from '../utils/jwt.util';

const jwtUtil = new JWTUtil();

function unauthorized(res: Response, message: string) {
    const response: IResponse = { ok: false, message, response: null, code: 401 };
    return res.status(response.code).json(response);
}

export default class Authenticate {
    static autetication(req: Request, res: Response, next: NextFunction) {
        const header = req.headers.authorization;
        if (!header) {
            return unauthorized(res, 'La petición no tiene la cabecera de autenticación.');
        }

        const decoded = jwtUtil.decodeToken(header);
        if (!decoded?.payload?.ficha) {
            return unauthorized(res, 'Token inválido o expirado.');
        }

        req.user = decoded.payload;
        next();
    }
}
