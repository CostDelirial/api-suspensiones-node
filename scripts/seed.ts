/**
 * Carga los catálogos base y, opcionalmente, crea o restablece un administrador.
 *   npm run seed
 *   npm run seed -- --ficha 12345 --password "MiClave" --name "Nombre Apellido" --email "yo@empresa.com"
 *   npm run seed -- --ficha 1 --password "NuevaClave" --reset     (restablece la contraseña de un usuario existente)
 * Sin --reset, si el usuario con esa ficha ya existe no se modifica.
 * (Al arrancar, la API crea sola el administrador inicial cuando no hay usuarios.)
 */
import bcrypt from 'bcryptjs';
import { pool } from '../config/db';
import { ensureAdmin, ensureDatabaseExists, runMigrations, seedBaseCatalogs } from '../src/bootstrap/setup';
import { passwordPolicyError } from '../src/utils/password.util';

function arg(name: string): string | undefined {
    const i = process.argv.indexOf(`--${name}`);
    return i > -1 ? process.argv[i + 1] : undefined;
}

async function resetPassword(ficha: number, password: string) {
    const policy = passwordPolicyError(password);
    if (policy) throw new Error(policy);
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    const res = await pool.query(
        // token_version + 1: cierra las sesiones abiertas con la contraseña anterior
        `UPDATE "user" SET password = $1, salt = $2, token_version = token_version + 1,
                usuarioactualizacion = 'seed --reset', fechaactualizacion = now()
         WHERE ficha = $3`,
        [hash, salt, ficha],
    );
    console.log(res.rowCount ? `Contraseña restablecida para la ficha ${ficha}.` : `No existe un usuario con ficha ${ficha}.`);
}

async function main() {
    await ensureDatabaseExists();
    await runMigrations();
    const catalogs = await seedBaseCatalogs();

    const ficha = Number(arg('ficha'));
    const password = arg('password');
    if (!ficha || !password) {
        console.log('Catálogos base listos. (Sin --ficha/--password: no se creó ni modificó ningún usuario.)');
        return;
    }
    if (process.argv.includes('--reset')) {
        await resetPassword(ficha, password);
        return;
    }
    await ensureAdmin(catalogs, {
        ficha,
        password,
        name: arg('name') ?? 'Administrador',
        email: arg('email') ?? `admin${ficha}@suspensiones.local`,
    }, false);
    console.log('Seed completado.');
}

main()
    .catch((err) => {
        console.error(`Error en el seed: ${err.message}`);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
