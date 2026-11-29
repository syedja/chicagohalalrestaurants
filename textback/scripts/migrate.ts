/**
 * Applies every SQL file in db/migrations, in filename order, exactly once.
 *
 *   npm run textback:migrate
 *
 * It remembers which files ran in a small table called schema_migrations,
 * so running it again is safe: already-applied files are skipped.
 * Each file runs inside a transaction: if any statement fails, nothing in
 * that file is applied.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { connectForScript } from '../../lib/textback/db-script';

// Scripts are run from the repository root (where package.json is).
const migrationsDir = path.join('textback', 'db', 'migrations');

async function main() {
  const client = await connectForScript();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS textback;
      CREATE TABLE IF NOT EXISTS textback.schema_migrations (
        filename   text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);

    const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
    const { rows } = await client.query<{ filename: string }>('SELECT filename FROM textback.schema_migrations');
    const done = new Set(rows.map((r) => r.filename));

    let applied = 0;
    for (const file of files) {
      if (done.has(file)) {
        console.log(`skip    ${file} (already applied)`);
        continue;
      }
      const sql = await readFile(path.join(migrationsDir, file), 'utf8');
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO textback.schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`apply   ${file}`);
        applied++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`FAILED  ${file}: ${(err as Error).message}`);
        process.exitCode = 1;
        return;
      }
    }
    console.log(applied === 0 ? 'Database is up to date.' : `Applied ${applied} migration(s).`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
