import { drizzle } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pkg;

export const createPool = () => {
  const dbUrl = process.env.DATABASE_URL;
  const hasValidDbUrl = dbUrl && (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://'));

  if (hasValidDbUrl) {
    console.log('[DB index] Connecting using DATABASE_URL connection string.');
    const isLocal = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');
    return new Pool({
      connectionString: dbUrl,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      connectionTimeoutMillis: 15000,
    });
  }

  console.log('[DB index] Connecting using SQL_* environment variables with Object Method.');
  const config: any = {
    host: process.env.SQL_HOST,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    connectionTimeoutMillis: 15000,
  };

  // If host is a Unix socket path (starts with /), no need for SSL
  const isUnixSocket = process.env.SQL_HOST && process.env.SQL_HOST.startsWith('/');
  if (isUnixSocket) {
    config.ssl = false;
  }

  return new Pool(config);
};

const pool = createPool();

pool.on('error', (err) => {
  console.error('Unexpected error on idle SQL pool client:', err);
});

export const db = drizzle(pool, { schema });
export * as schema from './schema.ts';
