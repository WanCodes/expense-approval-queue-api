import { Router } from "express";
import {
  createExpense,
  getExpense,
  listExpenses,
  setExpenseStatus,
  updateExpense,
} from "../controllers/expensesController";

const router = Router();

router.get("/", listExpenses);
router.get("/:id", getExpense);
router.post("/", createExpense);
router.patch("/:id", updateExpense);
router.patch("/:id/approve", setExpenseStatus("approved"));
router.patch("/:id/reject", setExpenseStatus("rejected"));

export default router;
