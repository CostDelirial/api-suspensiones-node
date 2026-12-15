import { Request, Response } from "express";
import logger from "../../lib/logger";
import { ResponseHelper } from "../helpers/response.helper";
import { TableroService } from "../services/tablero.service";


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
            if (uuid_ducto == null) {
                return ResponseHelper.error(res, "sin ducto", null, 500);
            }
            const result = await TableroService.historicoByDucto(uuid_ducto);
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