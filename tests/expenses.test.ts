import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { closeTestPool, resetExpensesFixtures } from "./helpers";

describe("expenses API", () => {
  beforeEach(async () => {
    await resetExpensesFixtures();
  });

  afterAll(async () => {
    await closeTestPool();
  });

  describe("GET /api/expenses", () => {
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

    it("rejects invalid page", async () => {
      const response = await request(app)
        .get("/api/expenses")
        .query({ page: 0 });

      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/page/i);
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
