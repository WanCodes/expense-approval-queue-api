import { spawnSync } from "child_process";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

export function runMigrations(): void {
  const result = spawnSync(
    "npx",
    ["node-pg-migrate", "up", "--config-file", "migrate.config.js"],
    {
      cwd: path.join(__dirname, ".."),
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    }
  );

  if (result.status !== 0) {
    throw new Error("node-pg-migrate up failed");
  }
}

if (require.main === module) {
  try {
    console.log("Running migrations...");
    runMigrations();
    console.log("Migrations complete.");
  } catch (err) {
    console.error("Database migrate failed:", err);
    process.exit(1);
  }
}
