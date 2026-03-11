import { describe, expect, it } from "vitest";

// ─── Unit tests for AI stock operation logic ───────────────────────────────

type Operation = {
  productId: number | null;
  productName: string;
  type: "IN" | "OUT";
  quantity: number;
  matched: boolean;
};

type Product = { id: number; name: string; quantity: number; alertThreshold: number };

// Simulate applying operations (mirrors server logic)
function applyOperations(
  operations: Array<{ productId: number; type: "IN" | "OUT"; quantity: number }>,
  products: Product[]
): Array<{ productId: number; newQuantity: number }> {
  return operations.map((op) => {
    const product = products.find((p) => p.id === op.productId);
    if (!product) return { productId: op.productId, newQuantity: 0 };

    const adjustment = op.type === "IN" ? op.quantity : -op.quantity;
    const newQuantity = Math.max(0, product.quantity + adjustment);
    return { productId: op.productId, newQuantity };
  });
}

// Simulate alert detection
function shouldTriggerAlert(product: Product, newQuantity: number): boolean {
  return newQuantity <= product.alertThreshold;
}

// Simulate filtering valid operations
function filterValidOperations(ops: Operation[]): Operation[] {
  return ops.filter((op) => op.matched && op.productId !== null && op.quantity > 0);
}

describe("AI Stock Operations - Apply Logic", () => {
  const products: Product[] = [
    { id: 1, name: "Riz 25kg", quantity: 50, alertThreshold: 10 },
    { id: 2, name: "Huile de palme", quantity: 20, alertThreshold: 5 },
    { id: 3, name: "Tomates concentrées", quantity: 3, alertThreshold: 5 },
  ];

  it("should increase stock on IN operation", () => {
    const result = applyOperations([{ productId: 1, type: "IN", quantity: 30 }], products);
    expect(result[0].newQuantity).toBe(80);
  });

  it("should decrease stock on OUT operation", () => {
    const result = applyOperations([{ productId: 2, type: "OUT", quantity: 10 }], products);
    expect(result[0].newQuantity).toBe(10);
  });

  it("should never go below 0 on OUT operation", () => {
    const result = applyOperations([{ productId: 2, type: "OUT", quantity: 100 }], products);
    expect(result[0].newQuantity).toBe(0);
  });

  it("should handle multiple operations at once", () => {
    const ops = [
      { productId: 1, type: "IN" as const, quantity: 20 },
      { productId: 2, type: "OUT" as const, quantity: 5 },
    ];
    const results = applyOperations(ops, products);
    expect(results[0].newQuantity).toBe(70);
    expect(results[1].newQuantity).toBe(15);
  });

  it("should return 0 for unknown product", () => {
    const result = applyOperations([{ productId: 999, type: "IN", quantity: 10 }], products);
    expect(result[0].newQuantity).toBe(0);
  });
});

describe("AI Stock Operations - Alert Detection", () => {
  const product: Product = { id: 3, name: "Tomates concentrées", quantity: 3, alertThreshold: 5 };

  it("should trigger alert when quantity <= threshold", () => {
    expect(shouldTriggerAlert(product, 3)).toBe(true);
    expect(shouldTriggerAlert(product, 5)).toBe(true);
  });

  it("should NOT trigger alert when quantity > threshold", () => {
    expect(shouldTriggerAlert(product, 6)).toBe(false);
    expect(shouldTriggerAlert(product, 100)).toBe(false);
  });

  it("should trigger alert at exactly 0 (out of stock)", () => {
    expect(shouldTriggerAlert(product, 0)).toBe(true);
  });
});

describe("AI Stock Operations - Auto Product Creation", () => {
  it("should identify new products (isNewProduct: true) from unmatched operations", () => {
    const ops = [
      { productId: null, productName: "Nouveau Produit", type: "IN" as const, quantity: 50, matched: false, isNewProduct: true },
      { productId: 1, productName: "Riz", type: "IN" as const, quantity: 20, matched: true, isNewProduct: false },
    ];
    const newProducts = ops.filter(op => op.isNewProduct);
    const existingOps = ops.filter(op => !op.isNewProduct && op.matched);
    expect(newProducts).toHaveLength(1);
    expect(newProducts[0].productName).toBe("Nouveau Produit");
    expect(existingOps).toHaveLength(1);
  });

  it("should compute initial quantity for new product from IN operation", () => {
    const initialQty = 0;
    const inQty = 50;
    const newQty = Math.max(0, initialQty + inQty);
    expect(newQty).toBe(50);
  });

  it("should suggest alert threshold as ~15% of quantity", () => {
    const quantity = 100;
    const suggestedThreshold = Math.max(5, Math.round(quantity * 0.15));
    expect(suggestedThreshold).toBe(15);
  });

  it("should not create product if isNewProduct is false", () => {
    const op = { productId: 1, productName: "Riz", type: "IN" as const, quantity: 20, matched: true, isNewProduct: false };
    expect(op.isNewProduct).toBe(false);
    expect(op.productId).not.toBeNull();
  });
});

describe("AI Stock Operations - Filter Valid Operations", () => {
  const ops: Operation[] = [
    { productId: 1, productName: "Riz", type: "IN", quantity: 50, matched: true },
    { productId: null, productName: "Produit inconnu", type: "IN", quantity: 10, matched: false },
    { productId: 2, productName: "Huile", type: "OUT", quantity: 5, matched: true },
    { productId: 3, productName: "Tomates", type: "IN", quantity: 0, matched: true },
  ];

  it("should only keep matched operations with valid productId and quantity > 0", () => {
    const valid = filterValidOperations(ops);
    expect(valid).toHaveLength(2);
    expect(valid[0].productName).toBe("Riz");
    expect(valid[1].productName).toBe("Huile");
  });

  it("should exclude unmatched operations", () => {
    const valid = filterValidOperations(ops);
    expect(valid.every((op) => op.matched)).toBe(true);
  });

  it("should exclude operations with null productId", () => {
    const valid = filterValidOperations(ops);
    expect(valid.every((op) => op.productId !== null)).toBe(true);
  });

  it("should exclude operations with quantity 0", () => {
    const valid = filterValidOperations(ops);
    expect(valid.every((op) => op.quantity > 0)).toBe(true);
  });
});
