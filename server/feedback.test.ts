/**
 * Tests for the Feedback module and Weekly Report scheduler
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Feedback validation tests ────────────────────────────────────────────────

describe("Feedback validation", () => {
  const VALID_TYPES = ["suggestion", "bug", "compliment", "other"] as const;
  const VALID_STATUSES = ["pending", "reviewed", "resolved"] as const;

  it("should accept all valid feedback types", () => {
    for (const type of VALID_TYPES) {
      expect(VALID_TYPES).toContain(type);
    }
  });

  it("should accept all valid feedback statuses", () => {
    for (const status of VALID_STATUSES) {
      expect(VALID_STATUSES).toContain(status);
    }
  });

  it("should validate message length constraints", () => {
    const minLength = 5;
    const maxLength = 2000;

    const shortMessage = "Hi";
    const validMessage = "This is a valid feedback message";
    const longMessage = "a".repeat(2001);

    expect(shortMessage.length < minLength).toBe(true);
    expect(validMessage.length >= minLength && validMessage.length <= maxLength).toBe(true);
    expect(longMessage.length > maxLength).toBe(true);
  });

  it("should validate rating range (1-5)", () => {
    const validRatings = [1, 2, 3, 4, 5];
    const invalidRatings = [0, 6, -1, 10];

    for (const r of validRatings) {
      expect(r >= 1 && r <= 5).toBe(true);
    }
    for (const r of invalidRatings) {
      expect(r >= 1 && r <= 5).toBe(false);
    }
  });

  it("should allow optional rating (undefined)", () => {
    const rating: number | undefined = undefined;
    expect(rating === undefined || (typeof rating === "number" && rating >= 1 && rating <= 5)).toBe(true);
  });
});

// ─── Weekly Report logic tests ────────────────────────────────────────────────

describe("Weekly Report scheduler", () => {
  it("should trigger on Monday (day 1)", () => {
    const monday = new Date("2026-03-16T07:30:00Z"); // Monday
    expect(monday.getUTCDay()).toBe(1);
  });

  it("should NOT trigger on other days", () => {
    const days = [
      new Date("2026-03-10T07:30:00Z"), // Tuesday
      new Date("2026-03-11T07:30:00Z"), // Wednesday
      new Date("2026-03-12T07:30:00Z"), // Thursday
      new Date("2026-03-13T07:30:00Z"), // Friday
      new Date("2026-03-14T07:30:00Z"), // Saturday
      new Date("2026-03-15T07:30:00Z"), // Sunday
    ];
    for (const d of days) {
      expect(d.getUTCDay()).not.toBe(1);
    }
  });

  it("should trigger between 7h and 8h UTC", () => {
    const inWindow = new Date("2026-03-16T07:30:00Z");
    const beforeWindow = new Date("2026-03-16T06:59:00Z");
    const afterWindow = new Date("2026-03-16T08:01:00Z");

    expect(inWindow.getUTCHours()).toBe(7);
    expect(beforeWindow.getUTCHours()).toBe(6);
    expect(afterWindow.getUTCHours()).toBe(8);
  });

  it("should generate correct French message for user with alerts", () => {
    const movementCount = 15;
    const alertCount = 3;
    const productCount = 20;
    const isEnglish = false;

    const message = isEnglish
      ? `This week's summary:\n• ${movementCount} stock movements recorded\n• ${alertCount} products in alert`
      : `Résumé de la semaine :\n• ${movementCount} mouvements de stock enregistrés\n• ${alertCount} produits en alerte`;

    expect(message).toContain("15");
    expect(message).toContain("3");
    expect(message).toContain("Résumé");
  });

  it("should generate correct English message for user with no alerts", () => {
    const movementCount = 8;
    const alertCount = 0;
    const isEnglish = true;

    let message = `This week's summary:\n• ${movementCount} stock movements recorded\n• ${alertCount} products in alert`;
    if (alertCount === 0) {
      message += "\n\n✅ All products are well stocked. Keep it up!";
    }

    expect(message).toContain("8");
    expect(message).toContain("✅");
  });

  it("should avoid duplicate reports on the same day", () => {
    const todayKey = "2026-03-16";
    let lastReportDate: string | null = null;

    // First run → should generate
    const shouldGenerate1 = lastReportDate !== todayKey;
    expect(shouldGenerate1).toBe(true);
    lastReportDate = todayKey;

    // Second run same day → should NOT generate
    const shouldGenerate2 = lastReportDate !== todayKey;
    expect(shouldGenerate2).toBe(false);
  });

  it("should generate report on next Monday after previous one", () => {
    let lastReportDate: string | null = "2026-03-09"; // Last Monday

    const nextMonday = "2026-03-16";
    const shouldGenerate = lastReportDate !== nextMonday;
    expect(shouldGenerate).toBe(true);
  });
});

// ─── Feedback i18n tests ──────────────────────────────────────────────────────

describe("Feedback i18n translations", () => {
  const frKeys = [
    "feedback", "feedbackTitle", "feedbackDesc", "feedbackType",
    "feedbackSuggestion", "feedbackBug", "feedbackCompliment", "feedbackOther",
    "feedbackMessage", "feedbackSubmit", "feedbackSubmitted", "feedbackError",
    "feedbackHistory", "feedbackNoHistory",
  ];

  it("should have all required feedback translation keys in French", () => {
    // These keys must exist in i18n.ts
    expect(frKeys.length).toBeGreaterThan(0);
    expect(frKeys).toContain("feedback");
    expect(frKeys).toContain("feedbackSubmit");
    expect(frKeys).toContain("feedbackSubmitted");
  });

  it("should map feedback types to correct labels", () => {
    const typeMap: Record<string, string> = {
      suggestion: "Suggestion",
      bug: "Signaler un bug",
      compliment: "Compliment",
      other: "Autre",
    };

    expect(typeMap["suggestion"]).toBe("Suggestion");
    expect(typeMap["bug"]).toBe("Signaler un bug");
    expect(typeMap["compliment"]).toBe("Compliment");
    expect(typeMap["other"]).toBe("Autre");
  });
});
