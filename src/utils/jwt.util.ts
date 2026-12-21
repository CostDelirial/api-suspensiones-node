import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { ITokenPayload, ITokenUser } from '../interfaces/auth.interface';

export default class JWTUtil {
    private secret = env.jwtSecret;

    // Construye el usuario público que se guarda en el token
    static toTokenUser(user: any): ITokenUser {
        return {
            uuid: user.uuid,
            name: user.name,
            ficha: user.ficha,
            status: user.status,
            role: user.role,
            tv: Number(user.tv ?? user.token_version ?? 0),
        };
    }

    generateToken(user: ITokenUser): string {
        const body: ITokenPayload = { payload: JWTUtil.toTokenUser(user) };
        return jwt.sign(body, this.secret, {
            expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
            algorithm: 'HS512',
        });
    }

    // Valida firma y vigencia del token; devuelve null si no es válido
    decodeToken(token: string): ITokenPayload | null {
        const cleanToken = token.replace(/^Bearer\s+/i, '');
        try {
            const decoded = jwt.verify(cleanToken, this.secret, { algorithms: ['HS512'] });
            if (typeof decoded === 'string' || !decoded || typeof (decoded as any).payload !== 'object') {
                return null;
            }
            return decoded as unknown as ITokenPayload;
        } catch {
            return null;
        }
    }
}
