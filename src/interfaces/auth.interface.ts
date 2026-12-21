// Datos del usuario que viajan dentro del JWT (nunca incluir password ni salt)
export interface ITokenUser {
    uuid?: string;
    name: string;
    ficha: number;
    status: string | boolean;
    role: string;
    // Versión de sesión (token_version) vigente al emitir el token
    tv?: number;
}

export interface ITokenPayload {
    payload: ITokenUser;
    exp?: number;
    iat?: number;
}
