import { requireEnv } from "./_env";
import { runSupabaseCli } from "./_supabase-cli";

function main() {
  const env = requireEnv([
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_PROJECT_REF",
    "SUPABASE_DB_PASSWORD",
  ]);

  const result = runSupabaseCli(
    [
      "link",
      "--project-ref",
      env.SUPABASE_PROJECT_REF,
      "--password",
      env.SUPABASE_DB_PASSWORD,
      "--yes",
    ],
    {
      SUPABASE_ACCESS_TOKEN: env.SUPABASE_ACCESS_TOKEN,
      SUPABASE_DB_PASSWORD: env.SUPABASE_DB_PASSWORD,
    }
  );

  if (result.status !== 0) {
    console.error("Supabase CLI link failed.");
    process.exit(result.status ?? 1);
  }
}

main();
