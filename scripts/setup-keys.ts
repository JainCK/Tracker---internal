import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import webpush from "web-push";

function parseEnvKeys(content: string): Set<string> {
  const keys = new Set<string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const value = line.slice(eqIdx + 1).trim();
    if (key && value !== "") {
      keys.add(key);
    }
  }
  return keys;
}

function upsertEnvLine(content: string, key: string, value: string): string {
  const lines = content.split(/\r?\n/);
  const pattern = new RegExp(`^\\s*${key}\\s*=`);
  const idx = lines.findIndex((line) => pattern.test(line));
  const entry = `${key}=${value}`;
  if (idx !== -1) {
    lines[idx] = entry;
    return lines.join("\n");
  }
  const trimmed = content.replace(/\s+$/, "");
  return trimmed ? `${trimmed}\n${entry}\n` : `${entry}\n`;
}

function main() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    console.error(
      "Missing .env file. Copy .env.example to .env and fill required keys first."
    );
    process.exit(1);
  }

  dotenv.config({ path: envPath, quiet: true });
  let content = fs.readFileSync(envPath, "utf8");
  const populated = parseEnvKeys(content);
  const added: string[] = [];

  const needsVapid =
    !populated.has("NEXT_PUBLIC_VAPID_PUBLIC_KEY") ||
    !populated.has("VAPID_PRIVATE_KEY");

  if (needsVapid) {
    const keys = webpush.generateVAPIDKeys();
    if (!populated.has("NEXT_PUBLIC_VAPID_PUBLIC_KEY")) {
      content = upsertEnvLine(
        content,
        "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
        keys.publicKey
      );
      added.push("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
    }
    if (!populated.has("VAPID_PRIVATE_KEY")) {
      content = upsertEnvLine(content, "VAPID_PRIVATE_KEY", keys.privateKey);
      added.push("VAPID_PRIVATE_KEY");
    }
  }

  if (!populated.has("VAPID_SUBJECT")) {
    const email =
      process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() || "admin@example.com";
    content = upsertEnvLine(content, "VAPID_SUBJECT", `mailto:${email}`);
    added.push("VAPID_SUBJECT");
  }

  if (!populated.has("CRON_SECRET")) {
    const secret = crypto.randomBytes(32).toString("hex");
    content = upsertEnvLine(content, "CRON_SECRET", secret);
    added.push("CRON_SECRET");
  }

  if (added.length > 0) {
    fs.writeFileSync(envPath, content, "utf8");
    console.log(`Generated and saved to .env: ${added.join(", ")}`);
  } else {
    console.log("VAPID keys, VAPID_SUBJECT, and CRON_SECRET are already set.");
  }
}

main();
