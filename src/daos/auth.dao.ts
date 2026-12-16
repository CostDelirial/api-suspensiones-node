import { pool } from '../../config/db';

export class AuthDAO {
    static async findByFicha(ficha: number) {
        const query = `
            SELECT u.uuid, u.name, u.status, u.ficha, u.password, cr.name AS role
            FROM "user" AS u
            INNER JOIN cat_role AS cr ON u.role = cr.uuid
            WHERE u.ficha = $1`;
            console.log(ficha)
            const result = await pool.query(query, [ficha]);
            console.log(result)
        return result.rows[0] || null;
    }
}
