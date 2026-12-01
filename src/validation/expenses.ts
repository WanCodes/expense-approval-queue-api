import { HttpError } from "../middleware/errorHandler";
import {
  CreateExpenseInput,
  DEFAULT_PAGE_SIZE,
  ExpenseSortField,
  ExpenseStatus,
  EXPENSE_SORT_FIELDS,
  EXPENSE_STATUSES,
  MAX_PAGE_SIZE,
  SortDirection,
  UpdateExpenseInput,
} from "../types/expense";
import { parseIsoTimestamp } from "../utils/timestamps";

export interface ListExpensesQuery {
  status?: ExpenseStatus;
  search?: string;
  page: number;
  pageSize: number;
  sortBy: ExpenseSortField;
  sortDir: SortDirection;
}

export function isExpenseStatus(value: unknown): value is ExpenseStatus {
  return (
    typeof value === "string" &&
    EXPENSE_STATUSES.includes(value as ExpenseStatus)
  );
}

export function asSingleQueryValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }
  return undefined;
}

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

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new HttpError(400, `${field} is required`);
  }
  return value.trim();
}

export function parseId(raw: string | string[]): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid expense id");
  }
  return id;
}

export function parseListExpensesQuery(query: unknown): ListExpensesQuery {
  const record =
    query && typeof query === "object" ? (query as Record<string, unknown>) : {};

  const statusRaw = asSingleQueryValue(record.status);
  let status: ExpenseStatus | undefined;

  if (statusRaw !== undefined && statusRaw !== "all") {
    if (!isExpenseStatus(statusRaw)) {
      throw new HttpError(
        400,
        `status must be one of: ${EXPENSE_STATUSES.join(", ")}, all`
      );
    }
    status = statusRaw;
  }

  const requestedPageSize = parsePositiveInt(
    asSingleQueryValue(record.pageSize),
    DEFAULT_PAGE_SIZE,
    "pageSize"
  );

  return {
    status,
    search: asSingleQueryValue(record.search)?.trim() || undefined,
    page: parsePositiveInt(asSingleQueryValue(record.page), 1, "page"),
    pageSize: Math.min(requestedPageSize, MAX_PAGE_SIZE),
    sortBy: parseSortBy(asSingleQueryValue(record.sortBy)),
    sortDir: parseSortDir(asSingleQueryValue(record.sortDir)),
  };
}

export function parseCreateBody(body: unknown): CreateExpenseInput {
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

export function parseUpdateBody(body: unknown): UpdateExpenseInput {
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
