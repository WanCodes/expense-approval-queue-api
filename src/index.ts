import dotenv from "dotenv";
import app from "./app";
import { pool } from "./config/db";

dotenv.config();

const port = Number(process.env.PORT) || 4001;

async function start(): Promise<void> {
  await pool.query("SELECT 1");

  const server = app.listen(port, () => {
    console.log(
      `Expense Approval Queue API listening on http://localhost:${port}`
    );
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    console.error(`Failed to bind port ${port}:`, err.message);
    process.exit(1);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
