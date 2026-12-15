import { Request, Response } from "express";
import logger from "../../lib/logger";
import { ResponseHelper } from "../helpers/response.helper";
import { ZieteService } from "../services/ziete.service";

// Las fechas de filtro llegan como 'YYYY-MM-DD' (el DAO les agrega la hora del día operativo)
const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function fechasValidas(fini: unknown, ffin: unknown): boolean {
    return typeof fini === 'string' && typeof ffin === 'string'
        && FECHA_REGEX.test(fini) && FECHA_REGEX.test(ffin)
        && !isNaN(Date.parse(fini)) && !isNaN(Date.parse(ffin));
}

export default class ZieteController {

    async getGeneral(req: Request, res: Response): Promise<any> {
        try {
            const { fini, ffin } = req.body;
            if (!fechasValidas(fini, ffin)) {
                return ResponseHelper.error(res, 'Fechas inválidas: se esperan fini y ffin con formato YYYY-MM-DD', null, 400);
            }
            const response = await ZieteService.getGeneral(req.body);
            if (!response.ok) {
                return ResponseHelper.error(res, response.message, null, response.code);
            }
            return ResponseHelper.success(res, 'Datos obtenidos correctamente.', response.response, 200);
        } catch (error) {
            logger.error(`[Error/controller/ziete/general]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }

    async getParticular(req: Request, res: Response): Promise<any> {
        try {
            const { fini, ffin, uuidDucto } = req.body;
            if (!uuidDucto || !fechasValidas(fini, ffin)) {
                return ResponseHelper.error(res, 'Parámetros incompletos: uuidDucto, fini y ffin (YYYY-MM-DD)', null, 400);
            }
            const response = await ZieteService.getParticular(req.body);
            if (!response.ok) {
                return ResponseHelper.error(res, response.message, null, response.code);
            }
            return ResponseHelper.success(res, 'Datos obtenidos correctamente.', response.response, 200);
        } catch (error) {
            logger.error(`[Error/controller/ziete/particular]: ${error}`);
            return ResponseHelper.error(res, 'Internal Server Error', error, 500);
        }
    }

    async getTimeline(req: Request, res: Response): Promise<any> {
        try {
            const { uuidDucto, fini, ffin } = req.body;
            if (!uuidDucto || !fechasValidas(fini, ffin)) {
                return ResponseHelper.error(res, 'Parámetros incompletos: uuidDucto, fini y ffin (YYYY-MM-DD)', null, 400);
            }

            const result = await ZieteService.getTimeline(uuidDucto, fini, ffin);
            if (!result.ok) {
                return ResponseHelper.error(res, result.message, null, result.code);
            }
            return ResponseHelper.success(res, result.message, result.response, result.code);
        } catch (error) {
            logger.error(`[Error/controller/ziete/timeline]: ${error}`);
            return ResponseHelper.error(res, 'Error interno', error, 500);
        }
    }
}
