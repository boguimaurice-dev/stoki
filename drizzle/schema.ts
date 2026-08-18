import { boolean, decimal, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phoneNumber: varchar("phoneNumber", { length: 20 }).unique(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  language: mysqlEnum("language", ["fr", "en"]).default("fr").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Products table - stores inventory items
 */
export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  quantity: int("quantity").notNull().default(0),
  alertThreshold: int("alertThreshold").notNull().default(5),
  unit: varchar("unit", { length: 50 }).default("pièce").notNull(),
  purchasePrice: decimal("purchasePrice", { precision: 10, scale: 2 }),
  salePrice: decimal("salePrice", { precision: 10, scale: 2 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

/**
 * Stock movements table - tracks all inventory changes
 */
export const stockMovements = mysqlTable("stockMovements", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["IN", "OUT"]).notNull(),
  quantity: int("quantity").notNull(),
  reason: varchar("reason", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type StockMovement = typeof stockMovements.$inferSelect;
export type InsertStockMovement = typeof stockMovements.$inferInsert;

/**
 * Notifications table - stores alert history
 */
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  productId: int("productId"),
  type: mysqlEnum("type", ["LOW_STOCK", "OUT_OF_STOCK", "system"]).notNull(),
  title: varchar("title", { length: 255 }),
  message: text("message").notNull(),
  isRead: int("isRead").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

/**
 * Suppliers table - fournisseurs des produits
 */
export const suppliers = mysqlTable("suppliers", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 30 }),
  email: varchar("email", { length: 320 }),
  address: text("address"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Supplier = typeof suppliers.$inferSelect;
export type InsertSupplier = typeof suppliers.$inferInsert;

/**
 * ProductSuppliers table - liaison many-to-many entre produits et fournisseurs
 */
export const productSuppliers = mysqlTable("productSuppliers", {
  id: int("id").autoincrement().primaryKey(),
  productId: int("productId").notNull(),
  supplierId: int("supplierId").notNull(),
  userId: int("userId").notNull(),
  unitCost: decimal("unitCost", { precision: 10, scale: 2 }),
  leadTimeDays: int("leadTimeDays").default(0),
  isPreferred: int("isPreferred").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProductSupplier = typeof productSuppliers.$inferSelect;
export type InsertProductSupplier = typeof productSuppliers.$inferInsert;

/**
 * Subscriptions table - abonnements Paystack
 */
export const subscriptions = mysqlTable("subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  plan: mysqlEnum("plan", ["trial", "monthly", "quarterly"]).notNull().default("trial"),
  status: mysqlEnum("status", ["active", "expired", "cancelled", "pending"]).notNull().default("pending"),
  paystackRef: varchar("paystackRef", { length: 255 }),
  paystackCustomerCode: varchar("paystackCustomerCode", { length: 255 }),
  startDate: timestamp("startDate"),
  endDate: timestamp("endDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = typeof subscriptions.$inferInsert;

/**
 * Feedbacks table - suggestions et avis des utilisateurs
 */
export const feedbacks = mysqlTable("feedbacks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["suggestion", "bug", "compliment", "other"]).default("suggestion").notNull(),
  message: text("message").notNull(),
  rating: int("rating"),
  status: mysqlEnum("status", ["pending", "reviewed", "resolved"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Feedback = typeof feedbacks.$inferSelect;
export type InsertFeedback = typeof feedbacks.$inferInsert;

/**
 * Reports table - historique des rapports générés (manuels et automatiques)
 */
export const reports = mysqlTable("reports", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["manual", "automatic"]).notNull().default("manual"),
  movementCount: int("movementCount").notNull().default(0),
  alertCount: int("alertCount").notNull().default(0),
  productCount: int("productCount").notNull().default(0),
  periodStart: timestamp("periodStart").notNull(),
  periodEnd: timestamp("periodEnd").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Report = typeof reports.$inferSelect;
export type InsertReport = typeof reports.$inferInsert;

/**
 * JournalEntries table - cahier de caisse automatique (toutes les opérations de stock)
 */
export const journalEntries = mysqlTable("journalEntries", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  productId: int("productId"),
  productName: varchar("productName", { length: 255 }).notNull(),
  productUnit: varchar("productUnit", { length: 50 }).default("pièce"),
  operationType: mysqlEnum("operationType", ["IN", "OUT", "ADJUSTMENT", "INVENTORY"]).notNull(),
  quantity: int("quantity").notNull(),
  unitPrice: decimal("unitPrice", { precision: 10, scale: 2 }),
  totalValue: decimal("totalValue", { precision: 12, scale: 2 }),
  balanceBefore: int("balanceBefore").notNull().default(0),
  balanceAfter: int("balanceAfter").notNull().default(0),
  source: varchar("source", { length: 50 }).default("manual"),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type JournalEntry = typeof journalEntries.$inferSelect;
export type InsertJournalEntry = typeof journalEntries.$inferInsert;


/**
 * Poultry Flocks table - Lots de volailles (pondeuses, poulets de chair, etc.)
 */
export const poultryFlocks = mysqlTable("poultryFlocks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  type: mysqlEnum("type", ["layers", "broilers", "breeders", "local"]).notNull().default("layers"),
  initialCount: int("initialCount").notNull(),
  currentCount: int("currentCount").notNull(),
  breed: varchar("breed", { length: 100 }),
  birthDate: timestamp("birthDate"),
  status: mysqlEnum("status", ["active", "sold", "closed"]).notNull().default("active"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PoultryFlock = typeof poultryFlocks.$inferSelect;
export type InsertPoultryFlock = typeof poultryFlocks.$inferInsert;

/**
 * Egg Collections table - Suivi de la ponte quotidienne
 */
export const eggCollections = mysqlTable("eggCollections", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  flockId: int("flockId").notNull(),
  collectionDate: timestamp("collectionDate").notNull(),
  goodEggs: int("goodEggs").notNull().default(0),
  brokenEggs: int("brokenEggs").notNull().default(0),
  soldEggs: int("soldEggs").notNull().default(0),
  unitPrice: decimal("unitPrice", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type EggCollection = typeof eggCollections.$inferSelect;
export type InsertEggCollection = typeof eggCollections.$inferInsert;

/**
 * Poultry Feeding table - Consommation d'aliments et provendes
 */
export const poultryFeeding = mysqlTable("poultryFeeding", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  flockId: int("flockId").notNull(),
  feedingDate: timestamp("feedingDate").notNull(),
  feedType: varchar("feedType", { length: 100 }).notNull(), // ex: Démarrage, Croissance, Ponte
  quantityKg: decimal("quantityKg", { precision: 10, scale: 2 }).notNull(),
  cost: decimal("cost", { precision: 12, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PoultryFeeding = typeof poultryFeeding.$inferSelect;
export type InsertPoultryFeeding = typeof poultryFeeding.$inferInsert;

/**
 * Poultry Treatments table - Vaccinations et soins médicaux
 */
export const poultryTreatments = mysqlTable("poultryTreatments", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  flockId: int("flockId").notNull(),
  treatmentDate: timestamp("treatmentDate").notNull(),
  treatmentName: varchar("treatmentName", { length: 255 }).notNull(),
  type: mysqlEnum("type", ["vaccine", "vitamin", "antibiotic", "dewormer"]).notNull().default("vaccine"),
  dosage: varchar("dosage", { length: 100 }),
  nextDueDate: timestamp("nextDueDate"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PoultryTreatment = typeof poultryTreatments.$inferSelect;
export type InsertPoultryTreatment = typeof poultryTreatments.$inferInsert;
