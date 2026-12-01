import cors from "cors";
import express from "express";
import { pool } from "./config/db";
import { errorHandler } from "./middleware/errorHandler";
import expensesRouter from "./routes/expenses";

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  })
);
app.use(express.json());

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

app.use("/api/expenses", expensesRouter);
app.use(errorHandler);

export default app;
