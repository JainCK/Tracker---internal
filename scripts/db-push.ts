import { requireEnv } from "./_env";
import { runSupabaseCli } from "./_supabase-cli";
import { runPgMigrations } from "./migrate";

async function main() {
  const env = requireEnv([
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_PROJECT_REF",
    "SUPABASE_DB_PASSWORD",
  ]);

  const result = runSupabaseCli(
    ["db", "push", "--linked", "--password", env.SUPABASE_DB_PASSWORD, "--yes"],
    {
      SUPABASE_ACCESS_TOKEN: env.SUPABASE_ACCESS_TOKEN,
      SUPABASE_DB_PASSWORD: env.SUPABASE_DB_PASSWORD,
    }
  );

  if (result.status === 0) {
    return;
  }

  console.warn(
    "Supabase CLI db push failed; falling back to pg migration script..."
  );
  await runPgMigrations();
}

main().catch((err: unknown) => {
  console.error(
    "db:push failed:",
    err instanceof Error ? err.message : "Unknown error"
  );
  process.exit(1);
});
