/**
 * Preparación de la base de datos en el primer arranque:
 *   1. Crea la base de datos si no existe.
 *   2. Aplica las migraciones pendientes de db/migrations (esquema).
 *   3. Carga los catálogos mínimos (roles ADMIN/USER/VISITA, puesto, gerencia, semáforos y motivos base).
 *   4. Si no hay ningún usuario, crea el administrador inicial.
 * Todo es idempotente: en arranques posteriores no modifica nada que ya exista.
 */
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { Client } from 'pg';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import logger from '../../lib/logger';
import { generatePassword, passwordPolicyError } from '../utils/password.util';

// Identificador del candado para que dos instancias no migren a la vez
const MIGRATION_LOCK_ID = 727_001;

// Funciona tanto desde src/bootstrap (tsx) como desde build/src/bootstrap (node)
function migrationsDir(): string {
    const candidates = [
        path.resolve(__dirname, '..', '..', 'db', 'migrations'),
        path.resolve(__dirname, '..', '..', '..', 'db', 'migrations'),
        path.resolve(process.cwd(), 'db', 'migrations'),
    ];
    const dir = candidates.find((d) => fs.existsSync(d));
    if (!dir) throw new Error('No se encontró la carpeta db/migrations');
    return dir;
}

/** 1. Crea la base de datos de DATABASE_URL si todavía no existe. */
export async function ensureDatabaseExists(): Promise<void> {
    const client = new Client({ connectionString: env.databaseUrl });
    try {
        await client.connect();
        return; // ya existe
    } catch (err: any) {
        if (err?.code !== '3D000') throw err; // otro error (credenciales, servidor caído...)
    } finally {
        await client.end().catch(() => undefined);
    }

    const url = new URL(env.databaseUrl);
    const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
    url.pathname = '/postgres';
    const admin = new Client({ connectionString: url.toString() });
    await admin.connect();
    try {
        await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
        logger.info(`Base de datos "${dbName}" creada`);
    } catch (err: any) {
        if (err?.code !== '42P04') throw err; // 42P04: otra instancia la creó al mismo tiempo
    } finally {
        await admin.end();
    }
}

/** 2. Aplica en orden los .sql de db/migrations que no se han aplicado. */
export async function runMigrations(): Promise<string[]> {
    const dir = migrationsDir();
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const appliedNow: string[] = [];

    const client = await pool.connect();
    try {
        await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
        await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
            name text PRIMARY KEY,
            applied_at timestamp NOT NULL DEFAULT now()
        )`);
        const applied = new Set(
            (await client.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name),
        );

        for (const file of files) {
            if (applied.has(file)) continue;
            const sql = fs.readFileSync(path.join(dir, file), 'utf8');
            try {
                await client.query('BEGIN');
                await client.query(sql);
                await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
                await client.query('COMMIT');
                appliedNow.push(file);
                logger.info(`Migración aplicada: ${file}`);
            } catch (err) {
                await client.query('ROLLBACK');
                throw new Error(`Falló la migración ${file}: ${(err as Error).message}`);
            }
        }
    } finally {
        await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]).catch(() => undefined);
        client.release();
    }
    return appliedNow;
}

// Mismo formato CSS que genera CatSemaforoService al crear un semáforo
function colorCSS(color1: string, color2: string): string {
    return `
      border-radius: 100%;
      width: 0;
      height: 0;
      color: #fff;
      border-right: 25px solid ${color1};
      border-top: 25px solid ${color1};
      border-left: 25px solid ${color2};
      border-bottom: 25px solid ${color2};
    `.replace(/\s+/g, ' ').trim();
}

// Tablas permitidas (los nombres de tabla no pueden ir como parámetro SQL)
type Catalogo = 'cat_role' | 'cat_semaforo' | 'cat_motivo' | 'cat_puesto' | 'cat_gerencia';

async function ensureCatalog(table: Catalogo, name: string, extra: Record<string, unknown> = {}): Promise<string> {
    const found = await pool.query(`SELECT uuid FROM ${table} WHERE name = $1 LIMIT 1`, [name]);
    if (found.rowCount) return found.rows[0].uuid;

    const cols = ['name', 'usuario_creacion', 'status', 'fecha_creacion', ...Object.keys(extra)];
    const vals = [name, 'sistema', true, new Date(), ...Object.values(extra)];
    const ph = vals.map((_, i) => `$${i + 1}`).join(', ');
    const res = await pool.query(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${ph}) RETURNING uuid`, vals);
    logger.info(`Catálogo ${table}: "${name}" creado`);
    return res.rows[0].uuid;
}

