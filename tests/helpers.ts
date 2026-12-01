import fs from "fs";
import path from "path";
import { pool } from "../src/config/db";

export async function resetExpensesFixtures(): Promise<void> {
  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await pool.query("CREATE EXTENSION IF NOT EXISTS pg_trgm");
  await pool.query(schemaSql);
  await pool.query("TRUNCATE expenses RESTART IDENTITY");

  await pool.query(
    `INSERT INTO expenses (amount, employee_name, merchant, category, status, expense_date)
     VALUES
       (12.50, 'Alex Rivera', 'Uber', 'Travel', 'pending', '2026-01-28T09:15:00Z'),
       (45.00, 'Sam Patel', 'Starbucks', 'Meals', 'approved', '2026-01-20T12:00:00Z'),
       (99.99, 'Jamie Ortiz', 'Hilton', 'Lodging', 'rejected', '2026-01-15T18:30:00Z'),
       (8.25, 'Alex Rivera', 'Pret A Manger', 'Meals', 'pending', '2026-01-10T08:00:00Z'),
       (150.00, 'Morgan Lee', 'British Airways', 'Travel', 'pending', '2026-01-05T06:00:00Z')`
  );
}

export async function closeTestPool(): Promise<void> {
  await pool.end();
}
