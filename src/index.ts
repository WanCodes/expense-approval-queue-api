import dotenv from "dotenv";
import app from "./app";
import { pool } from "./config/db";

dotenv.config();

const port = Number(process.env.PORT) || 4001;
const SHUTDOWN_TIMEOUT_MS = 10_000;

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

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down...`);

    const forceExit = setTimeout(() => {
      console.error("Forced shutdown after timeout");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        console.error("Error while closing HTTP server:", closeErr);
      }

      try {
        await pool.end();
      } catch (poolErr) {
        console.error("Error while closing database pool:", poolErr);
        process.exit(1);
      }

      process.exit(closeErr ? 1 : 0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
