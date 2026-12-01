-- Snapshot of the current desired schema (for reference / test bootstrap).
-- Apply versioned migrations with: npm run db:migrate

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

CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses (status);
CREATE INDEX IF NOT EXISTS idx_expenses_expense_date ON expenses (expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_employee_name ON expenses (employee_name);
CREATE INDEX IF NOT EXISTS idx_expenses_merchant ON expenses (merchant);

-- Requires the pg_trgm extension (created by migrations).
CREATE INDEX IF NOT EXISTS idx_expenses_employee_name_trgm
  ON expenses USING GIN (employee_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_expenses_merchant_trgm
  ON expenses USING GIN (merchant gin_trgm_ops);
