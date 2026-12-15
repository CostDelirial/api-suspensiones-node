/**
 * Crea la base si no existe y aplica las migraciones pendientes de db/migrations.
 *   npm run migrate
 * (La API también lo hace sola al arrancar, salvo con DB_AUTO_SETUP=false.)
 */
import { pool } from '../config/db';
import { ensureDatabaseExists, runMigrations } from '../src/bootstrap/setup';

async function main() {
    await ensureDatabaseExists();
    const applied = await runMigrations();
    console.log(applied.length ? `Aplicadas: ${applied.join(', ')}` : 'No había migraciones pendientes.');
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
