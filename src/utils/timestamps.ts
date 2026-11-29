import { HttpError } from "../middleware/errorHandler";

/** Serialize a DB timestamp as an official ISO 8601 UTC string. */
export function toIsoTimestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(500, "Invalid expense timestamp");
  }
  return date.toISOString();
}

/**
 * Accepts ISO 8601 timestamps (with or without timezone) and returns a
 * normalized ISO 8601 UTC string for storage.
 */
export function parseIsoTimestamp(value: string): string {
  const trimmed = value.trim();
  const date = new Date(trimmed);

  if (Number.isNaN(date.getTime())) {
    throw new HttpError(
      400,
      "date must be a valid ISO 8601 timestamp (e.g. 2026-01-20T09:15:00Z)"
    );
  }

  return date.toISOString();
}
