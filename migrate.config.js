require("dotenv").config();

module.exports = {
  databaseUrl:
    process.env.DATABASE_URL ??
    "postgresql://localhost:5432/expense_approval_queue",
  dir: "migrations",
  migrationsTable: "pgmigrations",
  direction: "up",
  verbose: true,
};
