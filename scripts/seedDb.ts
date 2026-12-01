import dotenv from "dotenv";
import { Client } from "pg";
import { generateSeedExpenses } from "../db/generateSeedExpenses";

dotenv.config();

function assertDestructiveSeedAllowed(): void {
  const force =
    process.argv.includes("--force") ||
    process.env.ALLOW_DB_RESET === "true";
  const env = process.env.NODE_ENV ?? "development";

  if (env === "development" || env === "test") {
    return;
  }

  if (force) {
    return;
  }

  throw new Error(
    `Refusing to truncate expenses when NODE_ENV=${env}. Re-run with --force or ALLOW_DB_RESET=true.`
  );
}

export async function seedDb(
  client: Client,
  count = 120
): Promise<number> {
  assertDestructiveSeedAllowed();

  await client.query("TRUNCATE expenses RESTART IDENTITY");

  const expenses = generateSeedExpenses(count);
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

  const result = await client.query<{ total: number }>(
    "SELECT COUNT(*)::int AS total FROM expenses"
  );
  return result.rows[0].total;
}

async function run(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://localhost:5432/expense_approval_queue";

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

if (require.main === module) {
  run().catch((err) => {
    console.error("Database seed failed:", err);
    process.exit(1);
  });
}
