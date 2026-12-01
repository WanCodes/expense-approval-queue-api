import dotenv from "dotenv";
import { Client } from "pg";
import { runMigrations } from "./migrateDb";
import { seedDb } from "./seedDb";

dotenv.config();

async function run(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://localhost:5432/expense_approval_queue";

  console.log("Running migrations...");
  runMigrations();

  const client = new Client({ connectionString });
  await client.connect();

  try {
    console.log("Seeding expenses...");
    const total = await seedDb(client);
    console.log(`Done. expenses rows: ${total}`);
  } finally {
    await client.end();
  }
}

run().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
