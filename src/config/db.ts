import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://localhost:5432/expense_approval_queue";

export const pool = new Pool({ connectionString });

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});
