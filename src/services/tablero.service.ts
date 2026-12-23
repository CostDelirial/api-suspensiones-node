import { TableroDAO } from '../daos/tablero.dao';
import ITablero from '../interfaces/tablero.interface';
import logger from '../../lib/logger';
import SocketServer from '../../config/socket.server';
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

// Necesario para el parseo estricto de "DD/MM/YYYY HH:mm"
dayjs.extend(customParseFormat);

const FORMATO_DB = "YYYY-MM-DD HH:mm:ss";
// Margen por diferencias entre el reloj del cliente y el del servidor
const TOLERANCIA_FUTURO_MIN = 5;

export class TableroService {

  static async getAll() {
    try {
      const data = await TableroDAO.findAll();
      return {
        ok: true,
        message: "Registros obtenidos correctamente",
        response: data,
        code: 200,
      };
    } catch (error) {
      logger.error(`[service/tablero/getAll]: ${error}`);
      return {
        ok: false,
        message: "Error al obtener registros",
        code: 500,
      };
    }
  }

  static async tableroPrincipal() {
    try {
      const data = await TableroDAO.getTableroPrincipal();

      return {
        ok: true,
        message: "Tablero principal obtenido correctamente",
        response: data,
        code: 200,
      };
    } catch (error) {
      logger.error(`[service/tablero/tableroPrincipal]: ${error}`);
      return {
        ok: false,
        message: "Error interno al obtener tablero principal",
        code: 500,
      };
    }
  }

  static async historicoByDucto(uuid_ducto: string) {
    try {
      const data = await TableroDAO.getHistoricoByDucto(uuid_ducto);

      return {
        ok: true,
        message: "Historico obtenido correctamente",
        response: data,
        code: 200,
      };
    } catch (error) {
      logger.error(`[service/tablero/historico]: ${error}`);
      return {
        ok: false,
        message: "Error interno al obtener historico.",
        code: 500,
      };
    }
  }

  // FUNCION MAS IMPORTANTE
  static async createRegistro(body: ITablero) {
    try {
      const { uuid_ducto, uuid_motivo, fecha_usuario } = body;
      const usuarioCreacion = body.usuarioCreacion;
      if (!uuid_ducto || !uuid_motivo || !fecha_usuario || !usuarioCreacion) {
        return {
          ok: false,
          message: "Faltan datos obligatorios.",
          code: 400
        }
      }
      const nuevaFecha = dayjs(String(fecha_usuario), "DD/MM/YYYY HH:mm", true);
      if (!nuevaFecha.isValid()) {
        return {
          ok: false,
          message: "Formato de fecha inválido. Se espera DD/MM/YYYY HH:mm",
          code: 400
        };
      }
      // Una fecha futura bloquearía los registros reales del ducto y, si es muy lejana,
      // generaría un cierre y una apertura por cada día intermedio
      if (nuevaFecha.isAfter(dayjs().add(TOLERANCIA_FUTURO_MIN, "minute"))) {
        return {
          ok: false,
          message: "La fecha del registro no puede ser futura.",
          code: 400
        };
      }
      const horaUsuario = nuevaFecha.format("HH:mm");
      if (horaUsuario === "04:59" || horaUsuario === "05:00") {
        return {
          ok: false,
          message: "No se permiten registros en horas operativas de corte (04:59 o 05:00).",
          code: 400
        }
      }



      const ultimo = await TableroDAO.findLast(uuid_ducto);
      if (!ultimo) {
        return { ok: false, message: "No existe registro base para este ducto", code: 404 };
      }

      const fechaUltima = dayjs(ultimo.fecha_usuario);
      if (!nuevaFecha.isAfter(fechaUltima)) {
        return {
          ok: false,
          message: "La nueva fecha debe ser posterior al último registro",
          code: 409
        };
      }

      // CALCULAR EL INICIO DEL SIGUIENTE DÍA OPERATIVO (05:00)
      // dayjs es inmutable: cada operación devuelve un objeto nuevo y hay que reasignarlo
      let inicioNext = fechaUltima;

      if (inicioNext.hour() >= 5) {
        inicioNext = inicioNext.add(1, "day");
      }
      inicioNext = inicioNext.hour(5).minute(0).second(0);


      // GENERAR REGISTROS INTERMEDIOS CORRECTOS
      const inserts: any[] = [];
      // Cierre previo del día operativo: 04:59 del inicioNext
      const cierrePrev = inicioNext.subtract(1, "minute"); // 04:59 del día siguiente

      if (cierrePrev.isAfter(fechaUltima) && cierrePrev.isBefore(nuevaFecha)) {
        inserts.push({
          uuid_ducto,
          uuid_motivo: ultimo.uuid_motivo,
          fecha_usuario: cierrePrev.format(FORMATO_DB),
          usuario_creacion: usuarioCreacion
        });
      }
      // Apertura inicial: inicioNext (05:00)
      if (inicioNext.isBefore(nuevaFecha)) {
        inserts.push({
          uuid_ducto,
          uuid_motivo: ultimo.uuid_motivo,
          fecha_usuario: inicioNext.format(FORMATO_DB),
          usuario_creacion: usuarioCreacion
        });
      }
      // Cierres y aperturas de los días intermedios
      let currentInicio = inicioNext.add(1, "day");
      while (true) {
        const cierre = currentInicio.subtract(1, "minute");
        if (!cierre.isBefore(nuevaFecha)) break;
        // Insertar cierre
        inserts.push({
          uuid_ducto,
          uuid_motivo: ultimo.uuid_motivo,
          fecha_usuario: cierre.format(FORMATO_DB),
          usuario_creacion: usuarioCreacion
        });
        // Insertar apertura
        if (currentInicio.isBefore(nuevaFecha)) {
          inserts.push({
            uuid_ducto,
            uuid_motivo: ultimo.uuid_motivo,
            fecha_usuario: currentInicio.format(FORMATO_DB),
            usuario_creacion: usuarioCreacion
          });
        }
        // Avanzar al siguiente día
        currentInicio = currentInicio.add(1, "day");
      }

      // INSERTAR EL REGISTRO FINAL DEL USUARIO
      inserts.push({
        uuid_ducto,
        uuid_motivo,
        fecha_usuario: nuevaFecha.format(FORMATO_DB),
        usuario_creacion: usuarioCreacion
      });

      // ORDENAR TODOS LOS REGISTROS ANTES DEL INSERT
      inserts.sort((a, b) => dayjs(a.fecha_usuario, FORMATO_DB).valueOf() - dayjs(b.fecha_usuario, FORMATO_DB).valueOf());

      //  INSERTAR EN BD
      await TableroDAO.bulkInsert(inserts);

      // Aviso en vivo: los clientes recargan el tablero por HTTP con su propio token.
      // Un fallo del socket no debe convertir en error un registro ya guardado.
      try {
        SocketServer.instance.io.emit('tablero_updated', { uuid_ducto });
      } catch (socketError) {
        logger.warn(`[service/tablero/createRegistro] no se pudo emitir tablero_updated: ${socketError}`);
      }

      return {
        ok: true,
        message: "Registro creado correctamente",
        code: 201,
        response: inserts
      };

    } catch (error) {
      logger.error(`[service/tablero/createRegistro]: ${error}`);
      return {
        ok: false,
        message: "Error interno",
        code: 500
      };
    }
  }



}