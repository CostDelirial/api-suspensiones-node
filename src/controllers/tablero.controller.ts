import { Request, Response } from "express";
import logger from "../../lib/logger";
import { ResponseHelper } from "../helpers/response.helper";
import { TableroService } from "../services/tablero.service";

const UUID_REGEX = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default class TableroController {

    async getTableros(req: Request, res: Response): Promise<any> {
        try {
            const result = await TableroService.getAll();
            return ResponseHelper.success(res, result.message, result.response, result.code);
        } catch (error) {
            logger.error(`[Error/controller/getTableros]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', null, 500);
        }
    }

    async tableroPrincipal(req: Request, res: Response): Promise<any> {
            try {
                const response = await TableroService.tableroPrincipal();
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
                logger.error(`[Error/controller/tableroPrincipal]: ${error}`);
                return ResponseHelper.error(res, 'Internal Server Error', null, 500);
            }
        }

    async historicoByDucto(req: Request, res: Response): Promise<Response> {
        try {
            const uuid_ducto = String(req.params.uuid_ducto);
            if (!UUID_REGEX.test(uuid_ducto)) {
                return ResponseHelper.error(res, 'El identificador del ducto no es válido.', null, 400);
            }
            const result = await TableroService.historicoByDucto(uuid_ducto);
            if (!result.ok) {
                return ResponseHelper.error(res, result.message, null, result.code);
            }
            return res.status(200).json({
                    ok: true,
                    message: 'Datos obtenidos correctamente.',
                    response: result.response,
                    code: 200
                });
            } catch (error) {
                logger.error(`[Error/controller/historicoByDucto]: ${error}`);
                return ResponseHelper.error(res, 'Internal Server Error', null, 500);
            }
    }

    async create(req: Request, res: Response) {
        try {
            req.body.usuarioCreacion = req.user!.ficha
            const result = await TableroService.createRegistro(req.body);
            return res.status(result.code).json(result);
        } catch (err) {
            return res.status(500).json({ ok: false, message: "Error interno" });
        }
    }

}