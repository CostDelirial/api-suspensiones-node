import { Pool } from 'pg';
import { env } from './env';
import logger from '../lib/logger';

export const pool = new Pool({
    connectionString: env.databaseUrl,
});

// Evita que un error en una conexión inactiva tumbe el proceso
pool.on('error', (err) => {
    logger.error(`[db/pool]: ${err.message}`);
});
