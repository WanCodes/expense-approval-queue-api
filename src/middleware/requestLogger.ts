import { randomUUID } from "crypto";
import { RequestHandler } from "express";
import pinoHttp from "pino-http";
import { logger } from "../config/logger";

export const requestLogger: RequestHandler = pinoHttp({
  logger,
  genReqId(req, res) {
    const existing = req.headers["x-request-id"];
    const requestId =
      typeof existing === "string" && existing.trim() !== ""
        ? existing
        : randomUUID();
    res.setHeader("x-request-id", requestId);
    return requestId;
  },
  customLogLevel(_req, res, err) {
    if (err || res.statusCode >= 500) {
      return "error";
    }
    if (res.statusCode >= 400) {
      return "warn";
    }
    return "info";
  },
  customSuccessMessage(req, res) {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
  customErrorMessage(req, res, err) {
    return `${req.method} ${req.url} ${res.statusCode} ${err.message}`;
  },
  serializers: {
    req(req) {
      return {
        id: req.id,
        method: req.method,
        url: req.url,
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});
