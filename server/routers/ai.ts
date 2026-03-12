import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import * as db from "../db";
import { TRPCError } from "@trpc/server";
import { transcribeAudio } from "../_core/voiceTranscription";
import { storagePut } from "../storage";

// ─── Types ────────────────────────────────────────────────────────────────────

type DetectedOperation = {
  productId: number | null;
  productName: string;
  type: "IN" | "OUT";
  quantity: number;
  matched: boolean;
  source?: string;
  // Fields for new products to be created
  isNewProduct?: boolean;
  suggestedPurchasePrice?: number | null;
  suggestedSalePrice?: number | null;
  suggestedAlertThreshold?: number;
};

// ─── Natural Language Parser ──────────────────────────────────────────────────

async function parseNaturalCommand(
  command: string,
  userProducts: Array<{ id: number; name: string; quantity: number }>,
  language: string = "fr"
): Promise<DetectedOperation[]> {
  const productList = userProducts.length > 0
    ? userProducts.map(p => `- ID:${p.id} | "${p.name}" (stock actuel: ${p.quantity})`).join("\n")
    : "(aucun produit encore)";

  const systemPrompt = language === "fr"
    ? `Tu es un assistant de gestion de stock pour petits commerces africains.
Tu analyses des commandes en langage naturel et tu identifies les mouvements de stock.
Tu réponds UNIQUEMENT en JSON valide.

Produits disponibles:
${productList}

Règles:
- "reçu", "acheté", "ajouté", "entré", "livré", "arrivé" → type: "IN"
- "vendu", "sorti", "déduit", "utilisé", "consommé", "retiré" → type: "OUT"
- Fais correspondre le nom du produit avec les produits existants (approximation tolérée)
- Si le produit n'existe pas: matched: false, productId: null, isNewProduct: true
- Si le produit existe: matched: true, productId: son ID`
    : `You are a stock management assistant for small African businesses.
You analyze natural language commands and identify stock movements.
You respond ONLY with valid JSON.

Available products:
${productList}

Rules:
- "received", "bought", "added", "entered", "delivered", "arrived" → type: "IN"
- "sold", "removed", "deducted", "used", "consumed", "withdrawn" → type: "OUT"
- Match product name with existing products (approximate matching allowed)
- If product doesn't exist: matched: false, productId: null, isNewProduct: true
- If product exists: matched: true, productId: its ID`;

  const response = await invokeLLM({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Analyse: "${command}"\n\nFormat: {"operations": [{"productId": number|null, "productName": "string", "type": "IN"|"OUT", "quantity": number, "matched": boolean, "isNewProduct": boolean, "suggestedPurchasePrice": number|null, "suggestedSalePrice": number|null, "suggestedAlertThreshold": number}]}`,
      },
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
                  isNewProduct: { type: "boolean" },
                  suggestedPurchasePrice: { type: ["number", "null"] },
                  suggestedSalePrice: { type: ["number", "null"] },
                  suggestedAlertThreshold: { type: "integer" },
                },
                required: ["productId", "productName", "type", "quantity", "matched", "isNewProduct", "suggestedPurchasePrice", "suggestedSalePrice", "suggestedAlertThreshold"],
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

// ─── File Content Parser ──────────────────────────────────────────────────────

async function parseFileContent(
  fileText: string,
  userProducts: Array<{ id: number; name: string; quantity: number }>,
  language: string = "fr"
): Promise<DetectedOperation[]> {
  const productList = userProducts.length > 0
    ? userProducts.map(p => `- ID:${p.id} | "${p.name}" (stock actuel: ${p.quantity})`).join("\n")
    : "(aucun produit encore)";

  const systemPrompt = `Tu es un assistant de gestion de stock.
Tu analyses le contenu d'un fichier (facture, Excel, CSV) et tu identifies les mouvements de stock.
Tu réponds UNIQUEMENT en JSON valide.

Produits existants dans le stock:
${productList}

Règles d'analyse:
- Colonnes "entrée", "achat", "reçu", "qté reçue", "in", "received", "qty in" → type: "IN"
- Colonnes "sortie", "vente", "vendu", "qté vendue", "out", "sold", "qty out" → type: "OUT"
- Si une ligne a une quantité positive dans une colonne "entrée" → IN
- Si une ligne a une quantité positive dans une colonne "sortie" → OUT
- Fais correspondre les noms de produits avec la liste existante (approximation tolérée)
- Si le produit N'EXISTE PAS dans la liste: matched: false, productId: null, isNewProduct: true
  → Propose un seuil d'alerte (suggestedAlertThreshold) basé sur la quantité (environ 10-20% de la quantité)
  → Propose un prix d'achat/vente si les colonnes existent dans le fichier
- Si le produit EXISTE: matched: true, productId: son ID, isNewProduct: false
- Inclus la ligne source originale dans "source"`;

  const response = await invokeLLM({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Analyse ce fichier et retourne toutes les opérations de stock (produits existants ET nouveaux):\n\n${fileText.substring(0, 8000)}\n\nFormat: {"operations": [{"productId": number|null, "productName": "string", "type": "IN"|"OUT", "quantity": number, "matched": boolean, "isNewProduct": boolean, "suggestedPurchasePrice": number|null, "suggestedSalePrice": number|null, "suggestedAlertThreshold": number, "source": "string"}]}`,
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
                  isNewProduct: { type: "boolean" },
                  suggestedPurchasePrice: { type: ["number", "null"] },
                  suggestedSalePrice: { type: ["number", "null"] },
                  suggestedAlertThreshold: { type: "integer" },
                  source: { type: "string" },
                },
                required: ["productId", "productName", "type", "quantity", "matched", "isNewProduct", "suggestedPurchasePrice", "suggestedSalePrice", "suggestedAlertThreshold", "source"],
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

// ─── Router ───────────────────────────────────────────────────────────────────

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
   * Also creates new products if they don't exist yet.
   */
  applyOperations: protectedProcedure
    .input(z.object({
      operations: z.array(z.object({
        productId: z.number().nullable(),
        productName: z.string(),
        type: z.enum(["IN", "OUT"]),
        quantity: z.number().int().positive(),
        reason: z.string().optional(),
        // For new product creation
        isNewProduct: z.boolean().optional().default(false),
        suggestedPurchasePrice: z.number().nullable().optional(),
        suggestedSalePrice: z.number().nullable().optional(),
        suggestedAlertThreshold: z.number().int().optional().default(5),
      })),
      source: z.enum(["command", "file"]).default("command"),
    }))
    .mutation(async ({ ctx, input }) => {
      const results: Array<{
        productId: number;
        productName: string;
        newQuantity: number;
        success: boolean;
        wasCreated: boolean;
      }> = [];

      for (const op of input.operations) {
        let productId = op.productId;
        let wasCreated = false;

        // ── Create new product if it doesn't exist ──────────────────────────
        if (op.isNewProduct && !productId) {
          const newId = await db.createProduct({
            userId: ctx.user.id,
            name: op.productName,
            quantity: 0, // will be set by the movement below
            alertThreshold: op.suggestedAlertThreshold ?? 5,
            purchasePrice: op.suggestedPurchasePrice
              ? String(op.suggestedPurchasePrice)
              : null,
            salePrice: op.suggestedSalePrice
              ? String(op.suggestedSalePrice)
              : null,
          });
          productId = newId;
          wasCreated = true;
        }

        if (!productId) continue;

        const product = await db.getProductById(productId, ctx.user.id);
        if (!product) continue;

        const adjustment = op.type === "IN" ? op.quantity : -op.quantity;
        const newQuantity = Math.max(0, product.quantity + adjustment);

        await db.updateProduct(productId, ctx.user.id, { quantity: newQuantity });

        await db.createStockMovement({
          productId,
          userId: ctx.user.id,
          type: op.type,
          quantity: op.quantity,
          reason: op.reason || (
            wasCreated
              ? "Nouveau produit créé via import IA"
              : input.source === "file"
              ? "Import fichier IA"
              : "Commande vocale/texte IA"
          ),
        });

        // Auto-alert if stock is low
        if (newQuantity <= product.alertThreshold) {
          const alertType = newQuantity === 0 ? "OUT_OF_STOCK" : "LOW_STOCK";
          const message = newQuantity === 0
            ? `⚠️ "${product.name}" est en rupture de stock`
            : `⚠️ Stock bas : "${product.name}" (${newQuantity} restants)`;
          await db.createNotification({
            userId: ctx.user.id,
            productId,
            type: alertType,
            message,
            isRead: 0,
          });
        }

        results.push({
          productId,
          productName: product.name,
          newQuantity,
          success: true,
          wasCreated,
        });
      }

      const createdCount = results.filter(r => r.wasCreated).length;
      const updatedCount = results.filter(r => !r.wasCreated).length;

      return { results, appliedCount: results.length, createdCount, updatedCount };
    }),

  /**
   * Analyze an image (photo of invoice, delivery note, handwritten table)
   * using vision LLM and return detected stock operations + new products.
   */
  analyzeImage: protectedProcedure
    .input(z.object({
      imageBase64: z.string().min(1), // base64 data URL (data:image/jpeg;base64,...)
      language: z.enum(["fr", "en"]).default("fr"),
    }))
    .mutation(async ({ ctx, input }) => {
      const userProducts = await db.getUserProducts(ctx.user.id);
      const productList = userProducts.length > 0
        ? userProducts.map(p => `- ID:${p.id} | "${p.name}" (stock: ${p.quantity})`).join("\n")
        : "(aucun produit encore)";

      const systemPrompt = input.language === "fr"
        ? `Tu es un assistant de gestion de stock pour petits commerces africains.
Tu analyses une image (photo de facture, bon de livraison, tableau manuscrit, étiquette) et tu identifies les mouvements de stock.
Tu réponds UNIQUEMENT en JSON valide.

Produits existants dans le stock:
${productList}

Règles:
- Cherche des noms de produits, quantités, et le sens du mouvement (entrée/sortie)
- "reçu", "acheté", "livré", "entrée", "achat" → type: "IN"
- "vendu", "sorti", "sortie", "vente" → type: "OUT"
- Si le sens n'est pas clair, suppose "IN" (réception de marchandise)
- Fais correspondre les noms avec les produits existants (approximation tolérée)
- Si le produit N'EXISTE PAS: isNewProduct: true, matched: false, productId: null
- Si le produit EXISTE: isNewProduct: false, matched: true, productId: son ID
- Propose un seuil d'alerte pour les nouveaux produits (environ 10-20% de la quantité)
- Inclus dans "source" le texte original lu sur l'image`
        : `You are a stock management assistant for small African businesses.
You analyze an image (photo of invoice, delivery note, handwritten table, label) and identify stock movements.
You respond ONLY with valid JSON.

Existing products in stock:
${productList}

Rules:
- Look for product names, quantities, and movement direction (in/out)
- "received", "bought", "delivered", "entry", "purchase" → type: "IN"
- "sold", "removed", "exit", "sale" → type: "OUT"
- If direction is unclear, assume "IN" (receiving goods)
- Match names with existing products (approximate matching allowed)
- If product DOESN'T EXIST: isNewProduct: true, matched: false, productId: null
- If product EXISTS: isNewProduct: false, matched: true, productId: its ID
- Suggest alert threshold for new products (about 10-20% of quantity)
- Include in "source" the original text read from the image`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyse cette image et retourne toutes les opérations de stock détectées.\n\nFormat: {"operations": [{"productId": number|null, "productName": "string", "type": "IN"|"OUT", "quantity": number, "matched": boolean, "isNewProduct": boolean, "suggestedPurchasePrice": number|null, "suggestedSalePrice": number|null, "suggestedAlertThreshold": number, "source": "string"}]}`,
              },
              {
                type: "image_url",
                image_url: { url: input.imageBase64, detail: "high" },
              },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "image_stock_operations",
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
                      isNewProduct: { type: "boolean" },
                      suggestedPurchasePrice: { type: ["number", "null"] },
                      suggestedSalePrice: { type: ["number", "null"] },
                      suggestedAlertThreshold: { type: "integer" },
                      source: { type: "string" },
                    },
                    required: ["productId", "productName", "type", "quantity", "matched", "isNewProduct", "suggestedPurchasePrice", "suggestedSalePrice", "suggestedAlertThreshold", "source"],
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
      const operations: DetectedOperation[] = parsed.operations || [];

      return {
        operations,
        existingOps: operations.filter(op => !op.isNewProduct),
        newProductOps: operations.filter(op => op.isNewProduct),
      };
    }),

  /**
   * Transcribe voice audio and analyze the command.
   * Accepts a base64-encoded audio blob (webm/mp4/wav/ogg).
   */
  transcribeAndAnalyze: protectedProcedure
    .input(z.object({
      audioBase64: z.string().min(1),
      mimeType: z.string().default("audio/webm"),
      language: z.enum(["fr", "en"]).default("fr"),
    }))
    .mutation(async ({ ctx, input }) => {
      // 1. Decode base64 audio and upload to S3
      const audioBuffer = Buffer.from(input.audioBase64, "base64");
      const ext = input.mimeType.includes("mp4") ? "mp4"
        : input.mimeType.includes("wav") ? "wav"
        : input.mimeType.includes("ogg") ? "ogg"
        : "webm";
      const fileKey = `voice/${ctx.user.id}-${Date.now()}.${ext}`;
      const { url: audioUrl } = await storagePut(fileKey, audioBuffer, input.mimeType);

      // 2. Transcribe with Whisper
      const transcription = await transcribeAudio({
        audioUrl,
        language: input.language,
        prompt: input.language === "fr"
          ? "Commande de gestion de stock en français"
          : "Stock management command in English",
      });

      if ("error" in transcription) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: transcription.error,
        });
      }

      const transcript = transcription.text?.trim() ?? "";
      if (!transcript) {
        return { transcript: "", operations: [], existingOps: [], newProductOps: [] };
      }

      // 3. Analyze the transcribed text as a stock command
      const userProducts = await db.getUserProducts(ctx.user.id);
      const operations = await parseNaturalCommand(transcript, userProducts, input.language);

      return {
        transcript,
        operations,
        existingOps: operations.filter(op => !op.isNewProduct),
        newProductOps: operations.filter(op => op.isNewProduct),
      };
    }),

  /**
   * Analyze file content (CSV/Excel text) and return detected stock operations + new products.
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

      const existingOps = operations.filter(op => !op.isNewProduct);
      const newProductOps = operations.filter(op => op.isNewProduct);

      return {
        operations,
        existingOps,
        newProductOps,
        fileName: input.fileName,
      };
    }),
});
