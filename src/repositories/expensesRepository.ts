import { QueryResultRow } from "pg";
import { pool } from "../config/db";
import { HttpError } from "../middleware/errorHandler";
import {
  CreateExpenseInput,
  Expense,
  ExpenseSortField,
  ExpenseStatus,
  EXPENSE_SELECT_COLUMNS,
  PaginatedExpenses,
  UpdateExpenseInput,
} from "../types/expense";
import { toIsoTimestamp } from "../utils/timestamps";
import { ListExpensesQuery } from "../validation/expenses";

const SORT_COLUMN_MAP: Record<ExpenseSortField, string> = {
  employee_name: "employee_name",
  amount: "amount",
  merchant: "merchant",
  category: "category",
  date: "expense_date",
  status: "status",
};

function mapExpense(row: QueryResultRow): Expense {
  return {
    id: row.id,
    amount: Number(row.amount),
    employee_name: row.employee_name,
    merchant: row.merchant,
    category: row.category,
    status: row.status,
    date: toIsoTimestamp(row.expense_date),
  };
}

export async function listExpenses(
  query: ListExpensesQuery
): Promise<PaginatedExpenses> {
  const { status, search, page, pageSize, sortBy, sortDir } = query;
  const values: unknown[] = [];
  const conditions: string[] = [];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  if (search) {
    values.push(`%${search}%`);
    const placeholder = `$${values.length}`;
    conditions.push(
      `(employee_name ILIKE ${placeholder} OR merchant ILIKE ${placeholder})`
    );
  }

  const whereClause =
    conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";

  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*)::int AS total FROM expenses${whereClause}`,
    values
  );
  const total = Number(countResult.rows[0]?.total ?? 0);
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
  const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const sortColumn = SORT_COLUMN_MAP[sortBy];
  const listValues = [...values, pageSize, offset];
  const result = await pool.query(
    `SELECT ${EXPENSE_SELECT_COLUMNS}
     FROM expenses${whereClause}
     ORDER BY ${sortColumn} ${sortDir.toUpperCase()}, id DESC
     LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
    listValues
  );

  return {
    data: result.rows.map(mapExpense),
    page: safePage,
    pageSize,
    total,
    totalPages,
    sortBy,
    sortDir,
  };
}

export async function getExpenseById(id: number): Promise<Expense> {
  const result = await pool.query(
    `SELECT ${EXPENSE_SELECT_COLUMNS} FROM expenses WHERE id = $1`,
    [id]
  );

  if (result.rowCount === 0) {
    throw new HttpError(404, "Expense not found");
  }

  return mapExpense(result.rows[0]);
}

export async function createExpense(
  input: CreateExpenseInput
): Promise<Expense> {
  const result = await pool.query(
    `INSERT INTO expenses (amount, employee_name, merchant, category, status, expense_date)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${EXPENSE_SELECT_COLUMNS}`,
    [
      input.amount,
      input.employee_name,
      input.merchant,
      input.category,
      input.status,
      input.date,
    ]
  );

  return mapExpense(result.rows[0]);
}

export async function updateExpense(
  id: number,
  input: UpdateExpenseInput
): Promise<Expense> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let index = 1;

  if (input.amount !== undefined) {
    fields.push(`amount = $${index++}`);
    values.push(input.amount);
  }
  if (input.employee_name !== undefined) {
    fields.push(`employee_name = $${index++}`);
    values.push(input.employee_name);
  }
  if (input.merchant !== undefined) {
    fields.push(`merchant = $${index++}`);
    values.push(input.merchant);
  }
  if (input.category !== undefined) {
    fields.push(`category = $${index++}`);
    values.push(input.category);
  }
  if (input.status !== undefined) {
    fields.push(`status = $${index++}`);
    values.push(input.status);
  }
  if (input.date !== undefined) {
    fields.push(`expense_date = $${index++}`);
    values.push(input.date);
  }

  fields.push("updated_at = NOW()");
  values.push(id);

  const result = await pool.query(
    `UPDATE expenses
     SET ${fields.join(", ")}
     WHERE id = $${index}
     RETURNING ${EXPENSE_SELECT_COLUMNS}`,
    values
  );

  if (result.rowCount === 0) {
    throw new HttpError(404, "Expense not found");
  }

  return mapExpense(result.rows[0]);
}

export async function decidePendingExpense(
  id: number,
  status: ExpenseStatus
): Promise<Expense> {
  const result = await pool.query(
    `UPDATE expenses
     SET status = $1, updated_at = NOW()
     WHERE id = $2 AND status = 'pending'
     RETURNING ${EXPENSE_SELECT_COLUMNS}`,
    [status, id]
  );

  if (result.rowCount === 0) {
    const existing = await pool.query<{ status: ExpenseStatus }>(
      `SELECT status FROM expenses WHERE id = $1`,
      [id]
    );

    if (existing.rowCount === 0) {
      throw new HttpError(404, "Expense not found");
    }

    throw new HttpError(409, `Expense is already ${existing.rows[0].status}`);
  }

  return mapExpense(result.rows[0]);
}
