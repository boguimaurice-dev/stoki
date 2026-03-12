/**
 * Paystack Webhook Handler
 * Gère les événements Paystack pour automatiser l'activation/désactivation des abonnements.
 *
 * Événements gérés :
 * - charge.success          → Paiement unique réussi → activer l'abonnement
 * - subscription.create     → Abonnement récurrent créé → activer
 * - subscription.not_renew  → Abonnement annulé → marquer comme cancelled
 * - invoice.payment_failed  → Échec de paiement → notifier le commerçant
 * - invoice.update          → Renouvellement réussi → prolonger l'abonnement
 */

import { createHmac } from "crypto";
import type { Request, Response } from "express";
import * as db from "./db";

// Durées des plans en mois
const PLAN_DURATIONS: Record<string, number> = {
  monthly: 1,
  quarterly: 3,
  trial: 0,
};

/**
 * Vérifie la signature HMAC-SHA512 de Paystack.
 * Retourne true si la signature est valide.
 */
function verifyPaystackSignature(body: string, signature: string, secretKey: string): boolean {
  const hash = createHmac("sha512", secretKey).update(body).digest("hex");
  return hash === signature;
}

/**
 * Calcule la date de fin d'un abonnement à partir de maintenant.
 */
function computeEndDate(plan: string): Date {
  const months = PLAN_DURATIONS[plan] ?? 1;
  const end = new Date();
  end.setMonth(end.getMonth() + months);
  return end;
}

/**
 * Extrait le plan depuis les métadonnées Paystack ou le code de plan.
 */
function extractPlan(data: Record<string, unknown>): "monthly" | "quarterly" | "trial" {
  const meta = data.metadata as Record<string, unknown> | undefined;
  const planFromMeta = meta?.plan as string | undefined;
  const planCode = (data.plan as Record<string, unknown> | undefined)?.plan_code as string | undefined;

  if (planFromMeta === "quarterly" || planCode?.includes("quarterly")) return "quarterly";
  if (planFromMeta === "monthly" || planCode?.includes("monthly")) return "monthly";
  return "monthly"; // défaut
}

/**
 * Gestionnaire principal du webhook Paystack.
 * Enregistré comme route Express dans server/_core/index.ts
 */
export async function paystackWebhookHandler(req: Request, res: Response): Promise<void> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    console.error("[Webhook] PAYSTACK_SECRET_KEY not configured");
    res.status(500).json({ error: "Webhook not configured" });
    return;
  }

  // Vérification de la signature
  const signature = req.headers["x-paystack-signature"] as string | undefined;
  const rawBody = JSON.stringify(req.body); // Express a déjà parsé le JSON

  if (!signature || !verifyPaystackSignature(rawBody, signature, secretKey)) {
    console.warn("[Webhook] Invalid Paystack signature");
    res.status(401).json({ error: "Invalid signature" });
    return;
  }

  const event = req.body as { event: string; data: Record<string, unknown> };
  console.log(`[Webhook] Received event: ${event.event}`);

  try {
    switch (event.event) {
      case "charge.success":
        await handleChargeSuccess(event.data);
        break;

      case "subscription.create":
        await handleSubscriptionCreate(event.data);
        break;

      case "subscription.not_renew":
        await handleSubscriptionNotRenew(event.data);
        break;

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data);
        break;

      case "invoice.update":
        // Renouvellement réussi
        if ((event.data.paid as boolean) === true) {
          await handleInvoiceRenewed(event.data);
        }
        break;

      default:
        console.log(`[Webhook] Unhandled event: ${event.event}`);
    }

    // Paystack attend un 200 rapide
    res.status(200).json({ received: true });
  } catch (error) {
    console.error(`[Webhook] Error processing event ${event.event}:`, error);
    // On répond 200 quand même pour éviter les retries Paystack sur des erreurs internes
    res.status(200).json({ received: true, error: "Internal processing error" });
  }
}

/**
 * charge.success : Paiement unique réussi (cas d'un premier abonnement via checkout)
 */
async function handleChargeSuccess(data: Record<string, unknown>): Promise<void> {
  const reference = data.reference as string;
  const customerCode = (data.customer as Record<string, unknown> | undefined)?.customer_code as string | undefined;
  const meta = data.metadata as Record<string, unknown> | undefined;
  const userId = meta?.userId as number | undefined;

  if (!userId) {
    console.warn("[Webhook] charge.success: no userId in metadata, reference:", reference);
    return;
  }

  const plan = extractPlan(data);
  const now = new Date();
  const endDate = computeEndDate(plan);

  await db.upsertSubscription({
    userId,
    plan,
    status: "active",
    paystackRef: reference,
    paystackCustomerCode: customerCode,
    startDate: now,
    endDate,
  });

  // Notification in-app
  await db.createNotification({
    userId,
    type: "system",
    title: "Abonnement activé ✅",
    message: `Votre abonnement ${plan === "monthly" ? "mensuel" : "trimestriel"} STOKI est maintenant actif jusqu'au ${endDate.toLocaleDateString("fr-FR")}.`,
  });

  console.log(`[Webhook] Subscription activated for userId=${userId}, plan=${plan}, until=${endDate.toISOString()}`);
}

