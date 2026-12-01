import dotenv from "dotenv";
import app from "./app";
import { pool } from "./config/db";
import { logger } from "./config/logger";

dotenv.config();

const port = Number(process.env.PORT) || 4001;
const SHUTDOWN_TIMEOUT_MS = 10_000;

async function start(): Promise<void> {
  await pool.query("SELECT 1");

  const server = app.listen(port, () => {
    logger.info(`Expense Approval Queue API listening on http://localhost:${port}`);
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    logger.error({ err }, `Failed to bind port ${port}`);
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, shutting down...`);

    const forceExit = setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        logger.error({ err: closeErr }, "Error while closing HTTP server");
      }

      try {
        await pool.end();
      } catch (poolErr) {
        logger.error({ err: poolErr }, "Error while closing database pool");
        process.exit(1);
      }

      process.exit(closeErr ? 1 : 0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  logger.error({ err }, "Failed to start server");
  process.exit(1);
});
