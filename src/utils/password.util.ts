import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export const PASSWORD_MIN_LENGTH = 8;
// bcrypt solo considera los primeros 72 bytes: más largo daría una falsa sensación de seguridad
export const PASSWORD_MAX_BYTES = 72;

/** Devuelve el motivo por el que la contraseña no cumple la política, o null si es válida. */
export function passwordPolicyError(password: unknown): string | null {
    if (typeof password !== 'string' || !password) return 'La contraseña es obligatoria.';
    if (password.length < PASSWORD_MIN_LENGTH) {
        return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
    }
    if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
        return `La contraseña no puede exceder ${PASSWORD_MAX_BYTES} caracteres.`;
    }
    if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
        return 'La contraseña debe incluir al menos una letra y un número.';
    }
    return null;
}

/**
 * Genera una contraseña aleatoria que cumple la política y además la validación del
 * formulario de login del front (mayúscula, minúscula, número y símbolo: '-' o '_').
 */
export function generatePassword(): string {
    for (;;) {
        const candidate = crypto.randomBytes(12).toString('base64url');
        const formatoFront = /[a-z]/.test(candidate) && /[A-Z]/.test(candidate) && /\d/.test(candidate) && /[-_]/.test(candidate);
        if (formatoFront && !passwordPolicyError(candidate)) return candidate;
    }
}

// Hash de relleno: cuando la ficha no existe se compara contra él para que la respuesta
// tarde lo mismo que con una ficha real y no se pueda deducir qué fichas existen.
let dummyHash: string | undefined;
export function getDummyHash(): string {
    dummyHash ??= bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);
    return dummyHash;
}
