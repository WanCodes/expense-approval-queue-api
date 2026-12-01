import { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";

export class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  logger.error(
    {
      err,
      requestId: req.id,
      method: req.method,
      url: req.url,
    },
    "Unhandled error"
  );
  res.status(500).json({ error: "Internal server error" });
}
