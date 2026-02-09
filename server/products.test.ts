import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    phoneNumber: "+1234567890",
    loginMethod: "manus",
    role: "user",
    language: "fr",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

describe("Products API", () => {
  it("should create a product successfully", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.products.create({
      name: "Test Product",
      quantity: 10,
      alertThreshold: 5,
      purchasePrice: "100.00",
      salePrice: "150.00",
    });

    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
  });

  it("should list user products", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const products = await caller.products.list();

    expect(Array.isArray(products)).toBe(true);
  });

  it("should get dashboard with stock categories", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const dashboard = await caller.products.getDashboard();

    expect(dashboard).toHaveProperty("outOfStock");
    expect(dashboard).toHaveProperty("lowStock");
    expect(dashboard).toHaveProperty("available");
    expect(dashboard).toHaveProperty("totalAlerts");
    expect(Array.isArray(dashboard.outOfStock)).toBe(true);
    expect(Array.isArray(dashboard.lowStock)).toBe(true);
    expect(Array.isArray(dashboard.available)).toBe(true);
    expect(typeof dashboard.totalAlerts).toBe("number");
  });
});

describe("Stock Movements API", () => {
  it("should list stock movements", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const movements = await caller.stockMovements.list();

    expect(Array.isArray(movements)).toBe(true);
  });
});

describe("Notifications API", () => {
  it("should list notifications", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const notifications = await caller.notifications.list();

    expect(Array.isArray(notifications)).toBe(true);
  });

  it("should get unread count", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.notifications.getUnreadCount();

    expect(result).toHaveProperty("count");
    expect(typeof result.count).toBe("number");
  });
});

describe("Auth API", () => {
  it("should update user language", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.updateLanguage({ language: "en" });

    expect(result).toEqual({ success: true });
  });
});
