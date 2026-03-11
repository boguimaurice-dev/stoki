import { describe, expect, it } from "vitest";

// ─── Logic helpers (pure functions mirroring the frontend/backend logic) ──────

function computeDiff(originalQty: number, newQty: number): number {
  return newQty - originalQty;
}

function getMovementType(diff: number): "IN" | "OUT" | null {
  if (diff > 0) return "IN";
  if (diff < 0) return "OUT";
  return null;
}

function clampQty(qty: number): number {
  return Math.max(0, qty);
}

function isModified(originalQty: number, currentQty: number): boolean {
  return originalQty !== currentQty;
}

function filterModifiedRows(
  rows: Array<{ id: number; originalQty: number; currentQty: number; isDirty: boolean }>
) {
  return rows.filter((r) => r.isDirty);
}

function buildBatchUpdates(
  rows: Array<{ id: number; originalQty: number; currentQty: number; isDirty: boolean }>
) {
  return rows
    .filter((r) => r.isDirty)
    .map((r) => ({
      id: r.id,
      newQuantity: r.currentQty,
      previousQuantity: r.originalQty,
    }));
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Quick Inventory - Quantity Diff Calculation", () => {
  it("should compute positive diff for stock increase", () => {
    expect(computeDiff(10, 25)).toBe(15);
  });

  it("should compute negative diff for stock decrease", () => {
    expect(computeDiff(20, 8)).toBe(-12);
  });

  it("should compute zero diff when quantity unchanged", () => {
    expect(computeDiff(15, 15)).toBe(0);
  });
});

describe("Quick Inventory - Movement Type Detection", () => {
  it("should return IN for positive diff", () => {
    expect(getMovementType(10)).toBe("IN");
  });

  it("should return OUT for negative diff", () => {
    expect(getMovementType(-5)).toBe("OUT");
  });

  it("should return null for zero diff", () => {
    expect(getMovementType(0)).toBeNull();
  });
});

describe("Quick Inventory - Quantity Clamping", () => {
  it("should clamp negative values to 0", () => {
    expect(clampQty(-5)).toBe(0);
    expect(clampQty(-100)).toBe(0);
  });

  it("should keep positive values unchanged", () => {
    expect(clampQty(50)).toBe(50);
    expect(clampQty(0)).toBe(0);
  });
});

describe("Quick Inventory - Dirty State Detection", () => {
  it("should mark row as modified when quantity changes", () => {
    expect(isModified(10, 15)).toBe(true);
    expect(isModified(10, 5)).toBe(true);
  });

  it("should not mark row as modified when quantity is same", () => {
    expect(isModified(10, 10)).toBe(false);
  });
});

describe("Quick Inventory - Batch Update Builder", () => {
  const rows = [
    { id: 1, originalQty: 10, currentQty: 25, isDirty: true },
    { id: 2, originalQty: 5, currentQty: 5, isDirty: false },
    { id: 3, originalQty: 20, currentQty: 0, isDirty: true },
  ];

  it("should only include dirty rows in batch updates", () => {
    const updates = buildBatchUpdates(rows);
    expect(updates).toHaveLength(2);
    expect(updates.map((u) => u.id)).toEqual([1, 3]);
  });

  it("should include correct newQuantity and previousQuantity", () => {
    const updates = buildBatchUpdates(rows);
    expect(updates[0]).toEqual({ id: 1, newQuantity: 25, previousQuantity: 10 });
    expect(updates[1]).toEqual({ id: 3, newQuantity: 0, previousQuantity: 20 });
  });

  it("should return empty array when no rows are modified", () => {
    const cleanRows = rows.map((r) => ({ ...r, isDirty: false }));
    expect(buildBatchUpdates(cleanRows)).toHaveLength(0);
  });
});

describe("Quick Inventory - Filter Modified Rows", () => {
  const rows = [
    { id: 1, originalQty: 10, currentQty: 20, isDirty: true },
    { id: 2, originalQty: 5, currentQty: 5, isDirty: false },
    { id: 3, originalQty: 15, currentQty: 3, isDirty: true },
  ];

  it("should return only modified rows", () => {
    const modified = filterModifiedRows(rows);
    expect(modified).toHaveLength(2);
    expect(modified.map((r) => r.id)).toEqual([1, 3]);
  });

  it("should return empty array when nothing is modified", () => {
    const clean = rows.map((r) => ({ ...r, isDirty: false }));
    expect(filterModifiedRows(clean)).toHaveLength(0);
  });
});
