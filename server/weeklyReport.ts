/**
 * STOKI - Rapport hebdomadaire automatique
 * Génère chaque lundi matin un résumé de la semaine pour chaque utilisateur actif.
 * Ce service est lancé au démarrage du serveur et planifie un cron interne.
 */

import * as db from "./db";
import { getDb } from "./db";
import { users, stockMovements, products } from "../drizzle/schema";
import { eq, gte, and, sql } from "drizzle-orm";
import { notifyOwner } from "./_core/notification";
import { sendWeeklyReportEmail } from "./email";

/**
 * Génère et enregistre les notifications de rapport hebdomadaire pour tous les utilisateurs.
 */
export async function generateWeeklyReports(): Promise<void> {
  console.log("[WeeklyReport] Génération des rapports hebdomadaires...");

  const database = await getDb();
  if (!database) {
    console.warn("[WeeklyReport] Base de données non disponible, rapport annulé.");
    return;
  }

  // Récupérer tous les utilisateurs
  const allUsers = await database.select({ id: users.id, name: users.name, email: users.email, language: users.language }).from(users);

  if (allUsers.length === 0) {
    console.log("[WeeklyReport] Aucun utilisateur trouvé.");
    return;
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  let reportsGenerated = 0;

  for (const user of allUsers) {
    try {
      // Compter les mouvements de la semaine
      const weekMovements = await database
        .select({ count: sql<number>`COUNT(*)` })
        .from(stockMovements)
        .where(and(eq(stockMovements.userId, user.id), gte(stockMovements.createdAt, sevenDaysAgo)));

      const movementCount = Number(weekMovements[0]?.count ?? 0);

      // Compter les produits en alerte
      const alertProducts = await database
        .select({ count: sql<number>`COUNT(*)` })
        .from(products)
        .where(
          and(
            eq(products.userId, user.id),
            sql`${products.quantity} <= ${products.alertThreshold}`
          )
        );

      const alertCount = Number(alertProducts[0]?.count ?? 0);

      // Compter le total de produits
      const totalProducts = await database
        .select({ count: sql<number>`COUNT(*)` })
        .from(products)
        .where(eq(products.userId, user.id));

      const productCount = Number(totalProducts[0]?.count ?? 0);

      // Ne générer un rapport que si l'utilisateur a des produits
      if (productCount === 0) continue;

      const isEnglish = user.language === "en";

      // Construire le message selon la langue
      const title = isEnglish ? "📊 Weekly STOKI Report" : "📊 Rapport hebdomadaire STOKI";

      let message: string;
      if (isEnglish) {
        message = `This week's summary:\n• ${movementCount} stock movement${movementCount !== 1 ? "s" : ""} recorded\n• ${alertCount} product${alertCount !== 1 ? "s" : ""} in alert (low stock or out of stock)\n• ${productCount} product${productCount !== 1 ? "s" : ""} in your inventory`;
        if (alertCount > 0) {
          message += `\n\n⚠️ ${alertCount} product${alertCount !== 1 ? "s need" : " needs"} your attention. Check your dashboard!`;
        } else {
          message += "\n\n✅ All products are well stocked. Keep it up!";
        }
      } else {
        message = `Résumé de la semaine :\n• ${movementCount} mouvement${movementCount !== 1 ? "s" : ""} de stock enregistré${movementCount !== 1 ? "s" : ""}\n• ${alertCount} produit${alertCount !== 1 ? "s" : ""} en alerte (stock bas ou rupture)\n• ${productCount} produit${productCount !== 1 ? "s" : ""} dans votre inventaire`;
        if (alertCount > 0) {
          message += `\n\n⚠️ ${alertCount} produit${alertCount !== 1 ? "s nécessitent" : " nécessite"} votre attention. Consultez votre tableau de bord !`;
        } else {
          message += "\n\n✅ Tous vos produits sont bien approvisionnés. Continuez comme ça !";
        }
      }

      // Créer la notification in-app
      await db.createNotification({
        userId: user.id,
        type: "system",
        title,
        message,
      });

      // Envoyer un email si l'utilisateur a un email
      if (user.email) {
        await sendWeeklyReportEmail(
          user.email,
          user.name || "User",
          movementCount,
          alertCount,
          productCount,
          user.language || "fr"
        ).catch(err => console.error(`[Email] Erreur envoi rapport pour user ${user.id}:`, err));
      }

      // Sauvegarder le rapport dans l'historique
      const now = new Date();
      await db.createReport({
        userId: user.id,
        type: "automatic",
        movementCount,
        alertCount,
        productCount,
        periodStart: sevenDaysAgo,
        periodEnd: now,
      });

      reportsGenerated++;
    } catch (error) {
      console.error(`[WeeklyReport] Erreur pour l'utilisateur ${user.id}:`, error);
    }
  }

  console.log(`[WeeklyReport] ${reportsGenerated} rapport(s) généré(s) sur ${allUsers.length} utilisateur(s).`);

  // Notifier le propriétaire de l'app
  try {
    await notifyOwner({
      title: "STOKI - Rapports hebdomadaires générés",
      content: `${reportsGenerated} rapport(s) hebdomadaire(s) envoyé(s) à ${allUsers.length} utilisateur(s).`,
    });
  } catch {
    // Ignorer les erreurs de notification propriétaire
  }
}

/**
 * Démarre le planificateur de rapport hebdomadaire.
 * Vérifie toutes les heures si on est lundi matin (entre 7h et 8h UTC) et génère les rapports.
 */
export function startWeeklyReportScheduler(): void {
  // Vérification initiale au démarrage
  checkAndGenerateReport();

  // Vérifier toutes les heures
  setInterval(checkAndGenerateReport, 60 * 60 * 1000);

  console.log("[WeeklyReport] Planificateur démarré (vérification toutes les heures).");
}

// Timestamp du dernier rapport généré (pour éviter les doublons)
let lastReportDate: string | null = null;

async function checkAndGenerateReport(): Promise<void> {
  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0=Dimanche, 1=Lundi
  const hour = now.getUTCHours();

  // Générer le rapport le lundi entre 7h00 et 8h00 UTC
  if (dayOfWeek === 1 && hour === 7) {
    const todayKey = now.toISOString().split("T")[0]; // "2026-03-16"

    if (lastReportDate === todayKey) {
      // Rapport déjà généré aujourd'hui
      return;
    }

    lastReportDate = todayKey;
    await generateWeeklyReports();
  }
}
