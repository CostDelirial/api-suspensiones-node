import { Request, Response } from 'express';
import logger from '../../lib/logger';
import { ResponseHelper } from '../helpers/response.helper';
import { AuthService } from '../services/auth.service';

export default class AuthController {
    async login(req: Request, res: Response): Promise<any> {
        try {
            const { ficha, password } = req.body ?? {};

            if (!ficha || !password) {
                return res.status(400).json({ ok: false, message: 'Falta ficha o contraseña', code: 400 });
            }

            const result = await AuthService.login(Number(ficha), String(password));

            if (!result.ok) {
                // Number(): nunca se escribe en el log texto libre enviado por el cliente
                logger.warn({ evento: 'login_fallido', ficha: Number(ficha), ip: req.ip, code: result.code }, 'Login fallido');
                return res.status(result.code).json({
                    ok: false,
                    message: result.message || 'Credenciales inválidas',
                    code: result.code,
                });
            }

            logger.info({ evento: 'login_correcto', ficha: result.user?.ficha, ip: req.ip }, 'Login correcto');
            return res.status(200).json({
                ok: true,
                message: 'Auth login successfully',
                user: result.user,
                token: result.token,
                code: 200,
            });
        } catch (error) {
            logger.error(`[controller/auth/login]: ${error}`);
            return ResponseHelper.error(res, 'Error interno del servidor', error, 500);
        }
    }

    // El middleware ya validó el token y dejó el usuario en req.user
    async auth(req: Request, res: Response): Promise<any> {
        try {
            const result = AuthService.refresh(req.user!);
            return res.status(200).json({
                ok: true,
                message: 'Refresh successfully',
                user: result.user,
                token: result.token,
                code: 200,
            });
        } catch (error) {
            logger.error(`[controller/auth/refresh]: ${error}`);
            return ResponseHelper.error(res, 'Error al refrescar el token', error, 500);
        }
    }

    // Cierra todas las sesiones del usuario: invalida sus tokens y desconecta sus sockets
    async logout(req: Request, res: Response): Promise<any> {
        try {
            const result = await AuthService.logout(req.user!);
            return res.status(200).json({ ok: true, message: result.message, response: null, code: 200 });
        } catch (error) {
            logger.error(`[controller/auth/logout]: ${error}`);
            return ResponseHelper.error(res, 'Error al cerrar sesión', error, 500);
        }
    }
}
