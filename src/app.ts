import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pool } from "./config/db";
import { errorHandler } from "./middleware/errorHandler";
import { requestLogger } from "./middleware/requestLogger";
import expensesRouter from "./routes/expenses";

const app = express();
const jsonBodyLimit = process.env.JSON_BODY_LIMIT ?? "100kb";

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  })
);
app.use(express.json({ limit: jsonBodyLimit }));
app.use(requestLogger);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/ready", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "not_ready" });
  }
});

const mutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.MUTATION_RATE_LIMIT ?? 100),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many write requests, please try again later" },
});

app.use("/api/expenses", expensesRouter(mutationLimiter));
app.use(errorHandler);

export default app;
