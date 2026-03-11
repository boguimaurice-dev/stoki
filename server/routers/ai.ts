import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import * as db from "../db";
import { TRPCError } from "@trpc/server";

/**
 * Parses a natural language command to detect stock operations.
 * Returns a list of detected operations with product name, type (IN/OUT), and quantity.
 */
async function parseNaturalCommand(
  command: string,
  userProducts: Array<{ id: number; name: string; quantity: number }>,
  language: string = "fr"
): Promise<Array<{ productId: number | null; productName: string; type: "IN" | "OUT"; quantity: number; matched: boolean }>> {
  const productList = userProducts.map(p => `- ID:${p.id} | "${p.name}" (stock actuel: ${p.quantity})`).join("\n");

  const systemPrompt = language === "fr"
    ? `Tu es un assistant de gestion de stock pour petits commerces africains. 
Tu analyses des commandes en langage naturel et tu identifies les mouvements de stock.
Tu réponds UNIQUEMENT en JSON valide, sans texte supplémentaire.

Produits disponibles dans le stock de l'utilisateur:
${productList}

Règles:
- "reçu", "acheté", "ajouté", "entré", "livré", "arrivé" → type: "IN"
- "vendu", "sorti", "déduit", "utilisé", "consommé", "retiré" → type: "OUT"
- Fais correspondre le nom du produit mentionné avec les produits existants (correspondance approximative tolérée)
- Si le produit n'existe pas dans la liste, retourne matched: false et productId: null
- Retourne un tableau JSON d'opérations`
    : `You are a stock management assistant for small African businesses.
You analyze natural language commands and identify stock movements.
You respond ONLY with valid JSON, no extra text.

User's available products:
${productList}

Rules:
- "received", "bought", "added", "entered", "delivered", "arrived" → type: "IN"
- "sold", "removed", "deducted", "used", "consumed", "withdrawn" → type: "OUT"
- Match the mentioned product name with existing products (approximate matching allowed)
- If product doesn't exist, return matched: false and productId: null
- Return a JSON array of operations`;

  const userMessage = language === "fr"
    ? `Analyse cette commande et retourne les opérations de stock au format JSON:\n"${command}"\n\nFormat attendu: [{"productId": number|null, "productName": "string", "type": "IN"|"OUT", "quantity": number, "matched": boolean}]`
    : `Analyze this command and return stock operations as JSON:\n"${command}"\n\nExpected format: [{"productId": number|null, "productName": "string", "type": "IN"|"OUT", "quantity": number, "matched": boolean}]`;

  const response = await invokeLLM({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "stock_operations",
        strict: true,
        schema: {
          type: "object",
          properties: {
            operations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  productId: { type: ["integer", "null"] },
                  productName: { type: "string" },
                  type: { type: "string", enum: ["IN", "OUT"] },
                  quantity: { type: "integer" },
                  matched: { type: "boolean" },
                },
                required: ["productId", "productName", "type", "quantity", "matched"],
                additionalProperties: false,
              },
            },
          },
          required: ["operations"],
          additionalProperties: false,
        },
      },
    },
  });

  const rawContent = response.choices?.[0]?.message?.content;
  const content = typeof rawContent === "string" ? rawContent : null;
  if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "LLM returned empty response" });

  const parsed = JSON.parse(content);
  return parsed.operations || [];
}

/**
 * Parses file content (CSV/Excel rows as text) to detect stock operations.
 */
