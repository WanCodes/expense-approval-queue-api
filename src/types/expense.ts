export type ExpenseStatus = "pending" | "approved" | "rejected";

/** Expense amounts are stored and returned in British pounds (GBP). */
export const EXPENSE_CURRENCY = "GBP" as const;

export interface Expense {
  id: number;
  /** Amount in British pounds (GBP). */
  amount: number;
  employee_name: string;
  merchant: string;
  category: string;
  status: ExpenseStatus;
  /** ISO 8601 UTC timestamp, e.g. `2026-01-20T09:15:00.000Z`. */
  date: string;
}

export interface CreateExpenseInput {
  amount: number;
  employee_name: string;
  merchant: string;
  category: string;
  status?: ExpenseStatus;
  /** ISO 8601 timestamp used for storage as TIMESTAMPTZ. */
  date: string;
}

export interface UpdateExpenseInput {
  amount?: number;
  employee_name?: string;
  merchant?: string;
  category?: string;
  status?: ExpenseStatus;
  /** ISO 8601 timestamp used for storage as TIMESTAMPTZ. */
  date?: string;
}

export const EXPENSE_STATUSES: ExpenseStatus[] = [
  "pending",
  "approved",
  "rejected",
];

export const EXPENSE_SELECT_COLUMNS =
  "id, amount, employee_name, merchant, category, status, expense_date";
