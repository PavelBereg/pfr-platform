import { execSync } from "node:child_process";

export default async function globalSetup() {
  const databaseUrl =
    process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/dpo_reports";

  execSync(
    `DATABASE_URL="${databaseUrl}" npm run seed --workspace @dpo/api`,
    {
      cwd: process.cwd(),
      stdio: "inherit"
    }
  );
}
