import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { Client } from "pg";
import { generateSeedExpenses } from "../db/generateSeedExpenses";

dotenv.config();

async function run(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://localhost:5432/expense_approval_queue";

  const client = new Client({ connectionString });
  await client.connect();

  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");

  console.log("Applying schema...");
  await client.query(schemaSql);

  console.log("Seeding expenses...");
  await client.query("TRUNCATE expenses RESTART IDENTITY");

  const expenses = generateSeedExpenses(120);
  const values: unknown[] = [];
  const placeholders = expenses.map((expense, index) => {
    const offset = index * 6;
    values.push(
      expense.amount,
      expense.employee_name,
      expense.merchant,
      expense.category,
      expense.status,
      expense.expense_date
    );
    return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6})`;
  });

  await client.query(
    `INSERT INTO expenses (amount, employee_name, merchant, category, status, expense_date)
     VALUES ${placeholders.join(", ")}`,
    values
  );

  const count = await client.query(
    "SELECT COUNT(*)::int AS total FROM expenses"
  );
  console.log(`Done. expenses rows: ${count.rows[0].total}`);

  await client.end();
}

run().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
