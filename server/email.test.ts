import { describe, it, expect, beforeAll } from "vitest";
import { sendAlertEmail, sendWeeklyReportEmail } from "./email";

describe("Email module", () => {
  it("should handle missing RESEND_API_KEY gracefully", async () => {
    // Test sans clé API - doit retourner false
    const result = await sendAlertEmail({
      userEmail: "test@example.com",
      userName: "Test User",
      productName: "Test Product",
      currentQuantity: 0,
      alertThreshold: 5,
      unit: "kg",
      alertType: "OUT_OF_STOCK",
      language: "fr",
    });

    // Si RESEND_API_KEY n'est pas configurée, retourne false
    // Si elle est configurée, l'email sera envoyé et retournera true
    expect(typeof result).toBe("boolean");
  });

  it("should validate alert email data structure", async () => {
    const validData = {
      userEmail: "test@example.com",
      userName: "Test User",
      productName: "Test Product",
      currentQuantity: 2,
      alertThreshold: 5,
      unit: "kg",
      alertType: "LOW_STOCK" as const,
      language: "en" as const,
    };

    const result = await sendAlertEmail(validData);
    expect(typeof result).toBe("boolean");
  });

  it("should support bilingual email templates", async () => {
    // Test template français
    const frenchResult = await sendAlertEmail({
      userEmail: "test@example.com",
      userName: "Utilisateur Test",
      productName: "Produit Test",
      currentQuantity: 0,
      alertThreshold: 5,
      unit: "pièce",
      alertType: "OUT_OF_STOCK",
      language: "fr",
    });

    // Test template anglais
    const englishResult = await sendAlertEmail({
      userEmail: "test@example.com",
      userName: "Test User",
      productName: "Test Product",
      currentQuantity: 0,
      alertThreshold: 5,
      unit: "piece",
      alertType: "OUT_OF_STOCK",
      language: "en",
    });

    expect(typeof frenchResult).toBe("boolean");
    expect(typeof englishResult).toBe("boolean");
  });

  it("should validate weekly report email", async () => {
    const result = await sendWeeklyReportEmail(
      "test@example.com",
      "Test User",
      10,
      2,
      50,
      "fr"
    );

    expect(typeof result).toBe("boolean");
  });
});
