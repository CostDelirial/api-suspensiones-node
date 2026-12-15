import logger from '../../lib/logger';
import { AuthDAO } from '../daos/auth.dao';
import { ITokenUser } from '../interfaces/auth.interface';
import EncryptioClass from '../utils/encryption.util';
import JWTUtil from '../utils/jwt.util';

export class AuthService {
    static encryptClass = new EncryptioClass();
    static jwt = new JWTUtil();

    static async login(ficha: number, password: string) {
        try {
            const user = await AuthDAO.findByFicha(ficha);
            if (!user) {
                return { ok: false, message: 'Datos no válidos: la ficha no existe', code: 404 };
            }
            const passValid = await this.encryptClass.comparePassword(password, user.password);
            if (!passValid) {
                return { ok: false, message: 'Datos no válidos: la contraseña es incorrecta', code: 401 };
            }
            const tokenUser = JWTUtil.toTokenUser(user);
            const token = this.jwt.generateToken(tokenUser);
            return { ok: true, token, user: tokenUser, code: 200 };
        } catch (error) {
            logger.error(`[service/auth/login]: ${error}`);
            return { ok: false, message: 'Error interno del servidor', code: 500 };
        }
    }

    // Emite un token nuevo a partir del usuario del token vigente
    static refresh(user: ITokenUser) {
        const tokenUser = JWTUtil.toTokenUser(user);
        const token = this.jwt.generateToken(tokenUser);
        return { ok: true, token, user: tokenUser, code: 200 };
    }
}
