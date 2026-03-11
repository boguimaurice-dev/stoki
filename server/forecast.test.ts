import { describe, expect, it } from "vitest";

/**
 * Tests unitaires pour la logique de prévision de rupture.
 * On teste la logique pure de calcul (sans base de données).
 */

// ─── Logique pure extraite de getProductForecasts ────────────────────────────

function computeForecast(
  currentQuantity: number,
  totalOutLast30Days: number
): { daysRemaining: number | null; dailyRate: number } {
  const dailyRate = totalOutLast30Days / 30;

  let daysRemaining: number | null = null;
  if (dailyRate > 0 && currentQuantity > 0) {
    daysRemaining = Math.floor(currentQuantity / dailyRate);
  } else if (currentQuantity === 0) {
    daysRemaining = 0;
  }

  return { daysRemaining, dailyRate };
}

// ─── Tests de prévision ───────────────────────────────────────────────────────

describe("computeForecast", () => {
  it("retourne 0 jours si le stock est épuisé", () => {
    const { daysRemaining } = computeForecast(0, 60);
    expect(daysRemaining).toBe(0);
  });

  it("retourne null si aucune consommation sur 30 jours", () => {
    const { daysRemaining } = computeForecast(100, 0);
    expect(daysRemaining).toBeNull();
  });

  it("calcule correctement les jours restants avec consommation régulière", () => {
    // 60 unités sorties en 30 jours = 2/jour ; stock = 20 → 10 jours
    const { daysRemaining, dailyRate } = computeForecast(20, 60);
    expect(dailyRate).toBeCloseTo(2);
    expect(daysRemaining).toBe(10);
  });

  it("arrondit à l'inférieur les jours fractionnaires", () => {
    // 45 unités en 30 jours = 1.5/jour ; stock = 10 → floor(6.67) = 6 jours
    const { daysRemaining } = computeForecast(10, 45);
    expect(daysRemaining).toBe(6);
  });

  it("détecte une urgence quand daysRemaining <= 3", () => {
    const { daysRemaining } = computeForecast(3, 90); // 3/jour → 1 jour
    expect(daysRemaining).not.toBeNull();
    expect(daysRemaining!).toBeLessThanOrEqual(3);
  });

  it("retourne null si stock > 0 mais aucune sortie", () => {
    const { daysRemaining } = computeForecast(50, 0);
    expect(daysRemaining).toBeNull();
  });

  it("gère un stock très élevé avec faible consommation", () => {
    // 3 unités en 30 jours = 0.1/jour ; stock = 1000 → 10000 jours
    const { daysRemaining } = computeForecast(1000, 3);
    expect(daysRemaining).toBe(10000);
  });
});

// ─── Tests de classification du badge prévision ──────────────────────────────

function classifyForecast(daysRemaining: number | null, dailyRate: number): "exhausted" | "urgent" | "soon" | "ok" | "no_data" {
  if (dailyRate === 0 || daysRemaining === null) return "no_data";
  if (daysRemaining === 0) return "exhausted";
  if (daysRemaining <= 3) return "urgent";
  if (daysRemaining <= 7) return "soon";
  return "ok";
}

describe("classifyForecast", () => {
  it("retourne 'no_data' si pas de consommation", () => {
    expect(classifyForecast(null, 0)).toBe("no_data");
  });

  it("retourne 'exhausted' si stock = 0", () => {
    expect(classifyForecast(0, 2)).toBe("exhausted");
  });

  it("retourne 'urgent' pour 1 à 3 jours", () => {
    expect(classifyForecast(1, 2)).toBe("urgent");
    expect(classifyForecast(3, 2)).toBe("urgent");
  });

  it("retourne 'soon' pour 4 à 7 jours", () => {
    expect(classifyForecast(4, 2)).toBe("soon");
    expect(classifyForecast(7, 2)).toBe("soon");
  });

  it("retourne 'ok' pour plus de 7 jours", () => {
    expect(classifyForecast(8, 2)).toBe("ok");
    expect(classifyForecast(100, 2)).toBe("ok");
  });
});

// ─── Tests de génération des données Excel ────────────────────────────────────

type ProductRow = {
  name: string;
  quantity: number;
  unit: string;
  alertThreshold: number;
  purchasePrice: string | null;
  salePrice: string | null;
};

function buildExcelRow(p: ProductRow) {
  return {
    "Nom du produit": p.name,
    "Quantité": p.quantity,
    "Unité": p.unit || "pièce",
    "Seuil d'alerte": p.alertThreshold,
    "Prix d'achat (FCFA)": p.purchasePrice ? Number(p.purchasePrice) : "",
    "Prix de vente (FCFA)": p.salePrice ? Number(p.salePrice) : "",
    "Statut": p.quantity === 0 ? "En Rupture" : p.quantity <= p.alertThreshold ? "Bientôt Fini" : "Disponible",
  };
}

describe("buildExcelRow", () => {
  it("génère une ligne correcte pour un produit disponible", () => {
    const row = buildExcelRow({
      name: "Riz 25kg",
      quantity: 50,
      unit: "sac",
      alertThreshold: 5,
      purchasePrice: "15000",
      salePrice: "18000",
    });
    expect(row["Nom du produit"]).toBe("Riz 25kg");
    expect(row["Quantité"]).toBe(50);
    expect(row["Unité"]).toBe("sac");
    expect(row["Prix d'achat (FCFA)"]).toBe(15000);
    expect(row["Statut"]).toBe("Disponible");
  });

  it("marque 'En Rupture' si quantité = 0", () => {
    const row = buildExcelRow({
      name: "Huile",
      quantity: 0,
      unit: "L",
      alertThreshold: 3,
      purchasePrice: null,
      salePrice: null,
    });
    expect(row["Statut"]).toBe("En Rupture");
    expect(row["Prix d'achat (FCFA)"]).toBe("");
  });

  it("marque 'Bientôt Fini' si quantité <= seuil", () => {
    const row = buildExcelRow({
      name: "Sucre",
      quantity: 3,
      unit: "kg",
      alertThreshold: 5,
      purchasePrice: null,
      salePrice: null,
    });
    expect(row["Statut"]).toBe("Bientôt Fini");
  });

  it("utilise 'pièce' comme unité par défaut si unité vide", () => {
    const row = buildExcelRow({
      name: "Savon",
      quantity: 10,
      unit: "",
      alertThreshold: 2,
      purchasePrice: null,
      salePrice: null,
    });
    expect(row["Unité"]).toBe("pièce");
  });
});
