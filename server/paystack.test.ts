import { describe, it, expect } from "vitest";

describe("Paystack configuration", () => {
  it("PAYSTACK_SECRET_KEY is set in environment", () => {
    const key = process.env.PAYSTACK_SECRET_KEY;
    expect(key).toBeDefined();
    expect(typeof key).toBe("string");
    expect(key!.length).toBeGreaterThan(10);
  });

  it("PAYSTACK_SECRET_KEY starts with sk_test_ or sk_live_", () => {
    const key = process.env.PAYSTACK_SECRET_KEY || "";
    const isValid = key.startsWith("sk_test_") || key.startsWith("sk_live_");
    expect(isValid).toBe(true);
  });

  it("can call Paystack API to verify key validity", async () => {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key || key === "placeholder") {
      console.warn("Skipping Paystack API test: key not configured");
      return;
    }
    const response = await fetch("https://api.paystack.co/bank", {
      headers: { Authorization: `Bearer ${key}` },
    });
    // 200 = valid key, 401 = invalid key
    expect(response.status).not.toBe(401);
  });
});
