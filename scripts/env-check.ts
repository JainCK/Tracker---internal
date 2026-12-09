import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const REQUIRED_HUMAN_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_ACCESS_TOKEN",
  "SUPABASE_PROJECT_REF",
  "SUPABASE_DB_PASSWORD",
  "DATABASE_URL",
  "ADMIN_BOOTSTRAP_EMAIL",
  "ADMIN_BOOTSTRAP_PASSWORD",
  "ADMIN_BOOTSTRAP_NAME",
  "APP_URL",
] as const;

const GENERATED_KEYS = [
  "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "CRON_SECRET",
] as const;

function main() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    console.error("Missing .env file in project root.");
    console.error(`Required keys: ${REQUIRED_HUMAN_KEYS.join(", ")}`);
    process.exit(1);
  }

  dotenv.config({ path: envPath, quiet: true });

  const missingRequired: string[] = [];
  const missingGenerated: string[] = [];

  for (const key of REQUIRED_HUMAN_KEYS) {
    const val = process.env[key];
    const ok = Boolean(val && val.trim() !== "");
    console.log(`${key}: ${ok ? "SET" : "MISSING"}`);
    if (!ok) missingRequired.push(key);
  }

  for (const key of GENERATED_KEYS) {
    const val = process.env[key];
    const ok = Boolean(val && val.trim() !== "");
    console.log(`${key}: ${ok ? "SET" : "MISSING (run npm run setup:keys)"}`);
    if (!ok) missingGenerated.push(key);
  }

  if (missingRequired.length > 0) {
    console.error(
      `\nMissing required .env keys: ${missingRequired.join(", ")}`
    );
    process.exit(1);
  }

  if (missingGenerated.length > 0) {
    console.log(
      `\nGenerated keys pending (${missingGenerated.join(", ")}). Run npm run setup:keys.`
    );
  } else {
    console.log("\nAll .env keys are present.");
  }
}

main();
