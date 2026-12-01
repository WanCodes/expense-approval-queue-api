import { RequestHandler, Router } from "express";
import {
  createExpense,
  getExpense,
  listExpenses,
  setExpenseStatus,
  updateExpense,
} from "../controllers/expensesController";

export default function expensesRouter(mutationLimiter: RequestHandler): Router {
  const router = Router();

  router.get("/", listExpenses);
  router.get("/:id", getExpense);
  router.post("/", mutationLimiter, createExpense);
  router.patch("/:id", mutationLimiter, updateExpense);
  router.patch("/:id/approve", mutationLimiter, setExpenseStatus("approved"));
  router.patch("/:id/reject", mutationLimiter, setExpenseStatus("rejected"));

  return router;
}
