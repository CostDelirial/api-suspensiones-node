import { pool } from '../../config/db';

export interface ISessionUser {
    uuid: string;
    name: string;
    ficha: number;
    status: boolean | string;
    role: string;
    token_version: number;
}

export class AuthDAO {
    static async findByFicha(ficha: number) {
        const query = `
            SELECT u.uuid, u.name, u.status, u.ficha, u.password, u.token_version, cr.name AS role
            FROM "user" AS u
            INNER JOIN cat_role AS cr ON u.role = cr.uuid
            WHERE u.ficha = $1`;
        const result = await pool.query(query, [ficha]);
        return result.rows[0] || null;
    }

    // Estado actual del usuario de una sesión: rol, estatus y versión de token vigentes
    static async findSessionUser(uuid: string): Promise<ISessionUser | null> {
        const query = `
            SELECT u.uuid, u.name, u.ficha, u.status, u.token_version, cr.name AS role
            FROM "user" AS u
            INNER JOIN cat_role AS cr ON u.role = cr.uuid
            WHERE u.uuid = $1`;
        const result = await pool.query(query, [uuid]);
        return result.rows[0] || null;
    }
}

export const isActive = (status: unknown) => status === true || status === 'true';
