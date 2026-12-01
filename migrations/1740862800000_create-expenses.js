/**
 * Baseline schema for expenses.
 * Uses IF NOT EXISTS so existing local DBs created from schema.sql can adopt
 * the migration runner safely.
 *
 * @type {import('node-pg-migrate').MigrationBuilder}
 */
exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      -- Amounts are stored in British pounds (GBP).
      amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
      employee_name VARCHAR(255) NOT NULL,
      merchant VARCHAR(255) NOT NULL DEFAULT '',
      category VARCHAR(100) NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
      -- Expense occurrence time as an official timestamptz (ISO 8601 over the wire).
      expense_date TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE expenses
      ADD COLUMN IF NOT EXISTS merchant VARCHAR(255) NOT NULL DEFAULT '';

    ALTER TABLE expenses
      ADD COLUMN IF NOT EXISTS category VARCHAR(100) NOT NULL DEFAULT '';

    -- Migrate legacy DATE columns to TIMESTAMPTZ (midnight UTC for date-only values).
    ALTER TABLE expenses
      ALTER COLUMN expense_date TYPE TIMESTAMPTZ
      USING expense_date::timestamptz;

    CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses (status);
    CREATE INDEX IF NOT EXISTS idx_expenses_expense_date ON expenses (expense_date DESC);
    CREATE INDEX IF NOT EXISTS idx_expenses_employee_name ON expenses (employee_name);
    CREATE INDEX IF NOT EXISTS idx_expenses_merchant ON expenses (merchant);
  `);
};

exports.down = (pgm) => {
  pgm.dropTable("expenses", { ifExists: true, cascade: true });
};
