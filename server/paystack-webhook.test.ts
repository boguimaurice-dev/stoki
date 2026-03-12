import { describe, it, expect } from "vitest";
import { createHmac } from "crypto";

// ─── Helpers extraits pour les tests ───────────────────────────────────────

function verifyPaystackSignature(body: string, signature: string, secretKey: string): boolean {
  const hash = createHmac("sha512", secretKey).update(body).digest("hex");
  return hash === signature;
}

function computeEndDate(plan: string, from?: Date): Date {
  const PLAN_DURATIONS: Record<string, number> = {
    monthly: 1,
    quarterly: 3,
    trial: 0,
  };
  const months = PLAN_DURATIONS[plan] ?? 1;
  const end = from ? new Date(from) : new Date();
  end.setMonth(end.getMonth() + months);
  return end;
}

function extractPlan(data: Record<string, unknown>): "monthly" | "quarterly" | "trial" {
  const meta = data.metadata as Record<string, unknown> | undefined;
  const planFromMeta = meta?.plan as string | undefined;
  const planCode = (data.plan as Record<string, unknown> | undefined)?.plan_code as string | undefined;
  if (planFromMeta === "quarterly" || planCode?.includes("quarterly")) return "quarterly";
  if (planFromMeta === "monthly" || planCode?.includes("monthly")) return "monthly";
  return "monthly";
}

// ─── Tests ─────────────────────────────────────────────────────────────────

describe("Paystack Webhook - verifyPaystackSignature", () => {
  it("retourne true pour une signature valide", () => {
    const secretKey = "sk_test_secret123";
    const body = JSON.stringify({ event: "charge.success", data: {} });
    const validSig = createHmac("sha512", secretKey).update(body).digest("hex");
    expect(verifyPaystackSignature(body, validSig, secretKey)).toBe(true);
  });

  it("retourne false pour une signature invalide", () => {
    const secretKey = "sk_test_secret123";
    const body = JSON.stringify({ event: "charge.success", data: {} });
    expect(verifyPaystackSignature(body, "invalide", secretKey)).toBe(false);
  });

  it("retourne false si la signature est vide", () => {
    const secretKey = "sk_test_secret123";
    const body = JSON.stringify({ event: "charge.success" });
    expect(verifyPaystackSignature(body, "", secretKey)).toBe(false);
  });

  it("est sensible au contenu du body", () => {
    const secretKey = "sk_test_secret123";
    const body1 = JSON.stringify({ event: "charge.success" });
    const body2 = JSON.stringify({ event: "charge.failed" });
    const sig1 = createHmac("sha512", secretKey).update(body1).digest("hex");
    expect(verifyPaystackSignature(body2, sig1, secretKey)).toBe(false);
  });
});

describe("Paystack Webhook - computeEndDate", () => {
  const base = new Date("2026-01-15T00:00:00.000Z");

  it("calcule +1 mois pour le plan mensuel", () => {
    const end = computeEndDate("monthly", base);
    expect(end.getMonth()).toBe(1); // février (0-indexed)
  });

  it("calcule +3 mois pour le plan trimestriel", () => {
    const end = computeEndDate("quarterly", base);
    expect(end.getMonth()).toBe(3); // avril (0-indexed)
  });

  it("calcule +1 mois par défaut pour un plan inconnu", () => {
    const end = computeEndDate("unknown", base);
    expect(end.getMonth()).toBe(1);
  });
});

describe("Paystack Webhook - extractPlan", () => {
  it("extrait le plan mensuel depuis les métadonnées", () => {
    expect(extractPlan({ metadata: { plan: "monthly" } })).toBe("monthly");
  });

  it("extrait le plan trimestriel depuis les métadonnées", () => {
    expect(extractPlan({ metadata: { plan: "quarterly" } })).toBe("quarterly");
  });

  it("extrait le plan depuis le plan_code", () => {
    expect(extractPlan({ plan: { plan_code: "PLN_quarterly_abc" } })).toBe("quarterly");
  });

  it("retourne monthly par défaut si aucun plan détecté", () => {
    expect(extractPlan({})).toBe("monthly");
  });

  it("retourne quarterly si plan_code contient quarterly, même si metadata est monthly", () => {
    // La condition quarterly est vérifiée en premier (priorité la plus haute)
    expect(extractPlan({
      metadata: { plan: "monthly" },
      plan: { plan_code: "PLN_quarterly_abc" },
    })).toBe("quarterly"); // quarterly détecté en premier car vérifié avant monthly
  });
});
