/**
 * Database connection for the command-line scripts in /scripts
 * (migrate, seed, set-demo, monthly-report). These run on your laptop,
 * not on Vercel.
 *
 * Settings are read from .env.local in the project folder if that file
 * exists, otherwise from PowerShell environment variables.
 *
 * Uses node-postgres ("pg"), a normal Postgres connection. Neon's docs
 * recommend a direct (non-pooled) connection string for schema migrations,
 * so if you set MIGRATION_DATABASE_URL (the Neon connection string WITHOUT
 * "-pooler" in the hostname) the scripts use it. Otherwise they fall back
 * to DATABASE_URL.
 */
import { existsSync } from 'node:fs';
import pg from 'pg';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

export async function connectForScript(): Promise<pg.Client> {
  const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error(
      'DATABASE_URL is not set. Put it in a file named .env.local in the project folder ' +
        '(copy .env.example), or set it in PowerShell with:  $env:DATABASE_URL = "postgres://..."',
    );
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  return client;
}
