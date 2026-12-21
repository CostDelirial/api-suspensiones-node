import { UserDAO } from '../daos/user.dao';
import IUser from '../interfaces/user.interface';
import logger from '../../lib/logger';
import EncryptioClass from "../utils/encryption.util";
import { ITokenUser } from '../interfaces/auth.interface';
import { passwordPolicyError } from '../utils/password.util';
import { SessionService } from './session.service';

// Campos que un usuario no-ADMIN puede cambiar de su propio perfil
const SELF_EDITABLE = ['name', 'email', 'rubrica'] as const;
const sameStatus = (a: unknown, b: unknown) => String(a) === String(b);

interface ServiceResult {
    ok: boolean;
    message: string;
    response?: any;
    token?: string | null;
    code: number;
}

// Traduce errores de restricciones de PostgreSQL a respuestas entendibles
function pgError(error: any, fallback: string) {
    if (error?.code === "23505") return { ok: false, message: "La ficha o el email ya están registrados.", response: null, code: 409 };
    if (error?.code === "23503") return { ok: false, message: "Alguno de los catálogos seleccionados (rol, puesto, gerencia, subgerencia o superintendencia) no existe.", response: null, code: 400 };
    if (error?.code === "22P02") return { ok: false, message: "Algún identificador enviado no tiene un formato válido.", response: null, code: 400 };
    return { ok: false, message: fallback, response: null, code: 500 };
}
export default class UserService {
    static encryptClass = new EncryptioClass();
    static async createUser(body: IUser) {
        try {
            const policy = passwordPolicyError(body.password);
            if (policy) {
                return { ok: false, message: policy, code: 400 };
            }
            const exists = await UserDAO.getUserByFicha(body.ficha);
            if (exists) {
                return {
                    ok: false,
                    message: `La ficha ${body.ficha} ya está registrada.`,
                    code: 409
                };
            }

            const salt = await this.encryptClass.generateSalt();
            const hashedPassword = await this.encryptClass.hashPasswordWithSalt(
                body.password,
                salt
            );
            body.password = hashedPassword;
            body.salt = salt;

            const newRole = await UserDAO.create(body);
            return {
                ok: true,
                message: 'Creado correctamente',
                response: newRole,
                code: 201
            };
        } catch (error) {
            logger.error(`[service/user/create]: ${error}`);
            return pgError(error, 'Error interno al crear');
        }
    }


    async getUserByFicha(ficha: number) {
        try {
            const existUser = await UserDAO.getUserByFicha(ficha)
            return existUser
        } catch (err) {

            throw err
        } finally {
        }
    }

    async getUserById(id: string) {
        try {
            const existUser = await UserDAO.getUserById(id)
            return existUser
        } catch (err) {

            throw err
        } finally {
        }
    }

    static async getUser(uuid: string) {
        try {
            const user = await UserDAO.findPublicById(uuid);
            if (!user) {
                return { ok: false, message: 'El usuario no existe', response: null, code: 404 };
            }
            return { ok: true, message: 'Usuario obtenido', response: user, code: 200 };
        } catch (error) {
            logger.error(`[service/user/get]: ${error}`);
            return pgError(error, 'Error al obtener el usuario');
        }
    }

    static async getUsers() {
        try {
            const puestos = await UserDAO.findAll();
            return {
                ok: true,
                message: 'Lista obtenida',
                response: puestos,
                code: 200
            };
        } catch (error) {
            logger.error(`[service/user/list]: ${error}`);
            return {
                ok: false,
                message: 'Error al obtener usuarios',
                code: 500
            };
        }
    }


