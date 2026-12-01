import { NextFunction, Request, Response } from "express";
import * as expensesRepository from "../repositories/expensesRepository";
import { ExpenseStatus } from "../types/expense";
import {
  parseCreateBody,
  parseId,
  parseListExpensesQuery,
  parseUpdateBody,
} from "../validation/expenses";

export async function listExpenses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = parseListExpensesQuery(req.query);
    const response = await expensesRepository.listExpenses(query);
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
    const expense = await expensesRepository.getExpenseById(id);
    res.json(expense);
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
    const expense = await expensesRepository.createExpense(input);
    res.status(201).json(expense);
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
    const expense = await expensesRepository.updateExpense(id, input);
    res.json(expense);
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
      const expense = await expensesRepository.decidePendingExpense(id, status);
      res.json(expense);
    } catch (err) {
      next(err);
    }
  };
}