async function parseFileContent(
  fileText: string,
  userProducts: Array<{ id: number; name: string; quantity: number }>,
  language: string = "fr"
): Promise<Array<{ productId: number | null; productName: string; type: "IN" | "OUT"; quantity: number; matched: boolean; source?: string }>> {
  const productList = userProducts.map(p => `- ID:${p.id} | "${p.name}" (stock actuel: ${p.quantity})`).join("\n");

  const systemPrompt = `Tu es un assistant de gestion de stock. 
Tu analyses le contenu d'un fichier (facture, Excel, CSV) et tu identifies les mouvements de stock.
Tu réponds UNIQUEMENT en JSON valide.

Produits disponibles:
${productList}

Règles:
- Colonne "entrée", "achat", "reçu", "qté reçue", "in", "received" → type: "IN"
- Colonne "sortie", "vente", "vendu", "qté vendue", "out", "sold" → type: "OUT"
- Si une ligne contient un produit avec une quantité positive dans une colonne "entrée" → IN
- Si une ligne contient un produit avec une quantité positive dans une colonne "sortie" → OUT
- Fais correspondre les noms de produits avec la liste disponible
- Inclus la ligne source originale dans le champ "source"`;

  const response = await invokeLLM({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Analyse ce contenu de fichier et retourne les opérations de stock:\n\n${fileText.substring(0, 8000)}\n\nFormat: {"operations": [{"productId": number|null, "productName": "string", "type": "IN"|"OUT", "quantity": number, "matched": boolean, "source": "string"}]}`,
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "file_stock_operations",
        strict: true,
        schema: {
          type: "object",
          properties: {
            operations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  productId: { type: ["integer", "null"] },
                  productName: { type: "string" },
                  type: { type: "string", enum: ["IN", "OUT"] },
                  quantity: { type: "integer" },
                  matched: { type: "boolean" },
                  source: { type: "string" },
                },
                required: ["productId", "productName", "type", "quantity", "matched", "source"],
                additionalProperties: false,
              },
            },
          },
          required: ["operations"],
          additionalProperties: false,
        },
      },
    },
  });

  const rawContent2 = response.choices?.[0]?.message?.content;
  const content = typeof rawContent2 === "string" ? rawContent2 : null;
  if (!content) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "LLM returned empty response" });

  const parsed = JSON.parse(content);
  return parsed.operations || [];
}

export const aiRouter = router({
  /**
   * Analyze a natural language command and return detected stock operations (preview).
   */
  analyzeCommand: protectedProcedure
    .input(z.object({
      command: z.string().min(1).max(1000),
      language: z.enum(["fr", "en"]).default("fr"),
    }))
    .mutation(async ({ ctx, input }) => {
      const userProducts = await db.getUserProducts(ctx.user.id);
      const operations = await parseNaturalCommand(input.command, userProducts, input.language);
      return { operations, originalCommand: input.command };
    }),

  /**
   * Apply confirmed stock operations from natural language or file import.
   */
  applyOperations: protectedProcedure
    .input(z.object({
      operations: z.array(z.object({
        productId: z.number(),
        type: z.enum(["IN", "OUT"]),
        quantity: z.number().int().positive(),
        reason: z.string().optional(),
      })),
      source: z.enum(["command", "file"]).default("command"),
    }))
    .mutation(async ({ ctx, input }) => {
      const results: Array<{ productId: number; productName: string; newQuantity: number; success: boolean }> = [];

      for (const op of input.operations) {
        const product = await db.getProductById(op.productId, ctx.user.id);
        if (!product) continue;

        const adjustment = op.type === "IN" ? op.quantity : -op.quantity;
        const newQuantity = Math.max(0, product.quantity + adjustment);

        await db.updateProduct(op.productId, ctx.user.id, { quantity: newQuantity });

        await db.createStockMovement({
          productId: op.productId,
          userId: ctx.user.id,
          type: op.type,
          quantity: op.quantity,
          reason: op.reason || (input.source === "file" ? "Import fichier IA" : "Commande vocale/texte IA"),
        });

        // Auto-alert if stock is low
        if (newQuantity <= product.alertThreshold) {
          const alertType = newQuantity === 0 ? "OUT_OF_STOCK" : "LOW_STOCK";
          const message = newQuantity === 0
            ? `⚠️ "${product.name}" est en rupture de stock`
            : `⚠️ Stock bas : "${product.name}" (${newQuantity} restants)`;
          await db.createNotification({
            userId: ctx.user.id,
            productId: op.productId,
            type: alertType,
            message,
            isRead: 0,
          });
        }

        results.push({ productId: op.productId, productName: product.name, newQuantity, success: true });
      }

      return { results, appliedCount: results.length };
    }),

  /**
   * Analyze file content (CSV/Excel text) and return detected stock operations.
   */
  analyzeFile: protectedProcedure
    .input(z.object({
      fileContent: z.string().min(1),
      fileName: z.string(),
      language: z.enum(["fr", "en"]).default("fr"),
    }))
    .mutation(async ({ ctx, input }) => {
      const userProducts = await db.getUserProducts(ctx.user.id);
      const operations = await parseFileContent(input.fileContent, userProducts, input.language);
      return { operations, fileName: input.fileName };
    }),
});
