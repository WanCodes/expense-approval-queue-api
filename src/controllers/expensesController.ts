import { NextFunction, Request, Response } from "express";
import { QueryResultRow } from "pg";
import { pool } from "../config/db";
import { HttpError } from "../middleware/errorHandler";
import {
  CreateExpenseInput,
  DEFAULT_PAGE_SIZE,
  Expense,
  ExpenseSortField,
  ExpenseStatus,
  EXPENSE_SELECT_COLUMNS,
  EXPENSE_SORT_FIELDS,
  EXPENSE_STATUSES,
  MAX_PAGE_SIZE,
  PaginatedExpenses,
  SortDirection,
  UpdateExpenseInput,
} from "../types/expense";
import { parseIsoTimestamp, toIsoTimestamp } from "../utils/timestamps";

const SORT_COLUMN_MAP: Record<ExpenseSortField, string> = {
  employee_name: "employee_name",
  amount: "amount",
  merchant: "merchant",
  category: "category",
  date: "expense_date",
  status: "status",
};

function parsePositiveInt(
  value: string | undefined,
  fallback: number,
  field: string
): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `${field} must be a positive integer`);
  }

  return parsed;
}

function parseSortBy(value: string | undefined): ExpenseSortField {
  if (value === undefined || value.trim() === "") {
    return "date";
  }

  if (!EXPENSE_SORT_FIELDS.includes(value as ExpenseSortField)) {
    throw new HttpError(
      400,
      `sortBy must be one of: ${EXPENSE_SORT_FIELDS.join(", ")}`
    );
  }

  return value as ExpenseSortField;
}

function parseSortDir(value: string | undefined): SortDirection {
  if (value === undefined || value.trim() === "") {
    return "desc";
  }

  if (value !== "asc" && value !== "desc") {
    throw new HttpError(400, "sortDir must be asc or desc");
  }

  return value;
}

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
    date: parseIsoTimestamp(date),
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
    update.date = parseIsoTimestamp(date);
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
    const page = parsePositiveInt(
      asSingleQueryValue(req.query.page),
      1,
      "page"
    );
    const requestedPageSize = parsePositiveInt(
      asSingleQueryValue(req.query.pageSize),
      DEFAULT_PAGE_SIZE,
      "pageSize"
    );
    const pageSize = Math.min(requestedPageSize, MAX_PAGE_SIZE);
    const sortBy = parseSortBy(asSingleQueryValue(req.query.sortBy));
    const sortDir = parseSortDir(asSingleQueryValue(req.query.sortDir));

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

    const response: PaginatedExpenses = {
      data: result.rows.map(mapExpense),
      page: safePage,
      pageSize,
      total,
      totalPages,
      sortBy,
      sortDir,
    };

    res.json(response);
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

        throw new HttpError(
          409,
          `Expense is already ${existing.rows[0].status}`
        );
      }

      res.json(mapExpense(result.rows[0]));
    } catch (err) {
      next(err);
    }
  };
}
