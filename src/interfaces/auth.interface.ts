// Datos del usuario que viajan dentro del JWT (nunca incluir password ni salt)
export interface ITokenUser {
    uuid?: string;
    name: string;
    ficha: number;
    status: string | boolean;
    role: string;
}

export interface ITokenPayload {
    payload: ITokenUser;
}
