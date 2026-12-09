import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import path from "node:path";

export function runSupabaseCli(
  args: string[],
  env: Record<string, string>,
  captureStdout = false
): SpawnSyncReturns<string> {
  const isWin = process.platform === "win32";
  const bin = path.resolve(
    process.cwd(),
    "node_modules",
    ".bin",
    isWin ? "supabase.cmd" : "supabase"
  );
  const command = isWin ? `"${bin}"` : bin;

  return spawnSync(command, args, {
    stdio: captureStdout ? ["inherit", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
    shell: isWin,
    env: {
      ...process.env,
      ...env,
    },
  });
}
