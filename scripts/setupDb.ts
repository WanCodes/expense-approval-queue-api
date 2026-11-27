import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { Client } from "pg";

dotenv.config();

async function run(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://localhost:5432/expense_approval_queue";

  const client = new Client({ connectionString });
  await client.connect();

  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const seedPath = path.join(__dirname, "..", "db", "seed.sql");

  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  const seedSql = fs.readFileSync(seedPath, "utf8");

  console.log("Applying schema...");
  await client.query(schemaSql);

  console.log("Seeding expenses...");
  await client.query(seedSql);

  const count = await client.query("SELECT COUNT(*)::int AS total FROM expenses");
  console.log(`Done. expenses rows: ${count.rows[0].total}`);

  await client.end();
}

run().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
