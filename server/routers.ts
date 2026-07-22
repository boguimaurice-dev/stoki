import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { aiRouter } from "./routers/ai";
import { notifyOwner } from "./_core/notification";
import { generateWeeklyReports } from "./weeklyReport";
import { sendAlertEmail, sendWeeklyReportEmail } from "./email";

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
          // ✉️ Alimentation automatique du cahier de caisse
          const pp = purchasePrice && purchasePrice.trim() !== "" ? purchasePrice : null;
          await db.addJournalEntry({
            userId: ctx.user.id,
            productId,
            productName: input.name,
            productUnit: input.unit ?? "pièce",
            operationType: "IN",
            quantity: input.quantity,
            unitPrice: pp,
            totalValue: pp ? String(Number(pp) * input.quantity) : null,
            balanceBefore: 0,
            balanceAfter: input.quantity,
            source: "creation",
            note: "Stock initial",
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

        // ✉️ Alimentation automatique du cahier de caisse
        const opType = input.adjustment > 0 ? "IN" : "OUT";
        const unitPrice = opType === "IN" ? product.purchasePrice : product.salePrice;
        const qty = Math.abs(input.adjustment);
        await db.addJournalEntry({
          userId: ctx.user.id,
          productId: input.id,
          productName: product.name,
          productUnit: product.unit ?? "pièce",
          operationType: opType,
          quantity: qty,
          unitPrice: unitPrice ?? null,
          totalValue: unitPrice ? String(Number(unitPrice) * qty) : null,
          balanceBefore: product.quantity,
          balanceAfter: newQuantity,
          source: "manual",
          note: input.reason ?? null,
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

          // Envoyer un email d'alerte si l'utilisateur a un email
          if (ctx.user.email) {
            await sendAlertEmail({
              userEmail: ctx.user.email,
              userName: ctx.user.name || "User",
              productName: product.name,
              currentQuantity: newQuantity,
              alertThreshold: product.alertThreshold,
              unit: product.unit || "pièce",
              alertType: type,
              language: ctx.user.language || "fr",
            }).catch(err => console.error("[Email] Erreur envoi alerte:", err));
          }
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
            // ✉️ Alimentation automatique du cahier de caisse
            const invOpType = diff > 0 ? "INVENTORY" : "OUT";
            const invUnitPrice = diff > 0 ? product.purchasePrice : product.salePrice;
            const invQty = Math.abs(diff);
            await db.addJournalEntry({
              userId: ctx.user.id,
              productId: update.id,
              productName: product.name,
              productUnit: product.unit ?? "pièce",
              operationType: invOpType,
              quantity: invQty,
              unitPrice: invUnitPrice ?? null,
              totalValue: invUnitPrice ? String(Number(invUnitPrice) * invQty) : null,
              balanceBefore: update.previousQuantity,
              balanceAfter: update.newQuantity,
              source: "inventory",
              note: input.note ?? "Inventaire rapide",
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

  // ─── Suppliers router ────────────────────────────────────────────────────────
  suppliers: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.getUserSuppliers(ctx.user.id);
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const supplier = await db.getSupplierById(input.id, ctx.user.id);
        if (!supplier) throw new TRPCError({ code: "NOT_FOUND", message: "Supplier not found" });
        return supplier;
      }),

    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        phone: z.string().max(30).optional(),
        email: z.string().email().max(320).optional().or(z.literal("")),
        address: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { email, ...rest } = input;
        const id = await db.createSupplier({
          userId: ctx.user.id,
          ...rest,
          email: email && email.trim() !== "" ? email : null,
        });
        return { id };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        phone: z.string().max(30).optional(),
        email: z.string().email().max(320).optional().or(z.literal("")),
        address: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { id, email, ...rest } = input;
        await db.updateSupplier(id, ctx.user.id, {
          ...rest,
          email: email && email.trim() !== "" ? email : null,
        });
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await db.deleteSupplier(input.id, ctx.user.id);
        return { success: true };
      }),

    // Liaisons produit-fournisseur
    getProductSuppliers: protectedProcedure
      .input(z.object({ productId: z.number() }))
      .query(async ({ ctx, input }) => {
        return db.getProductSuppliers(input.productId, ctx.user.id);
      }),

    addToProduct: protectedProcedure
      .input(z.object({
        productId: z.number(),
        supplierId: z.number(),
        unitCost: z.string().optional(),
        leadTimeDays: z.number().int().min(0).default(0),
        isPreferred: z.boolean().default(false),
      }))
      .mutation(async ({ ctx, input }) => {
        const { unitCost, isPreferred, ...rest } = input;
        const id = await db.addProductSupplier({
          ...rest,
          userId: ctx.user.id,
          unitCost: unitCost && unitCost.trim() !== "" ? unitCost : null,
          isPreferred: isPreferred ? 1 : 0,
        });
        return { id };
      }),

    updateLink: protectedProcedure
      .input(z.object({
        linkId: z.number(),
        unitCost: z.string().optional(),
        leadTimeDays: z.number().int().min(0).optional(),
        isPreferred: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { linkId, unitCost, isPreferred, ...rest } = input;
        await db.updateProductSupplier(linkId, ctx.user.id, {
          ...rest,
          unitCost: unitCost !== undefined ? (unitCost.trim() !== "" ? unitCost : null) : undefined,
          isPreferred: isPreferred !== undefined ? (isPreferred ? 1 : 0) : undefined,
        });
        return { success: true };
      }),

    removeFromProduct: protectedProcedure
      .input(z.object({ linkId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await db.removeProductSupplier(input.linkId, ctx.user.id);
        return { success: true };
      }),

    setPreferred: protectedProcedure
      .input(z.object({ linkId: z.number(), productId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        await db.setPreferredSupplier(input.linkId, input.productId, ctx.user.id);
        return { success: true };
      }),
  }),

  // ─── Subscriptions router ─────────────────────────────────────────────────────
  subscriptions: router({
    getStatus: protectedProcedure.query(async ({ ctx }) => {
      const sub = await db.getUserSubscription(ctx.user.id);
      if (!sub) return { hasSubscription: false, status: "none", plan: null, endDate: null };
      const now = new Date();
      const isActive = sub.status === "active" && sub.endDate && sub.endDate > now;
      return {
        hasSubscription: true,
        status: isActive ? "active" : sub.status,
        plan: sub.plan,
        endDate: sub.endDate,
        paystackRef: sub.paystackRef,
      };
    }),

    initializePayment: protectedProcedure
      .input(z.object({
        plan: z.enum(["monthly", "quarterly"]),
        email: z.string().email(),
      }))
      .mutation(async ({ ctx, input }) => {
        const PLAN_AMOUNTS: Record<string, number> = {
          monthly: 200000,    // 2 000 FCFA en kobo (Paystack utilise les centimes)
          quarterly: 500000,  // 5 000 FCFA
        };
        const amount = PLAN_AMOUNTS[input.plan];
        const reference = `stoki_${ctx.user.id}_${Date.now()}`;

        // Initialiser la transaction Paystack
        const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
        if (!paystackSecretKey) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Paystack not configured" });

        const response = await fetch("https://api.paystack.co/transaction/initialize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${paystackSecretKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: input.email,
            amount,
            reference,
            currency: "XOF",
            metadata: {
              userId: ctx.user.id,
              plan: input.plan,
              custom_fields: [
                { display_name: "Plan", variable_name: "plan", value: input.plan },
              ],
            },
            callback_url: `${process.env.APP_URL || "https://stokimobile.manus.space"}/subscription/callback`,
          }),
        });

        const data = await response.json() as { status: boolean; data?: { authorization_url: string; reference: string } };
        if (!data.status || !data.data) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to initialize Paystack payment" });
        }

        // Créer un abonnement en attente
        await db.upsertSubscription({
          userId: ctx.user.id,
          plan: input.plan,
          status: "pending",
          paystackRef: reference,
        });

        return {
          authorizationUrl: data.data.authorization_url,
          reference: data.data.reference,
        };
      }),

    verifyPayment: protectedProcedure
      .input(z.object({ reference: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
        if (!paystackSecretKey) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Paystack not configured" });

        const response = await fetch(`https://api.paystack.co/transaction/verify/${input.reference}`, {
          headers: { Authorization: `Bearer ${paystackSecretKey}` },
        });

        const data = await response.json() as {
          status: boolean;
          data?: {
            status: string;
            metadata?: { plan?: string; userId?: number };
            customer?: { customer_code?: string };
          };
        };

        if (!data.status || !data.data || data.data.status !== "success") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Payment not successful" });
        }

        const plan = (data.data.metadata?.plan || "monthly") as "monthly" | "quarterly";
        const now = new Date();
        const endDate = new Date(now);
        if (plan === "monthly") endDate.setMonth(endDate.getMonth() + 1);
        else endDate.setMonth(endDate.getMonth() + 3);

        await db.upsertSubscription({
          userId: ctx.user.id,
          plan,
          status: "active",
          paystackRef: input.reference,
          paystackCustomerCode: data.data.customer?.customer_code,
          startDate: now,
          endDate,
        });

        return { success: true, plan, endDate };
      }),
  }),

  reports: router({
    generateNow: protectedProcedure.mutation(async ({ ctx }) => {
      // Générer le rapport uniquement pour l'utilisateur connecté
      const database = await db.getDb();
      if (!database) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Base de données non disponible" });

      const { users: usersTable, stockMovements, products: productsTable } = await import("../drizzle/schema");
      const { eq, and, gte, sql: sqlFn } = await import("drizzle-orm");

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const weekMovements = await database
        .select({ count: sqlFn<number>`COUNT(*)` })
        .from(stockMovements)
        .where(and(eq(stockMovements.userId, ctx.user.id), gte(stockMovements.createdAt, sevenDaysAgo)));

      const movementCount = Number(weekMovements[0]?.count ?? 0);

      const alertProducts = await database
        .select({ count: sqlFn<number>`COUNT(*)` })
        .from(productsTable)
        .where(and(eq(productsTable.userId, ctx.user.id), sqlFn`${productsTable.quantity} <= ${productsTable.alertThreshold}`));

      const alertCount = Number(alertProducts[0]?.count ?? 0);

      const totalProducts = await database
        .select({ count: sqlFn<number>`COUNT(*)` })
        .from(productsTable)
        .where(eq(productsTable.userId, ctx.user.id));

      const productCount = Number(totalProducts[0]?.count ?? 0);

      if (productCount === 0) {
        return { success: false, message: ctx.user.language === "en" ? "No products in your inventory." : "Aucun produit dans votre inventaire." };
      }

      const isEnglish = ctx.user.language === "en";
      const title = isEnglish ? "📊 STOKI Report (Manual)" : "📊 Rapport STOKI (Manuel)";
      let message: string;
      if (isEnglish) {
        message = `Manual report generated:\n\u2022 ${movementCount} stock movement${movementCount !== 1 ? "s" : ""} in the last 7 days\n\u2022 ${alertCount} product${alertCount !== 1 ? "s" : ""} in alert\n\u2022 ${productCount} product${productCount !== 1 ? "s" : ""} in inventory`;
        if (alertCount > 0) message += `\n\n\u26a0\ufe0f ${alertCount} product${alertCount !== 1 ? "s need" : " needs"} your attention!`;
        else message += "\n\n\u2705 All products are well stocked!";
      } else {
        message = `Rapport g\u00e9n\u00e9r\u00e9 manuellement :\n\u2022 ${movementCount} mouvement${movementCount !== 1 ? "s" : ""} de stock sur les 7 derniers jours\n\u2022 ${alertCount} produit${alertCount !== 1 ? "s" : ""} en alerte\n\u2022 ${productCount} produit${productCount !== 1 ? "s" : ""} dans l'inventaire`;
        if (alertCount > 0) message += `\n\n\u26a0\ufe0f ${alertCount} produit${alertCount !== 1 ? "s n\u00e9cessitent" : " n\u00e9cessite"} votre attention !`;
        else message += "\n\n\u2705 Tous vos produits sont bien approvisionnés !";
      }

      await db.createNotification({ userId: ctx.user.id, type: "system", title, message });

      // Envoyer un email du rapport si l'utilisateur a un email
      if (ctx.user.email) {
        await sendWeeklyReportEmail(
          ctx.user.email,
          ctx.user.name || "User",
          movementCount,
          alertCount,
          productCount,
          ctx.user.language || "fr"
        ).catch(err => console.error("[Email] Erreur envoi rapport:", err));
      }

      // Sauvegarder le rapport dans l'historique
      const now = new Date();
      const reportId = await db.createReport({
        userId: ctx.user.id,
        type: "manual",
        movementCount,
        alertCount,
        productCount,
        periodStart: sevenDaysAgo,
        periodEnd: now,
      });

      return { success: true, movementCount, alertCount, productCount, reportId };
    }),

    list: protectedProcedure.query(async ({ ctx }) => {
      return db.getUserReports(ctx.user.id);
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const report = await db.getReportById(input.id, ctx.user.id);
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Rapport introuvable" });
        return report;
      }),
  }),

  feedback: router({
    submit: protectedProcedure
      .input(z.object({
        type: z.enum(["suggestion", "bug", "compliment", "other"]),
        message: z.string().min(5).max(2000),
        rating: z.number().int().min(1).max(5).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.createFeedback({
          userId: ctx.user.id,
          type: input.type,
          message: input.message,
          rating: input.rating,
        });
        await notifyOwner({
          title: `Nouveau feedback STOKI - ${input.type}`,
          content: `De: ${ctx.user.name || ctx.user.email || 'Utilisateur'} | Note: ${input.rating ?? 'N/A'}/5\n\n${input.message}`,
        });
        return { success: true };
      }),

    myFeedbacks: protectedProcedure.query(async ({ ctx }) => {
      return db.getUserFeedbacks(ctx.user.id);
    }),

    listAll: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return db.getAllFeedbacks();
    }),

    updateStatus: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["pending", "reviewed", "resolved"]) }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await db.updateFeedbackStatus(input.id, input.status);
        return { success: true };
      }),
  }),

  // ─── Cahier de caisse / Journal des opérations ───────────────────────────────
  journal: router({
    list: protectedProcedure
      .input(z.object({
        limit: z.number().int().min(1).max(200).default(50),
        offset: z.number().int().min(0).default(0),
        operationType: z.enum(["IN", "OUT", "ADJUSTMENT", "INVENTORY"]).optional(),
        source: z.string().optional(),
        productId: z.number().int().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
      }))
      .query(async ({ ctx, input }) => {
        const dateFrom = input.dateFrom ? new Date(input.dateFrom) : undefined;
        const dateTo = input.dateTo ? new Date(input.dateTo) : undefined;
        const entries = await db.getJournalEntries(ctx.user.id, {
          limit: input.limit,
          offset: input.offset,
          operationType: input.operationType,
          source: input.source,
          productId: input.productId,
          dateFrom,
          dateTo,
        });
        const total = await db.countJournalEntries(ctx.user.id, {
          operationType: input.operationType,
          source: input.source,
          productId: input.productId,
          dateFrom,
          dateTo,
        });
        return { entries, total };
      }),

    stats: protectedProcedure
      .input(z.object({
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
      }))
      .query(async ({ ctx, input }) => {
        const dateFrom = input.dateFrom ? new Date(input.dateFrom) : undefined;
        const dateTo = input.dateTo ? new Date(input.dateTo) : undefined;
        return db.getJournalStats(ctx.user.id, dateFrom, dateTo);
      }),

    exportData: protectedProcedure
      .input(z.object({
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        operationType: z.enum(["IN", "OUT", "ADJUSTMENT", "INVENTORY"]).optional(),
      }))
      .query(async ({ ctx, input }) => {
        const dateFrom = input.dateFrom ? new Date(input.dateFrom) : undefined;
        const dateTo = input.dateTo ? new Date(input.dateTo) : undefined;
        return db.getJournalEntries(ctx.user.id, {
          limit: 5000,
          offset: 0,
          operationType: input.operationType,
          dateFrom,
          dateTo,
        });
      }),
  }),

});
export type AppRouter = typeof appRouter;
