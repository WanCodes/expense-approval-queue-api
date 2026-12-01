import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { closeTestPool, resetExpensesFixtures } from "./helpers";

const validCreateBody = {
  amount: 19.5,
  employee_name: "Casey Nguyen",
  merchant: "Trainline",
  category: "Travel",
  date: "2026-02-01T10:00:00.000Z",
};

describe("expenses API", () => {
  beforeEach(async () => {
    await resetExpensesFixtures();
  });

  afterAll(async () => {
    await closeTestPool();
  });

  describe("GET /health", () => {
    it("returns ok", async () => {
      const response = await request(app).get("/health");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: "ok" });
    });

    it("echoes or assigns an x-request-id", async () => {
      const response = await request(app)
        .get("/health")
        .set("x-request-id", "test-request-123");

      expect(response.status).toBe(200);
      expect(response.headers["x-request-id"]).toBe("test-request-123");
    });
  });

  describe("GET /ready", () => {
    it("returns ready when the database responds", async () => {
      const response = await request(app).get("/ready");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: "ready" });
    });
  });

  describe("GET /api/expenses", () => {
    it("returns paginated list with defaults", async () => {
      const response = await request(app).get("/api/expenses");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        page: 1,
        pageSize: 10,
        total: 5,
        totalPages: 1,
        sortBy: "date",
        sortDir: "desc",
      });
      expect(response.body.data).toHaveLength(5);
      expect(response.body.data[0].date >= response.body.data[1].date).toBe(
        true
      );
    });

    it("filters by status", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ status: "pending", pageSize: 50 });

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(3);
      expect(
        response.body.data.every(
          (expense: { status: string }) => expense.status === "pending"
        )
      ).toBe(true);
    });

    it("treats status=all as no status filter", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ status: "all", pageSize: 50 });

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(5);
    });

    it("searches employee name and merchant", async () => {
      const byEmployee = await request(app)
        .get("/api/expenses")
        .query({ search: "alex", pageSize: 50 });

      expect(byEmployee.status).toBe(200);
      expect(byEmployee.body.total).toBe(2);

      const byMerchant = await request(app)
        .get("/api/expenses")
        .query({ search: "uber", pageSize: 50 });

      expect(byMerchant.status).toBe(200);
      expect(byMerchant.body.total).toBe(1);
      expect(byMerchant.body.data[0].merchant).toBe("Uber");
    });

    it("combines status filter and search", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ status: "pending", search: "alex", pageSize: 50 });

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(2);
      expect(
        response.body.data.every(
          (expense: { status: string; employee_name: string }) =>
            expense.status === "pending" &&
            expense.employee_name.includes("Alex")
        )
      ).toBe(true);
    });

    it("sorts by amount ascending", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ sortBy: "amount", sortDir: "asc", pageSize: 50 });

      expect(response.status).toBe(200);
      const amounts = response.body.data.map(
        (expense: { amount: number }) => expense.amount
      );
      expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
    });

    it("clamps page past totalPages", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ page: 99, pageSize: 2 });

      expect(response.status).toBe(200);
      expect(response.body.total).toBe(5);
      expect(response.body.totalPages).toBe(3);
      expect(response.body.page).toBe(3);
      expect(response.body.data).toHaveLength(1);
    });

    it("caps pageSize at 100", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ pageSize: 500 });

      expect(response.status).toBe(200);
      expect(response.body.pageSize).toBe(100);
    });

    it("rejects invalid page", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ page: 0 });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/page/i);
    });

    it("rejects invalid status", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ status: "paid" });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/status/i);
    });

    it("rejects invalid sortBy and sortDir", async () => {
      const badSortBy = await request(app)
        .get("/api/expenses")
        .query({ sortBy: "currency" });
      expect(badSortBy.status).toBe(400);
      expect(badSortBy.body.error).toMatch(/sortBy/i);

      const badSortDir = await request(app)
        .get("/api/expenses")
        .query({ sortDir: "up" });
      expect(badSortDir.status).toBe(400);
      expect(badSortDir.body.error).toMatch(/sortDir/i);
    });
  });

  describe("GET /api/expenses/:id", () => {
    it("returns one expense", async () => {
      const response = await request(app).get("/api/expenses/1");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 1,
        employee_name: "Alex Rivera",
        merchant: "Uber",
        status: "pending",
      });
      expect(typeof response.body.date).toBe("string");
    });

    it("returns 404 when missing", async () => {
      const response = await request(app).get("/api/expenses/999");

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Expense not found");
    });

    it("returns 400 for invalid id", async () => {
      const response = await request(app).get("/api/expenses/abc");

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/id/i);
    });
  });

  describe("POST /api/expenses", () => {
    it("creates an expense with default pending status", async () => {
      const response = await request(app)
        .post("/api/expenses")
        .send(validCreateBody);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        amount: 19.5,
        employee_name: "Casey Nguyen",
        merchant: "Trainline",
        category: "Travel",
        status: "pending",
      });
      expect(response.body.id).toBeGreaterThan(0);
      expect(response.body.date).toBe("2026-02-01T10:00:00.000Z");
    });

    it("creates an expense with an explicit status", async () => {
      const response = await request(app)
        .post("/api/expenses")
        .send({ ...validCreateBody, status: "approved" });

      expect(response.status).toBe(201);
      expect(response.body.status).toBe("approved");
    });

    it("rejects missing required fields", async () => {
      const response = await request(app)
        .post("/api/expenses")
        .send({ amount: 10 });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeTruthy();
    });

    it("rejects negative amount", async () => {
      const response = await request(app)
        .post("/api/expenses")
        .send({ ...validCreateBody, amount: -1 });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/amount/i);
    });

    it("rejects invalid status", async () => {
      const response = await request(app)
        .post("/api/expenses")
        .send({ ...validCreateBody, status: "paid" });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/status/i);
    });

    it("rejects invalid date", async () => {
      const response = await request(app)
        .post("/api/expenses")
        .send({ ...validCreateBody, date: "not-a-date" });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/date/i);
    });
  });

  describe("PATCH /api/expenses/:id", () => {
    it("updates provided fields only", async () => {
      const response = await request(app)
        .patch("/api/expenses/1")
        .send({ merchant: "Lyft", amount: 22 });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 1,
        merchant: "Lyft",
        amount: 22,
        employee_name: "Alex Rivera",
        status: "pending",
      });
    });

    it("returns 404 when missing", async () => {
      const response = await request(app)
        .patch("/api/expenses/999")
        .send({ merchant: "Lyft" });

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Expense not found");
    });

    it("rejects empty update body", async () => {
      const response = await request(app).patch("/api/expenses/1").send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/No valid fields/i);
    });

    it("rejects invalid amount", async () => {
      const response = await request(app)
        .patch("/api/expenses/1")
        .send({ amount: -5 });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/amount/i);
    });
  });

  describe("PATCH /api/expenses/:id/approve|reject", () => {
    it("approves a pending expense", async () => {
      const response = await request(app).patch("/api/expenses/1/approve");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 1,
        status: "approved",
      });
    });

    it("rejects a pending expense", async () => {
      const response = await request(app).patch("/api/expenses/4/reject");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 4,
        status: "rejected",
      });
    });

    it("returns 409 when approving an already decided expense", async () => {
      const response = await request(app).patch("/api/expenses/2/approve");

      expect(response.status).toBe(409);
      expect(response.body.error).toBe("Expense is already approved");
    });

    it("returns 409 when rejecting an already decided expense", async () => {
      const response = await request(app).patch("/api/expenses/3/reject");

      expect(response.status).toBe(409);
      expect(response.body.error).toBe("Expense is already rejected");
    });

    it("returns 404 for a missing expense", async () => {
      const response = await request(app).patch("/api/expenses/999/approve");

      expect(response.status).toBe(404);
      expect(response.body.error).toBe("Expense not found");
    });
  });
});
