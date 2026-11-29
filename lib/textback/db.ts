/**
 * Database connection for the text-back webhooks running on Vercel.
 *
 * Follows Neon's current guide for Vercel Fluid compute
 * (https://neon.com/docs/guides/vercel-connection-methods): a normal
 * node-postgres Pool, registered with attachDatabasePool() from
 * @vercel/functions so idle connections are closed cleanly before Vercel
 * suspends the function. (Vercel marks attachDatabasePool as "Experimental".)
 *
 * Uses the same DATABASE_URL as the rest of the website. All text-back
 * tables live in the separate "textback" Postgres schema.
 */
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';

let pool: pg.Pool | undefined;

export function db(): pg.Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');
    pool = new pg.Pool({ connectionString, max: 5 });
    attachDatabasePool(pool);
  }
  return pool;
}
