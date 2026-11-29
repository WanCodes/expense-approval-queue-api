import { ExpenseStatus } from "../src/types/expense";

export interface SeedExpense {
  amount: number;
  employee_name: string;
  merchant: string;
  category: string;
  status: ExpenseStatus;
  expense_date: string;
}

const EMPLOYEES = [
  "Steve Kam",
  "John Smith",
  "Jane Doe",
  "Jim Beam",
  "Alex Rivera",
  "Sam Patel",
  "Morgan Lee",
  "Casey Nguyen",
  "Taylor Brooks",
  "Jamie Ortiz",
  "Riley Quinn",
  "Avery Chen",
  "Jordan Blake",
  "Cameron Diaz",
  "Reese Morgan",
];

const MERCHANTS = [
  "Starbucks",
  "Uber",
  "Amazon",
  "Hilton",
  "Tesco",
  "Sainsbury's",
  "Pret A Manger",
  "British Airways",
  "Trainline",
  "Deliveroo",
  "Costa Coffee",
  "Currys",
  "IKEA",
  "Nando's",
  "Shell",
];

const CATEGORIES = [
  "Meals",
  "Travel",
  "Office Supplies",
  "Lodging",
  "Software",
  "Transport",
  "Entertainment",
  "Equipment",
];

const STATUSES: ExpenseStatus[] = ["pending", "approved", "rejected"];

/** Builds a large, deterministic set of expenses for pagination testing. */
export function generateSeedExpenses(count = 120): SeedExpense[] {
  const expenses: SeedExpense[] = [];

  for (let index = 0; index < count; index += 1) {
    const day = (index % 28) + 1;
    const month = (index % 12) + 1;
    const hour = index % 24;
    const minute = (index * 7) % 60;
    const amount = Number((((index * 13) % 250) + 5 + (index % 10) / 10).toFixed(2));

    expenses.push({
      amount,
      employee_name: EMPLOYEES[index % EMPLOYEES.length],
      merchant: MERCHANTS[index % MERCHANTS.length],
      category: CATEGORIES[index % CATEGORIES.length],
      status: STATUSES[index % STATUSES.length],
      expense_date: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`,
    });
  }

  return expenses;
}