    static async updateUser(uuid: string, input: any, actor: ITokenUser): Promise<ServiceResult> {
        try {
            const isAdmin = actor.role === 'ADMIN';
            const usuarioActualizacion = actor.ficha;
            const userActual: any = await UserDAO.getUserById(uuid);

            if (!userActual) {
                return {
                    ok: false,
                    message: 'El usuario no existe',
                    code: 404
                };
            }

            // Un usuario no-ADMIN solo edita nombre, email y rúbrica; rol, estatus, ficha,
            // puesto y adscripción se conservan tal como están en la base.
            const body: any = isAdmin
                ? { ...input, status: input.status ?? userActual.status }
                : {
                    ...userActual,
                    ...Object.fromEntries(SELF_EDITABLE.filter((k) => input[k] !== undefined).map((k) => [k, input[k]])),
                };
            body.usuarioActualizacion = usuarioActualizacion;
            if (!body.name || !body.email) {
                return { ok: false, message: 'El nombre y el email son obligatorios.', code: 400 };
            }

            // Validar ficha duplicada
            if (body.ficha && Number(body.ficha) !== Number(userActual.ficha)) {
                const existsFicha = await UserDAO.getUserByFicha(body.ficha);
                if (existsFicha) {
                    return {
                        ok: false,
                        message: 'La ficha ya está registrada',
                        code: 409
                    };
                }
            }

            // Validar email duplicado
            if (body.email && body.email !== userActual.email) {
                const existsEmail = await UserDAO.findByEmail(body.email);
                if (existsEmail) {
                    return {
                        ok: false,
                        message: 'El email ya está registrado',
                        code: 409
                    };
                }
            }

            const updatedUser = await UserDAO.update(uuid, body);

            // Si cambió algo que define el acceso, se cierran las sesiones abiertas de ese usuario
            const accesoCambiado =
                String(body.role) !== String(userActual.role) ||
                !sameStatus(body.status, userActual.status) ||
                Number(body.ficha) !== Number(userActual.ficha);
            let token: string | null = null;
            if (accesoCambiado) {
                await SessionService.revoke(uuid);
                if (actor.uuid === uuid) token = await SessionService.issueToken(uuid);
            }

            return {
                ok: true,
                message: 'Usuario actualizado correctamente',
                response: updatedUser,
                token,
                code: 200
            };

        } catch (error) {
            logger.error(`[service/user/update]: ${error}`);
            return pgError(error, 'Error interno al actualizar usuario');
        }
    }

    static async updatePass(uuid: string, body: any, actor: ITokenUser): Promise<ServiceResult> {
        try {
            const { passwordActual, passwordNueva } = body;
            const usuarioActualizacion = String(actor.ficha);
            const policy = passwordPolicyError(String(passwordNueva));
            if (policy) {
                return { ok: false, message: policy, code: 400 };
            }
            const userActual = await UserDAO.getUserById(uuid);
            if (!userActual) {
                return {
                    ok: false,
                    message: 'El usuario no existe',
                    code: 404
                };
            }
            userActual.usuarioActualizacion = usuarioActualizacion
            // Validar que la contraseña actual coincida con la de BD
            const isSamePassword = await this.encryptClass.comparePassword(
                passwordActual,
                userActual.password
            );

            if (!isSamePassword) {
                return {
                    ok: false,
                    message: 'La contraseña actual es incorrecta',
                    code: 401
                };
            }

            // Validar que la nueva contraseña NO sea igual a la actual
            const isSameAsNew = await this.encryptClass.comparePassword(
                passwordNueva,
                userActual.password
            );

            if (isSameAsNew) {
                return {
                    ok: false,
                    message: 'La nueva contraseña no puede ser igual a la anterior',
                    code: 409
                };
            }

            // Encriptar nueva contraseña
            const hashedPassword = await this.encryptClass.hashPassword(passwordNueva);
            if (!hashedPassword) {
                return {
                    ok: false,
                    message: 'Error al generar la nueva contraseña',
                    code: 400
                };
            }
            userActual.password = hashedPassword

            // Actualizar en BD
            const updatedUser = await UserDAO.updatePass(uuid, userActual);

            // Cambiar la contraseña cierra todas las sesiones; quien la cambió recibe un token nuevo
            await SessionService.revoke(uuid);
            const token = actor.uuid === uuid ? await SessionService.issueToken(uuid) : null;

            return {
                ok: true,
                message: 'Password actualizado correctamente',
                response: updatedUser,
                token,
                code: 200
            };

        } catch (error) {
            logger.error(`[service/user/updatePass]: ${error}`);
            return {
                ok: false,
                message: 'Error interno al actualizar password',
                code: 500
            };
        }
    }
}