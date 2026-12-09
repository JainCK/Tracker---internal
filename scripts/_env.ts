import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

export function loadEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    console.error("Missing .env file in project root.");
    process.exit(1);
  }
  dotenv.config({ path: envPath, quiet: true });
}

export function requireEnv<const T extends readonly string[]>(
  keys: T
): { [K in T[number]]: string } {
  loadEnv();
  const missing: string[] = [];
  const result = {} as { [K in T[number]]: string };

  for (const key of keys) {
    const val = process.env[key];
    if (!val || val.trim() === "") {
      missing.push(key);
    } else {
      result[key as T[number]] = val.trim();
    }
  }

  if (missing.length > 0) {
    console.error(`Missing required .env variables: ${missing.join(", ")}`);
    process.exit(1);
  }

  return result;
}
