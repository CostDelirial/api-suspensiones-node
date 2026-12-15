import { ITokenUser } from '../interfaces/auth.interface';

declare global {
    namespace Express {
        interface Request {
            // Lo asigna el middleware de autenticación
            user?: ITokenUser;
        }
    }
}

export {};
