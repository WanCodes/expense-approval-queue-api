CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  employee_name VARCHAR(255) NOT NULL,
  merchant VARCHAR(255) NOT NULL DEFAULT '',
  category VARCHAR(100) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  expense_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS merchant VARCHAR(255) NOT NULL DEFAULT '';

ALTER TABLE expenses
  ADD COLUMN IF NOT EXISTS category VARCHAR(100) NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses (status);
CREATE INDEX IF NOT EXISTS idx_expenses_expense_date ON expenses (expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_employee_name ON expenses (employee_name);
CREATE INDEX IF NOT EXISTS idx_expenses_merchant ON expenses (merchant);
