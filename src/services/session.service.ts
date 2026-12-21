import { pool } from '../../config/db';
import SocketServer from '../../config/socket.server';
import logger from '../../lib/logger';
import { AuthDAO } from '../daos/auth.dao';
import JWTUtil from '../utils/jwt.util';

const jwtUtil = new JWTUtil();

export class SessionService {
    /**
     * Invalida todos los tokens del usuario (incrementa token_version)
     * y desconecta sus sockets abiertos. Devuelve la nueva versión.
     */
    static async revoke(uuid: string): Promise<number | null> {
        const { rows } = await pool.query(
            'UPDATE "user" SET token_version = token_version + 1 WHERE uuid = $1 RETURNING token_version',
            [uuid],
        );
        try {
            SocketServer.instance.io.in(`user:${uuid}`).disconnectSockets(true);
        } catch (err) {
            logger.warn(`[session/revoke] no se pudieron cerrar los sockets de ${uuid}: ${err}`);
        }
        return rows[0]?.token_version ?? null;
    }

    /** Emite un token nuevo con el estado actual del usuario (tras una revocación propia). */
    static async issueToken(uuid: string): Promise<string | null> {
        const user = await AuthDAO.findSessionUser(uuid);
        if (!user) return null;
        return jwtUtil.generateToken(JWTUtil.toTokenUser(user));
    }
}
