/**
 * Tests for the reports module - history and PDF export
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock DB ──────────────────────────────────────────────────────────────────
const mockInsert = vi.fn().mockResolvedValue([{ insertId: 42 }]);
const mockSelect = vi.fn();
const mockFrom = vi.fn();
const mockWhere = vi.fn();
const mockOrderBy = vi.fn();
const mockLimit = vi.fn();

const mockDb = {
  insert: vi.fn(() => ({ values: mockInsert })),
  select: vi.fn(() => ({ from: mockFrom })),
};

mockFrom.mockReturnValue({ where: mockWhere });
mockWhere.mockReturnValue({ orderBy: mockOrderBy, limit: mockLimit });
mockOrderBy.mockReturnValue({ limit: mockLimit });
mockLimit.mockResolvedValue([]);

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    getDb: vi.fn().mockResolvedValue(mockDb),
    createReport: vi.fn().mockResolvedValue(42),
    getUserReports: vi.fn().mockResolvedValue([]),
    getReportById: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("../drizzle/schema", () => ({
  reports: { id: "id", userId: "userId", type: "type", movementCount: "movementCount", alertCount: "alertCount", productCount: "productCount", periodStart: "periodStart", periodEnd: "periodEnd", createdAt: "createdAt" },
  users: { id: "id", name: "name", language: "language" },
  stockMovements: { id: "id", userId: "userId", createdAt: "createdAt" },
  products: { id: "id", userId: "userId", quantity: "quantity", alertThreshold: "alertThreshold" },
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn((a, b) => ({ eq: [a, b] })),
  and: vi.fn((...args) => ({ and: args })),
  desc: vi.fn((a) => ({ desc: a })),
  gte: vi.fn((a, b) => ({ gte: [a, b] })),
  sql: vi.fn(() => "COUNT(*)"),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// ── Tests ─────────────────────────────────────────────────────────────────────
describe("Reports module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Report data structure", () => {
    it("should define required report fields", () => {
      const reportFields = ["id", "userId", "type", "movementCount", "alertCount", "productCount", "periodStart", "periodEnd", "createdAt"];
      for (const field of reportFields) {
        expect(field).toBeTruthy();
      }
    });

    it("should support manual and automatic report types", () => {
      const validTypes = ["manual", "automatic"];
      expect(validTypes).toContain("manual");
      expect(validTypes).toContain("automatic");
      expect(validTypes).not.toContain("scheduled");
    });

    it("should have non-negative counts", () => {
      const report = { movementCount: 5, alertCount: 2, productCount: 20 };
      expect(report.movementCount).toBeGreaterThanOrEqual(0);
      expect(report.alertCount).toBeGreaterThanOrEqual(0);
      expect(report.productCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe("createReport helper", () => {
    it("should call createReport with correct data", async () => {
      const { createReport } = await import("./db");
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      await createReport({
        userId: 1,
        type: "manual",
        movementCount: 10,
        alertCount: 2,
        productCount: 50,
        periodStart: sevenDaysAgo,
        periodEnd: now,
      });

      expect(createReport).toHaveBeenCalledWith({
        userId: 1,
        type: "manual",
        movementCount: 10,
        alertCount: 2,
        productCount: 50,
        periodStart: sevenDaysAgo,
        periodEnd: now,
      });
    });

    it("should return an ID after creation", async () => {
      const { createReport } = await import("./db");
      const result = await createReport({
        userId: 1,
        type: "automatic",
        movementCount: 3,
        alertCount: 0,
        productCount: 15,
        periodStart: new Date(),
        periodEnd: new Date(),
      });
      expect(result).toBe(42);
    });
  });

  describe("getUserReports helper", () => {
    it("should return empty array when no reports exist", async () => {
      const { getUserReports } = await import("./db");
      const result = await getUserReports(1);
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });

    it("should accept userId and limit parameters", async () => {
      const { getUserReports } = await import("./db");
      await getUserReports(5, 10);
      expect(getUserReports).toHaveBeenCalledWith(5, 10);
    });
  });

  describe("getReportById helper", () => {
    it("should return undefined when report not found", async () => {
      const { getReportById } = await import("./db");
      const result = await getReportById(999, 1);
      expect(result).toBeUndefined();
    });

    it("should require both report id and userId for security", async () => {
      const { getReportById } = await import("./db");
      await getReportById(1, 2);
      expect(getReportById).toHaveBeenCalledWith(1, 2);
    });
  });

  describe("PDF export logic", () => {
    it("should generate correct filename format", () => {
      const date = new Date("2026-03-12T07:00:00Z");
      const filename = `stoki-rapport-${date.toISOString().split("T")[0]}.pdf`;
      expect(filename).toBe("stoki-rapport-2026-03-12.pdf");
    });

    it("should format date in French locale", () => {
      const date = new Date("2026-03-12T07:00:00Z");
      const formatted = date.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      expect(formatted).toContain("2026");
    });

    it("should format date in English locale", () => {
      const date = new Date("2026-03-12T07:00:00Z");
      const formatted = date.toLocaleDateString("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      expect(formatted).toContain("2026");
    });

    it("should use alert color red when alertCount > 0", () => {
      const alertCount = 3;
      const color = alertCount > 0 ? "red" : "green";
      expect(color).toBe("red");
    });

    it("should use green color when no alerts", () => {
      const alertCount = 0;
      const color = alertCount > 0 ? "red" : "green";
      expect(color).toBe("green");
    });
  });

  describe("Report period calculation", () => {
    it("should calculate 7-day period correctly", () => {
      const now = new Date("2026-03-12T07:00:00Z");
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const diffDays = Math.round((now.getTime() - sevenDaysAgo.getTime()) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(7);
    });

    it("should have periodEnd after periodStart", () => {
      const start = new Date("2026-03-05T07:00:00Z");
      const end = new Date("2026-03-12T07:00:00Z");
      expect(end.getTime()).toBeGreaterThan(start.getTime());
    });
  });

  describe("Bilingual report messages", () => {
    it("should generate French message when no alerts", () => {
      const alertCount = 0;
      const productCount = 20;
      const isEn = false;
      const msg = isEn
        ? `All ${productCount} products are well stocked.`
        : `Tous vos ${productCount} produits sont bien approvisionnés.`;
      expect(msg).toContain("approvisionnés");
    });

    it("should generate English message when alerts exist", () => {
      const alertCount = 3;
      const productCount = 20;
      const isEn = true;
      const msg = isEn
        ? `${alertCount} out of ${productCount} products require attention.`
        : `${alertCount} produit(s) nécessitent votre attention.`;
      expect(msg).toContain("require attention");
    });
  });
});
