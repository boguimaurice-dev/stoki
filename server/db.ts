import { eq, and, desc, sql, gte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, products, Product, InsertProduct, stockMovements, InsertStockMovement, notifications, InsertNotification, suppliers, InsertSupplier, productSuppliers, InsertProductSupplier, subscriptions, InsertSubscription, feedbacks, InsertFeedback, reports, InsertReport, journalEntries, InsertJournalEntry, poultryFlocks, InsertPoultryFlock, eggCollections, InsertEggCollection, poultryFeeding, InsertPoultryFeeding, poultryTreatments, InsertPoultryTreatment } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod", "phoneNumber"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }
    if (user.language !== undefined) {
      values.language = user.language;
      updateSet.language = user.language;
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Products queries
export async function getUserProducts(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  // Récupérer les produits avec le compte de fournisseurs associés
  const rows = await db
    .select({
      id: products.id,
      userId: products.userId,
      name: products.name,
      quantity: products.quantity,
      alertThreshold: products.alertThreshold,
      unit: products.unit,
      purchasePrice: products.purchasePrice,
      salePrice: products.salePrice,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
      supplierCount: sql<number>`CAST(COUNT(${productSuppliers.id}) AS UNSIGNED)`,
    })
    .from(products)
    .leftJoin(productSuppliers, eq(productSuppliers.productId, products.id))
    .where(eq(products.userId, userId))
    .groupBy(
      products.id,
      products.userId,
      products.name,
      products.quantity,
      products.alertThreshold,
      products.unit,
      products.purchasePrice,
      products.salePrice,
      products.createdAt,
      products.updatedAt
    )
    .orderBy(desc(products.updatedAt));
  
  return rows;
}

export async function getProductById(productId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(products).where(
    and(eq(products.id, productId), eq(products.userId, userId))
  ).limit(1);
  
  return result.length > 0 ? result[0] : undefined;
}

export async function createProduct(product: InsertProduct) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(products).values(product);
  return Number(result[0].insertId);
}

export async function updateProduct(productId: number, userId: number, updates: Partial<InsertProduct>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(products).set(updates).where(
    and(eq(products.id, productId), eq(products.userId, userId))
  );
}

export async function deleteProduct(productId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(products).where(
    and(eq(products.id, productId), eq(products.userId, userId))
  );
}

// Stock movements queries
export async function createStockMovement(movement: InsertStockMovement) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(stockMovements).values(movement);
}

export async function getUserStockMovements(userId: number, limit: number = 50) {
  const db = await getDb();
  if (!db) return [];
  
  return db.select({
    id: stockMovements.id,
    productId: stockMovements.productId,
    productName: products.name,
    productUnit: products.unit,
    type: stockMovements.type,
    quantity: stockMovements.quantity,
    reason: stockMovements.reason,
    createdAt: stockMovements.createdAt,
  })
  .from(stockMovements)
  .leftJoin(products, eq(stockMovements.productId, products.id))
  .where(eq(stockMovements.userId, userId))
  .orderBy(desc(stockMovements.createdAt))
  .limit(limit);
}

// Notifications queries
export async function createNotification(notification: InsertNotification) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(notifications).values(notification);
}

export async function getUserNotifications(userId: number, unreadOnly: boolean = false) {
  const db = await getDb();
  if (!db) return [];
  
  const conditions = unreadOnly 
    ? and(eq(notifications.userId, userId), eq(notifications.isRead, 0))
    : eq(notifications.userId, userId);
  
  return db.select().from(notifications).where(conditions).orderBy(desc(notifications.createdAt));
}

export async function markNotificationAsRead(notificationId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(notifications).set({ isRead: 1 }).where(
    and(eq(notifications.id, notificationId), eq(notifications.userId, userId))
  );
}

export async function getProductsNeedingAlert(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(products).where(
    and(
      eq(products.userId, userId),
      sql`${products.quantity} <= ${products.alertThreshold}`
    )
  );
}

/**
 * Calcule la vitesse de consommation sur les 30 derniers jours
 * et retourne le nombre de jours estimés avant rupture pour chaque produit.
 */
