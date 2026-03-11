import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { aiRouter } from "./routers/ai";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    updateLanguage: protectedProcedure
      .input(z.object({ language: z.enum(["fr", "en"]) }))
      .mutation(async ({ ctx, input }) => {
        await db.upsertUser({
          openId: ctx.user.openId,
          language: input.language,
        });
        return { success: true };
      }),
  }),

  products: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.getUserProducts(ctx.user.id);
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const product = await db.getProductById(input.id, ctx.user.id);
        if (!product) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });
        }
        return product;
      }),

    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        quantity: z.number().int().min(0).default(0),
        alertThreshold: z.number().int().min(0).default(5),
        unit: z.string().max(50).default("pièce"),
        purchasePrice: z.string().optional(),
        salePrice: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { purchasePrice, salePrice, ...rest } = input;
        const productId = await db.createProduct({
          userId: ctx.user.id,
          ...rest,
          purchasePrice: purchasePrice && purchasePrice.trim() !== "" ? purchasePrice : null,
          salePrice: salePrice && salePrice.trim() !== "" ? salePrice : null,
        });

        // Create initial stock movement if quantity > 0
        if (input.quantity > 0) {
          await db.createStockMovement({
            productId,
            userId: ctx.user.id,
            type: "IN",
            quantity: input.quantity,
            reason: "Initial stock",
          });
        }

        return { id: productId };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        quantity: z.number().int().min(0).optional(),
        alertThreshold: z.number().int().min(0).optional(),
        unit: z.string().max(50).optional(),
        purchasePrice: z.string().optional(),
        salePrice: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, purchasePrice, salePrice, ...rest } = input;
        // Convertir les prix vides en null pour le type decimal de MySQL
        const updates = {
          ...rest,
          purchasePrice: purchasePrice && purchasePrice.trim() !== "" ? purchasePrice : null,
          salePrice: salePrice && salePrice.trim() !== "" ? salePrice : null,
        };
        await db.updateProduct(id, ctx.user.id, updates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await db.deleteProduct(input.id, ctx.user.id);
        return { success: true };
      }),

    adjustStock: protectedProcedure
      .input(z.object({
        id: z.number(),
        adjustment: z.number().int(),
        reason: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const product = await db.getProductById(input.id, ctx.user.id);
        if (!product) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });
        }

        const newQuantity = Math.max(0, product.quantity + input.adjustment);
        await db.updateProduct(input.id, ctx.user.id, { quantity: newQuantity });

        // Record stock movement
        await db.createStockMovement({
          productId: input.id,
          userId: ctx.user.id,
          type: input.adjustment > 0 ? "IN" : "OUT",
          quantity: Math.abs(input.adjustment),
          reason: input.reason,
        });

        // Check if alert should be created
        if (newQuantity <= product.alertThreshold) {
          const type = newQuantity === 0 ? "OUT_OF_STOCK" : "LOW_STOCK";
          const message = newQuantity === 0
            ? `Le produit "${product.name}" est en rupture de stock`
            : `Le stock de "${product.name}" est bas (${newQuantity} restants)`;

          await db.createNotification({
            userId: ctx.user.id,
            productId: input.id,
            type,
            message,
            isRead: 0,
          });
        }

        return { success: true, newQuantity };
      }),

    batchUpdateQuantities: protectedProcedure
      .input(z.object({
        updates: z.array(z.object({
          id: z.number().int().positive(),
          newQuantity: z.number().int().min(0),
          previousQuantity: z.number().int().min(0),
        })),
        note: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const results: Array<{ id: number; name: string; previousQty: number; newQty: number; success: boolean }> = [];

        for (const update of input.updates) {
          const product = await db.getProductById(update.id, ctx.user.id);
          if (!product) continue;

          await db.updateProduct(update.id, ctx.user.id, { quantity: update.newQuantity });

          const diff = update.newQuantity - update.previousQuantity;
          if (diff !== 0) {
            await db.createStockMovement({
              productId: update.id,
              userId: ctx.user.id,
              type: diff > 0 ? "IN" : "OUT",
              quantity: Math.abs(diff),
              reason: input.note || "Inventaire rapide",
            });
          }

          // Auto-alert if stock is now low
          if (update.newQuantity <= product.alertThreshold) {
            const alertType = update.newQuantity === 0 ? "OUT_OF_STOCK" : "LOW_STOCK";
            const message = update.newQuantity === 0
              ? `Le produit "${product.name}" est en rupture de stock`
              : `Le stock de "${product.name}" est bas (${update.newQuantity} restants)`;
            await db.createNotification({
              userId: ctx.user.id,
              productId: update.id,
              type: alertType,
              message,
              isRead: 0,
            });
          }

          results.push({
            id: update.id,
            name: product.name,
            previousQty: update.previousQuantity,
            newQty: update.newQuantity,
            success: true,
          });
        }

        return { results, updatedCount: results.length };
      }),

    getDashboard: protectedProcedure.query(async ({ ctx }) => {
      const allProducts = await db.getUserProducts(ctx.user.id);

      const outOfStock = allProducts.filter(p => p.quantity === 0);
      const lowStock = allProducts.filter(p => p.quantity > 0 && p.quantity <= p.alertThreshold);
      const available = allProducts.filter(p => p.quantity > p.alertThreshold);

      return {
        outOfStock,
        lowStock,
        available,
        totalAlerts: outOfStock.length + lowStock.length,
      };
    }),

    getForecast: protectedProcedure.query(async ({ ctx }) => {
      return db.getProductForecasts(ctx.user.id);
    }),
  }),

  ai: aiRouter,

  stockMovements: router({
    list: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(100).default(50) }).optional())
      .query(async ({ ctx, input }) => {
        return db.getUserStockMovements(ctx.user.id, input?.limit);
      }),
  }),

  notifications: router({
    list: protectedProcedure
      .input(z.object({ unreadOnly: z.boolean().default(false) }).optional())
      .query(async ({ ctx, input }) => {
        return db.getUserNotifications(ctx.user.id, input?.unreadOnly);
      }),

    markAsRead: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await db.markNotificationAsRead(input.id, ctx.user.id);
        return { success: true };
      }),

    getUnreadCount: protectedProcedure.query(async ({ ctx }) => {
      const unread = await db.getUserNotifications(ctx.user.id, true);
      return { count: unread.length };
    }),
  }),
});

export type AppRouter = typeof appRouter;
