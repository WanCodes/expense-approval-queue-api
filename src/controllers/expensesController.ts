import { NextFunction, Request, Response } from "express";
import { QueryResultRow } from "pg";
import { pool } from "../config/db";
import { HttpError } from "../middleware/errorHandler";
import {
  CreateExpenseInput,
  Expense,
  ExpenseStatus,
  EXPENSE_SELECT_COLUMNS,
  EXPENSE_STATUSES,
  UpdateExpenseInput,
} from "../types/expense";

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

function parseDisplayDate(date: string): string {
  // Accepts DD-MM-YYYY (frontend) or YYYY-MM-DD
  const displayMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(date);
  if (displayMatch) {
    const [, day, month, year] = displayMatch;
    return `${year}-${month}-${day}`;
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (isoMatch) {
    return date;
  }

  throw new HttpError(400, "date must be DD-MM-YYYY or YYYY-MM-DD");
}

function mapExpense(row: QueryResultRow): Expense {
  return {
    id: row.id,
    amount: Number(row.amount),
    employee_name: row.employee_name,
    merchant: row.merchant,
    category: row.category,
    status: row.status,
    date: formatDate(row.expense_date),
  };
}

function isExpenseStatus(value: unknown): value is ExpenseStatus {
  return (
    typeof value === "string" &&
    EXPENSE_STATUSES.includes(value as ExpenseStatus)
  );
}

function asSingleQueryValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return undefined;
}

function requireNonEmptyString(
  value: unknown,
  field: string
): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new HttpError(400, `${field} is required`);
  }
  return value.trim();
}

function parseCreateBody(body: unknown): CreateExpenseInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "Request body is required");
  }

  const { amount, employee_name, merchant, category, status, date } =
    body as Record<string, unknown>;

  if (typeof amount !== "number" || Number.isNaN(amount) || amount < 0) {
    throw new HttpError(400, "amount must be a non-negative number");
  }

  if (typeof date !== "string" || date.trim() === "") {
    throw new HttpError(400, "date is required");
  }

  if (status !== undefined && !isExpenseStatus(status)) {
    throw new HttpError(
      400,
      `status must be one of: ${EXPENSE_STATUSES.join(", ")}`
    );
  }

  return {
    amount,
    employee_name: requireNonEmptyString(employee_name, "employee_name"),
    merchant: requireNonEmptyString(merchant, "merchant"),
    category: requireNonEmptyString(category, "category"),
    status: status ?? "pending",
    date: parseDisplayDate(date),
  };
}

function parseUpdateBody(body: unknown): UpdateExpenseInput {
  if (!body || typeof body !== "object") {
    throw new HttpError(400, "Request body is required");
  }

  const { amount, employee_name, merchant, category, status, date } =
    body as Record<string, unknown>;
  const update: UpdateExpenseInput = {};

  if (amount !== undefined) {
    if (typeof amount !== "number" || Number.isNaN(amount) || amount < 0) {
      throw new HttpError(400, "amount must be a non-negative number");
    }
    update.amount = amount;
  }

  if (employee_name !== undefined) {
    update.employee_name = requireNonEmptyString(
      employee_name,
      "employee_name"
    );
  }

  if (merchant !== undefined) {
    update.merchant = requireNonEmptyString(merchant, "merchant");
  }

  if (category !== undefined) {
    update.category = requireNonEmptyString(category, "category");
  }

  if (status !== undefined) {
    if (!isExpenseStatus(status)) {
      throw new HttpError(
        400,
        `status must be one of: ${EXPENSE_STATUSES.join(", ")}`
      );
    }
    update.status = status;
  }

  if (date !== undefined) {
    if (typeof date !== "string" || date.trim() === "") {
      throw new HttpError(400, "date must be a non-empty string");
    }
    update.date = parseDisplayDate(date);
  }

  if (Object.keys(update).length === 0) {
    throw new HttpError(400, "No valid fields provided to update");
  }

  return update;
}

function parseId(raw: string | string[]): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid expense id");
  }
  return id;
}

export async function listExpenses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const status = asSingleQueryValue(req.query.status);
    const search = asSingleQueryValue(req.query.search)?.trim();
    const values: unknown[] = [];
    const conditions: string[] = [];

    if (status !== undefined && status !== "all") {
      if (!isExpenseStatus(status)) {
        throw new HttpError(
          400,
          `status must be one of: ${EXPENSE_STATUSES.join(", ")}, all`
        );
      }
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

    let query = `SELECT ${EXPENSE_SELECT_COLUMNS} FROM expenses`;
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(" AND ")}`;
    }
    query += " ORDER BY expense_date DESC, id DESC";

    const result = await pool.query(query, values);
    res.json(result.rows.map(mapExpense));
  } catch (err) {
    next(err);
  }
}

export async function getExpense(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const result = await pool.query(
      `SELECT ${EXPENSE_SELECT_COLUMNS} FROM expenses WHERE id = $1`,
      [id]
    );

    if (result.rowCount === 0) {
      throw new HttpError(404, "Expense not found");
    }

    res.json(mapExpense(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

export async function createExpense(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = parseCreateBody(req.body);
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

    res.status(201).json(mapExpense(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

export async function updateExpense(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const input = parseUpdateBody(req.body);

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

    res.json(mapExpense(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

export function setExpenseStatus(status: ExpenseStatus) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = parseId(req.params.id);
      const result = await pool.query(
        `UPDATE expenses
         SET status = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING ${EXPENSE_SELECT_COLUMNS}`,
        [status, id]
      );

      if (result.rowCount === 0) {
        throw new HttpError(404, "Expense not found");
      }

      res.json(mapExpense(result.rows[0]));
    } catch (err) {
      next(err);
    }
  };
}