export async function getProductForecasts(userId: number) {
  const db = await getDb();
  if (!db) return [];

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  // Récupérer tous les produits de l'utilisateur
  const userProducts = await db.select().from(products).where(eq(products.userId, userId));

  // Récupérer les sorties (OUT) des 30 derniers jours
  const recentOuts = await db.select({
    productId: stockMovements.productId,
    totalOut: sql<number>`SUM(${stockMovements.quantity})`,
  })
  .from(stockMovements)
  .where(
    and(
      eq(stockMovements.userId, userId),
      eq(stockMovements.type, "OUT"),
      gte(stockMovements.createdAt, thirtyDaysAgo)
    )
  )
  .groupBy(stockMovements.productId);

  // Construire une map productId -> totalOut
  const outMap = new Map<number, number>();
  for (const row of recentOuts) {
    outMap.set(row.productId, Number(row.totalOut));
  }

  // Calculer les prévisions
  return userProducts.map(p => {
    const totalOut30 = outMap.get(p.id) ?? 0;
    const dailyRate = totalOut30 / 30; // unités consommées par jour en moyenne

    let daysRemaining: number | null = null;
    if (dailyRate > 0 && p.quantity > 0) {
      daysRemaining = Math.floor(p.quantity / dailyRate);
    } else if (p.quantity === 0) {
      daysRemaining = 0;
    }
    // Si dailyRate === 0 et quantity > 0 : pas de consommation détectée → null

    return {
      productId: p.id,
      productName: p.name,
      unit: p.unit,
      currentQuantity: p.quantity,
      alertThreshold: p.alertThreshold,
      dailyConsumptionRate: dailyRate,
      totalOutLast30Days: totalOut30,
      daysRemaining,
    };
  });
}

// ─── Suppliers helpers ────────────────────────────────────────────────────────

export async function getUserSuppliers(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(suppliers).where(eq(suppliers.userId, userId)).orderBy(desc(suppliers.createdAt));
}

export async function getSupplierById(supplierId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(suppliers).where(
    and(eq(suppliers.id, supplierId), eq(suppliers.userId, userId))
  ).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createSupplier(supplier: InsertSupplier) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(suppliers).values(supplier);
  return Number(result[0].insertId);
}

export async function updateSupplier(supplierId: number, userId: number, updates: Partial<InsertSupplier>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(suppliers).set(updates).where(
    and(eq(suppliers.id, supplierId), eq(suppliers.userId, userId))
  );
}

export async function deleteSupplier(supplierId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Supprimer d'abord les liaisons produit-fournisseur
  await db.delete(productSuppliers).where(
    and(eq(productSuppliers.supplierId, supplierId), eq(productSuppliers.userId, userId))
  );
  await db.delete(suppliers).where(
    and(eq(suppliers.id, supplierId), eq(suppliers.userId, userId))
  );
}

// ─── ProductSuppliers helpers ─────────────────────────────────────────────────

export async function getProductSuppliers(productId: number, userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: productSuppliers.id,
    productId: productSuppliers.productId,
    supplierId: productSuppliers.supplierId,
    supplierName: suppliers.name,
    supplierPhone: suppliers.phone,
    supplierEmail: suppliers.email,
    unitCost: productSuppliers.unitCost,
    leadTimeDays: productSuppliers.leadTimeDays,
    isPreferred: productSuppliers.isPreferred,
    createdAt: productSuppliers.createdAt,
  })
  .from(productSuppliers)
  .leftJoin(suppliers, eq(productSuppliers.supplierId, suppliers.id))
  .where(and(eq(productSuppliers.productId, productId), eq(productSuppliers.userId, userId)))
  .orderBy(desc(productSuppliers.isPreferred), desc(productSuppliers.createdAt));
}

export async function addProductSupplier(link: InsertProductSupplier) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(productSuppliers).values(link);
  return Number(result[0].insertId);
}

export async function updateProductSupplier(linkId: number, userId: number, updates: Partial<InsertProductSupplier>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(productSuppliers).set(updates).where(
    and(eq(productSuppliers.id, linkId), eq(productSuppliers.userId, userId))
  );
}

export async function removeProductSupplier(linkId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(productSuppliers).where(
    and(eq(productSuppliers.id, linkId), eq(productSuppliers.userId, userId))
  );
}

export async function setPreferredSupplier(linkId: number, productId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Retirer le statut préféré de tous les fournisseurs du produit
  await db.update(productSuppliers).set({ isPreferred: 0 }).where(
    and(eq(productSuppliers.productId, productId), eq(productSuppliers.userId, userId))
  );
  // Définir le nouveau fournisseur préféré
  await db.update(productSuppliers).set({ isPreferred: 1 }).where(
    and(eq(productSuppliers.id, linkId), eq(productSuppliers.userId, userId))
  );
}

// ─── Subscriptions helpers ────────────────────────────────────────────────────

export async function getUserSubscription(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function upsertSubscription(sub: InsertSubscription) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(subscriptions).values(sub).onDuplicateKeyUpdate({
    set: {
      plan: sub.plan,
      status: sub.status,
      paystackRef: sub.paystackRef,
      paystackCustomerCode: sub.paystackCustomerCode,
      startDate: sub.startDate,
      endDate: sub.endDate,
    },
  });
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByPaystackCustomerCode(customerCode: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select({ userId: subscriptions.userId })
    .from(subscriptions)
    .where(eq(subscriptions.paystackCustomerCode, customerCode))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Feedbacks helpers ────────────────────────────────────────────────────────

export async function createFeedback(data: { userId: number; type: "suggestion" | "bug" | "compliment" | "other"; message: string; rating?: number }): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(feedbacks).values({
    userId: data.userId,
    type: data.type,
    message: data.message,
    rating: data.rating ?? null,
  });
}

export async function getUserFeedbacks(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(feedbacks).where(eq(feedbacks.userId, userId)).orderBy(desc(feedbacks.createdAt));
}

export async function getAllFeedbacks() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(feedbacks).orderBy(desc(feedbacks.createdAt));
}

