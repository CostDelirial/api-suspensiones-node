import { Request, Response } from "express";
import logger from "../../lib/logger";
import { ResponseHelper } from "../helpers/response.helper";
import UserService from "../services/user.service";

export default class UserController {

    async createUser(req: Request, res: Response): Promise<any> {
        try {
            const requeridos = ['name', 'ficha', 'password', 'email', 'role', 'nivel', 'gerencia'];
            const faltantes = requeridos.filter((k) => req.body?.[k] === undefined || req.body?.[k] === null || req.body?.[k] === '');
            if (faltantes.length) {
                return ResponseHelper.error(res, `Faltan datos obligatorios: ${faltantes.join(', ')}.`, null, 400);
            }
            req.body.usuarioCreacion = req.user!.ficha;

            const response = await UserService.createUser(req.body);

            if (!response.ok) {
                return res.status(response.code || 400).json({
                    ok: false,
                    message: response.message,
                    response: null,
                    code: response.code || 400
                });
            }
            return res.status(201).json({
                ok: true,
                message: 'Creado correctamente.',
                response: response.response,
                code: 201
            });

        } catch (error) {
            logger.error(`[Error/controller/createUser]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }

    async getUsers(req: Request, res: Response): Promise<any> {
        try {
            const response = await UserService.getUsers();
            if (!response.ok) {
                return ResponseHelper.error(res, response.message, null, response.code);
            }
            return res.status(200).json({
                ok: true,
                message: 'Datos obtenidos correctamente.',
                response: response.response,
                code: 200
            });
        } catch (error) {
            logger.error(`[Error/controller/getUser]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }

    async getUser(req: Request, res: Response): Promise<any> {
        try {
            const response = await UserService.getUser(String(req.params.uuid));
            return res.status(response.code).json(response);
        } catch (error) {
            logger.error(`[Error/controller/getUser]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }

    async updateUser(req: Request, res: Response): Promise<any> {
        try {
            const { uuid } = req.params;
            // Un ADMIN reemplaza todas las columnas: sin estos datos borraría gerencia, rol, etc.
            // (para el resto de usuarios el servicio conserva los campos protegidos de la base)
            if (req.user!.role === 'ADMIN') {
                const requeridos = ['name', 'ficha', 'email', 'role', 'nivel', 'gerencia'];
                const faltantes = requeridos.filter((k) => req.body?.[k] === undefined || req.body?.[k] === null || req.body?.[k] === '');
                if (faltantes.length) {
                    return ResponseHelper.error(res, `Faltan datos obligatorios: ${faltantes.join(', ')}.`, null, 400);
                }
            }
            const response = await UserService.updateUser(String(uuid), req.body, req.user!);
            if (!response.ok) {
                return res.status(response.code || 400).json({
                    ok: false,
                    message: response.message,
                    response: null,
                    code: response.code || 400
                });
            }
            return res.status(200).json({
                ok: true,
                message: 'Usuario actualizado correctamente',
                response: response.response,
                ...(response.token ? { token: response.token } : {}),
                code: 200
            });
        } catch (error) {
            logger.error(`[Error/controller/updateUser]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }

    async updatePass(req: Request, res: Response): Promise<any> {
        try {
            const { uuid } = req.params;
            if (!req.body.passwordActual || !req.body.passwordNueva) {
                return ResponseHelper.error(res, 'Faltan passwordActual o passwordNueva.', null, 400);
            }
            const response = await UserService.updatePass(String(uuid), req.body, req.user!);

            if (!response.ok) {
                logger.warn({ evento: 'cambio_password_fallido', actor: req.user!.ficha, objetivo: uuid, ip: req.ip, code: response.code }, 'Cambio de contraseña fallido');
                return res.status(response.code || 400).json({
                    ok: false,
                    message: response.message,
                    response: null,
                    code: response.code || 400
                });
            }

            return res.status(200).json({
                ok: true,
                message: 'Actualizado correctamente el passUser: ' + response.response?.name,
                response: response.response,
                // Las sesiones anteriores quedaron revocadas: el front debe guardar este token
                ...(response.token ? { token: response.token } : {}),
                code: 200
            });

        } catch (error) {
            logger.error(`[Error/controller/updatePass]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }
}
