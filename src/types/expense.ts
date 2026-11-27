export type ExpenseStatus = "pending" | "approved" | "rejected";

export interface Expense {
  id: number;
  amount: number;
  employee_name: string;
  merchant: string;
  category: string;
  status: ExpenseStatus;
  date: string;
}

export interface CreateExpenseInput {
  amount: number;
  employee_name: string;
  merchant: string;
  category: string;
  status?: ExpenseStatus;
  date: string;
}

export interface UpdateExpenseInput {
  amount?: number;
  employee_name?: string;
  merchant?: string;
  category?: string;
  status?: ExpenseStatus;
  date?: string;
}

export const EXPENSE_STATUSES: ExpenseStatus[] = [
  "pending",
  "approved",
  "rejected",
];

export const EXPENSE_SELECT_COLUMNS =
  "id, amount, employee_name, merchant, category, status, expense_date";