export async function updateFeedbackStatus(id: number, status: "pending" | "reviewed" | "resolved"): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(feedbacks).set({ status }).where(eq(feedbacks.id, id));
}

// ─── Reports helpers ───────────────────────────────────────────────────────────────────────────────
export async function createReport(data: InsertReport): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(reports).values(data);
  return Number(result[0].insertId);
}

export async function getUserReports(userId: number, limit: number = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reports).where(eq(reports.userId, userId)).orderBy(desc(reports.createdAt)).limit(limit);
}

export async function getReportById(id: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(reports).where(and(eq(reports.id, id), eq(reports.userId, userId))).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Journal helpers ──────────────────────────────────────────────────────────

export async function addJournalEntry(data: InsertJournalEntry): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(journalEntries).values(data);
  return Number(result[0].insertId);
}

export async function getJournalEntries(
  userId: number,
  options: {
    limit?: number;
    offset?: number;
    operationType?: "IN" | "OUT" | "ADJUSTMENT" | "INVENTORY";
    source?: string;
    productId?: number;
    dateFrom?: Date;
    dateTo?: Date;
  } = {}
) {
  const db = await getDb();
  if (!db) return [];
  const { limit = 50, offset = 0, operationType, source, productId, dateFrom, dateTo } = options;

  const conditions = [eq(journalEntries.userId, userId)];
  if (operationType) conditions.push(eq(journalEntries.operationType, operationType));
  if (source) conditions.push(eq(journalEntries.source, source));
  if (productId) conditions.push(eq(journalEntries.productId, productId));
  if (dateFrom) conditions.push(gte(journalEntries.createdAt, dateFrom));
  if (dateTo) conditions.push(sql`${journalEntries.createdAt} <= ${dateTo}`);

  return db
    .select()
    .from(journalEntries)
    .where(and(...conditions))
    .orderBy(desc(journalEntries.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function getJournalStats(userId: number, dateFrom?: Date, dateTo?: Date) {
  const db = await getDb();
  if (!db) return { totalIn: 0, totalOut: 0, totalInValue: 0, totalOutValue: 0, entryCount: 0 };

  const conditions = [eq(journalEntries.userId, userId)];
  if (dateFrom) conditions.push(gte(journalEntries.createdAt, dateFrom));
  if (dateTo) conditions.push(sql`${journalEntries.createdAt} <= ${dateTo}`);

  const rows = await db
    .select({
      operationType: journalEntries.operationType,
      totalQty: sql<number>`SUM(${journalEntries.quantity})`,
      totalVal: sql<number>`SUM(COALESCE(${journalEntries.totalValue}, 0))`,
      count: sql<number>`COUNT(*)`,
    })
    .from(journalEntries)
    .where(and(...conditions))
    .groupBy(journalEntries.operationType);

  let totalIn = 0, totalOut = 0, totalInValue = 0, totalOutValue = 0, entryCount = 0;
  for (const row of rows) {
    entryCount += Number(row.count);
    if (row.operationType === "IN") {
      totalIn += Number(row.totalQty);
      totalInValue += Number(row.totalVal);
    } else if (row.operationType === "OUT") {
      totalOut += Number(row.totalQty);
      totalOutValue += Number(row.totalVal);
    }
  }
  return { totalIn, totalOut, totalInValue, totalOutValue, entryCount };
}

export async function countJournalEntries(userId: number, options: { operationType?: "IN" | "OUT" | "ADJUSTMENT" | "INVENTORY"; source?: string; productId?: number; dateFrom?: Date; dateTo?: Date } = {}) {
  const db = await getDb();
  if (!db) return 0;
  const { operationType, source, productId, dateFrom, dateTo } = options;
  const conditions = [eq(journalEntries.userId, userId)];
  if (operationType) conditions.push(eq(journalEntries.operationType, operationType));
  if (source) conditions.push(eq(journalEntries.source, source));
  if (productId) conditions.push(eq(journalEntries.productId, productId));
  if (dateFrom) conditions.push(gte(journalEntries.createdAt, dateFrom));
  if (dateTo) conditions.push(sql`${journalEntries.createdAt} <= ${dateTo}`);
  const result = await db.select({ count: sql<number>`COUNT(*)` }).from(journalEntries).where(and(...conditions));
  return Number(result[0]?.count ?? 0);
}
