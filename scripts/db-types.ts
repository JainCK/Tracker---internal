import fs from "node:fs";
import path from "node:path";
import { requireEnv } from "./_env";
import { runSupabaseCli } from "./_supabase-cli";

function main() {
  const env = requireEnv(["SUPABASE_ACCESS_TOKEN", "SUPABASE_PROJECT_REF"]);

  const result = runSupabaseCli(
    ["gen", "types", "typescript", "--linked", "--schema", "public"],
    { SUPABASE_ACCESS_TOKEN: env.SUPABASE_ACCESS_TOKEN },
    true
  );

  if (result.status !== 0 || !result.stdout) {
    console.error("Failed to generate Supabase TypeScript types.");
    process.exit(result.status ?? 1);
  }

  const outPath = path.resolve(process.cwd(), "lib", "database.types.ts");
  fs.writeFileSync(outPath, result.stdout, "utf8");
  console.log("Generated lib/database.types.ts.");
}

main();
