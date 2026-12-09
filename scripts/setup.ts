import { execSync } from "node:child_process";

const steps = [
  "npm run setup:keys",
  "npm run db:link",
  "npm run db:push",
  "npm run db:auth",
  "npm run db:seed",
  "npm run db:types",
  "npm run admin:bootstrap",
];

for (const cmd of steps) {
  console.log(`\n==> ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}
