import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { Client } from "pg";

dotenv.config();

export async function migrateDb(client: Client): Promise<void> {
  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await client.query(schemaSql);
}

async function run(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://localhost:5432/expense_approval_queue";

  const client = new Client({ connectionString });
  await client.connect();

  try {
    console.log("Applying schema...");
    await migrateDb(client);
    console.log("Schema applied.");
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  run().catch((err) => {
    console.error("Database migrate failed:", err);
    process.exit(1);
  });
}