export interface BaseCatalogs {
    adminRole: string;
    puesto: string;
    gerencia: string;
}

/** 3. Catálogos mínimos que el código necesita para funcionar. */
export async function seedBaseCatalogs(): Promise<BaseCatalogs> {
    const adminRole = await ensureCatalog('cat_role', 'ADMIN');
    // Roles que usa el control de acceso (src/middlewares/authorize.middleware.ts)
    await ensureCatalog('cat_role', 'USER');
    await ensureCatalog('cat_role', 'VISITA');
    // "user" exige nivel (cat_puesto) y gerencia (cat_gerencia)
    const puesto = await ensureCatalog('cat_puesto', 'ADMINISTRADOR', { nivel: 1 });
    const gerencia = await ensureCatalog('cat_gerencia', 'GENERAL', { siglas: 'GRAL' });

    const verde = await ensureCatalog('cat_semaforo', 'VERDE', { color: colorCSS('#2e7d32', '#2e7d32') });
    const amarillo = await ensureCatalog('cat_semaforo', 'AMARILLO', { color: colorCSS('#f9a825', '#f9a825') });
    await ensureCatalog('cat_semaforo', 'ROJO', { color: colorCSS('#c62828', '#c62828') });
    const gris = await ensureCatalog('cat_semaforo', 'GRIS', { color: colorCSS('#9e9e9e', '#9e9e9e') });

    // CARGA INICIAL: se usa al crear un ducto. OPERANDO / OPERANDO PARCIAL: cálculos de ziete.
    await ensureCatalog('cat_motivo', 'CARGA INICIAL', { logistico: false, uuid_semaforo: gris });
    await ensureCatalog('cat_motivo', 'OPERANDO', { logistico: true, uuid_semaforo: verde });
    await ensureCatalog('cat_motivo', 'OPERANDO PARCIAL', { logistico: true, uuid_semaforo: amarillo });

    return { adminRole, puesto, gerencia };
}

export interface AdminData {
    ficha: number;
    password?: string;
    name: string;
    email: string;
}

/**
 * Crea un usuario administrador.
 *  - onlyIfNoUsers = true (arranque): solo si la tabla "user" está vacía.
 *  - onlyIfNoUsers = false (npm run seed): si no existe un usuario con esa ficha.
 * Si no se da contraseña, se genera una aleatoria y se escribe en el log una sola vez.
 */
export async function ensureAdmin(catalogs: BaseCatalogs, data: AdminData, onlyIfNoUsers: boolean): Promise<boolean> {
    if (onlyIfNoUsers) {
        const { rows } = await pool.query('SELECT EXISTS (SELECT 1 FROM "user") AS hay');
        if (rows[0].hay) return false;
    } else {
        const exists = await pool.query('SELECT 1 FROM "user" WHERE ficha = $1', [data.ficha]);
        if (exists.rowCount) {
            logger.info(`El usuario con ficha ${data.ficha} ya existe; no se modificó`);
            return false;
        }
    }

    const generated = !data.password;
    if (data.password) {
        const policy = passwordPolicyError(data.password);
        if (policy) throw new Error(`La contraseña del administrador (ficha ${data.ficha}) no cumple la política: ${policy}`);
    }
    const password = data.password || generatePassword();
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    await pool.query(
        `INSERT INTO "user" (name, ficha, password, salt, status, role, nivel, gerencia, email, usuariocreacion, fechacreacion)
         VALUES ($1, $2, $3, $4, true, $5, $6, $7, $8, 'sistema', now())`,
        [data.name, data.ficha, hash, salt, catalogs.adminRole, catalogs.puesto, catalogs.gerencia, data.email],
    );

    if (generated) {
        logger.warn(
            '\n==================== ADMINISTRADOR INICIAL ====================\n' +
            `  Ficha:      ${data.ficha}\n` +
            `  Contraseña: ${password}\n` +
            '  Se muestra SOLO esta vez. Cámbiala después de iniciar sesión\n' +
            '  (o define ADMIN_PASSWORD en el .env antes del primer arranque).\n' +
            '===============================================================',
        );
    } else {
        logger.info(`Administrador inicial creado (ficha ${data.ficha})`);
    }
    return true;
}

/** Ejecuta los 4 pasos. Lo llama src/index.ts al arrancar. */
export async function setupDatabase(): Promise<void> {
    await ensureDatabaseExists();
    await runMigrations();
    const catalogs = await seedBaseCatalogs();
    await ensureAdmin(catalogs, env.admin, true);
}
