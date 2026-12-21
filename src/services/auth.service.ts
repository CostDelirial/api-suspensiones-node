import logger from '../../lib/logger';
import { AuthDAO, isActive } from '../daos/auth.dao';
import { ITokenUser } from '../interfaces/auth.interface';
import EncryptioClass from '../utils/encryption.util';
import JWTUtil from '../utils/jwt.util';
import { getDummyHash } from '../utils/password.util';
import { SessionService } from './session.service';

// Un único mensaje para ficha inexistente y contraseña incorrecta: no revela qué fichas existen
const CREDENCIALES_INVALIDAS = 'Ficha o contraseña incorrecta.';

export class AuthService {
    static encryptClass = new EncryptioClass();
    static jwt = new JWTUtil();

    static async login(ficha: number, password: string) {
        try {
            const user = await AuthDAO.findByFicha(ficha);
            // Siempre se ejecuta bcrypt (contra un hash de relleno si la ficha no existe)
            // para que el tiempo de respuesta tampoco delate si la ficha existe.
            const passValid = await this.encryptClass.comparePassword(password, user?.password ?? getDummyHash());
            if (!user || !passValid) {
                return { ok: false, message: CREDENCIALES_INVALIDAS, code: 401 };
            }
            // Solo se informa después de validar la contraseña: no sirve para enumerar fichas
            if (!isActive(user.status)) {
                return { ok: false, message: 'Tu usuario está desactivado. Contacta al administrador.', code: 403 };
            }
            const tokenUser = JWTUtil.toTokenUser(user);
            const token = this.jwt.generateToken(tokenUser);
            return { ok: true, token, user: tokenUser, code: 200 };
        } catch (error) {
            logger.error(`[service/auth/login]: ${error}`);
            return { ok: false, message: 'Error interno del servidor', code: 500 };
        }
    }

    // Emite un token nuevo con los datos actuales del usuario (los resolvió el middleware desde la base)
    static refresh(user: ITokenUser) {
        const tokenUser = JWTUtil.toTokenUser(user);
        const token = this.jwt.generateToken(tokenUser);
        return { ok: true, token, user: tokenUser, code: 200 };
    }

    // Cierra todas las sesiones del usuario (tokens y sockets)
    static async logout(user: ITokenUser) {
        await SessionService.revoke(user.uuid!);
        return { ok: true, message: 'Sesión cerrada.', code: 200 };
    }
}
