import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { requireEnv } from "./_env";

export async function runPgMigrations(): Promise<void> {
  const env = requireEnv(["DATABASE_URL"]);
  const migrationsDir = path.resolve(process.cwd(), "supabase", "migrations");

  if (!fs.existsSync(migrationsDir)) {
    console.log("No supabase/migrations directory found; nothing to apply.");
    return;
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("No migration files found in supabase/migrations.");
    return;
  }

  const isLocal =
    env.DATABASE_URL.includes("localhost") ||
    env.DATABASE_URL.includes("127.0.0.1");

  const client = new Client({
    connectionString: env.DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    await client.query(`
      create table if not exists public._migrations (
        version text primary key,
        applied_at timestamptz not null default now()
      );
    `);

    const appliedRes = await client.query<{ version: string }>(
      "select version from public._migrations"
    );
    const applied = new Set(appliedRes.rows.map((r) => r.version));

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      console.log(`Applying migration: ${file}`);
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query(
          "insert into public._migrations (version) values ($1)",
          [file]
        );
        await client.query("commit");
      } catch (err) {
        await client.query("rollback");
        throw err;
      }
    }
  } finally {
    await client.end();
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename)
) {
  runPgMigrations().catch((err: unknown) => {
    console.error(
      "Migration failed:",
      err instanceof Error ? err.message : "Unknown error"
    );
    process.exit(1);
  });
}