/**
 * subscription.create : Abonnement récurrent Paystack créé
 */
async function handleSubscriptionCreate(data: Record<string, unknown>): Promise<void> {
  const customerCode = (data.customer as Record<string, unknown> | undefined)?.customer_code as string | undefined;
  if (!customerCode) return;

  const existing = await db.getUserByPaystackCustomerCode(customerCode);
  if (!existing) {
    console.warn("[Webhook] subscription.create: no user found for customerCode:", customerCode);
    return;
  }

  const plan = extractPlan(data);
  const now = new Date();
  const endDate = computeEndDate(plan);

  await db.upsertSubscription({
    userId: existing.userId,
    plan,
    status: "active",
    paystackRef: (data.email_token as string) || undefined,
    paystackCustomerCode: customerCode,
    startDate: now,
    endDate,
  });

  await db.createNotification({
    userId: existing.userId,
    type: "system",
    title: "Abonnement récurrent activé ✅",
    message: `Votre abonnement ${plan === "monthly" ? "mensuel" : "trimestriel"} STOKI a été renouvelé automatiquement jusqu'au ${endDate.toLocaleDateString("fr-FR")}.`,
  });

  console.log(`[Webhook] Recurring subscription created for userId=${existing.userId}`);
}

/**
 * subscription.not_renew : Abonnement annulé ou non renouvelé
 */
async function handleSubscriptionNotRenew(data: Record<string, unknown>): Promise<void> {
  const customerCode = (data.customer as Record<string, unknown> | undefined)?.customer_code as string | undefined;
  if (!customerCode) return;

  const existing = await db.getUserByPaystackCustomerCode(customerCode);
  if (!existing) return;

  const currentSub = await db.getUserSubscription(existing.userId);
  if (!currentSub) return;

  await db.upsertSubscription({
    userId: existing.userId,
    plan: currentSub.plan,
    status: "cancelled",
    paystackRef: currentSub.paystackRef ?? undefined,
    paystackCustomerCode: customerCode,
    startDate: currentSub.startDate ?? undefined,
    endDate: currentSub.endDate ?? undefined,
  });

  await db.createNotification({
    userId: existing.userId,
    type: "system",
    title: "Abonnement annulé",
    message: "Votre abonnement STOKI ne sera pas renouvelé. Vous pouvez vous réabonner à tout moment depuis les Paramètres.",
  });

  console.log(`[Webhook] Subscription cancelled for userId=${existing.userId}`);
}

/**
 * invoice.payment_failed : Échec de paiement lors d'un renouvellement
 */
async function handleInvoicePaymentFailed(data: Record<string, unknown>): Promise<void> {
  const customerCode = (data.customer as Record<string, unknown> | undefined)?.customer_code as string | undefined;
  if (!customerCode) return;

  const existing = await db.getUserByPaystackCustomerCode(customerCode);
  if (!existing) return;

  await db.createNotification({
    userId: existing.userId,
    type: "system",
    title: "⚠️ Échec de paiement",
    message: "Le renouvellement de votre abonnement STOKI a échoué. Veuillez mettre à jour votre moyen de paiement dans les Paramètres.",
  });

  console.log(`[Webhook] Payment failed for userId=${existing.userId}`);
}

/**
 * invoice.update (paid=true) : Renouvellement automatique réussi
 */
async function handleInvoiceRenewed(data: Record<string, unknown>): Promise<void> {
  const customerCode = (data.customer as Record<string, unknown> | undefined)?.customer_code as string | undefined;
  if (!customerCode) return;

  const existing = await db.getUserByPaystackCustomerCode(customerCode);
  if (!existing) return;

  const currentSub = await db.getUserSubscription(existing.userId);
  if (!currentSub) return;

  const plan = currentSub.plan as "monthly" | "quarterly" | "trial";
  const now = new Date();
  const endDate = computeEndDate(plan);

  await db.upsertSubscription({
    userId: existing.userId,
    plan,
    status: "active",
    paystackRef: currentSub.paystackRef ?? undefined,
    paystackCustomerCode: customerCode,
    startDate: now,
    endDate,
  });

  await db.createNotification({
    userId: existing.userId,
    type: "system",
    title: "Abonnement renouvelé ✅",
    message: `Votre abonnement STOKI a été renouvelé automatiquement jusqu'au ${endDate.toLocaleDateString("fr-FR")}.`,
  });

  console.log(`[Webhook] Subscription renewed for userId=${existing.userId}, until=${endDate.toISOString()}`);
}
