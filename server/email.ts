/**
 * STOKI - Système d'alertes par email
 * Envoie des notifications email lors de ruptures de stock ou seuils critiques
 */

import { Resend } from "resend";

// Initialiser Resend avec la clé API (à ajouter en env)
const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

export interface AlertEmailData {
  userEmail: string;
  userName: string;
  productName: string;
  currentQuantity: number;
  alertThreshold: number;
  unit: string;
  alertType: "OUT_OF_STOCK" | "LOW_STOCK";
  language: "fr" | "en";
}

/**
 * Envoie un email d'alerte pour un produit en rupture ou stock bas
 */
export async function sendAlertEmail(data: AlertEmailData): Promise<boolean> {
  if (!resend || !resendApiKey) {
    console.warn("[Email] Resend non configuré (RESEND_API_KEY manquante)");
    return false;
  }

  try {
    const isOutOfStock = data.alertType === "OUT_OF_STOCK";
    const isEnglish = data.language === "en";

    // Construire le sujet et le contenu selon la langue
    const subject = isEnglish
      ? isOutOfStock
        ? `🔴 STOKI Alert: ${data.productName} is out of stock`
        : `🟠 STOKI Alert: ${data.productName} is running low`
      : isOutOfStock
      ? `🔴 Alerte STOKI : ${data.productName} est en rupture`
      : `🟠 Alerte STOKI : ${data.productName} est en stock bas`;

    let htmlContent: string;
    let textContent: string;

    if (isEnglish) {
      textContent = `Hello ${data.userName},\n\n${
        isOutOfStock
          ? `Your product "${data.productName}" is OUT OF STOCK!`
          : `Your product "${data.productName}" is running low.`
      }\n\nCurrent quantity: ${data.currentQuantity} ${data.unit}\nAlert threshold: ${data.alertThreshold} ${data.unit}\n\nPlease reorder as soon as possible.\n\nBest regards,\nSTOKI Team`;

      htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: ${isOutOfStock ? "#dc2626" : "#ea580c"};">
            ${isOutOfStock ? "🔴 Stock Alert" : "🟠 Low Stock Alert"}
          </h2>
          <p>Hello <strong>${data.userName}</strong>,</p>
          <p style="font-size: 16px; color: #333;">
            ${
              isOutOfStock
                ? `Your product <strong>"${data.productName}"</strong> is <strong style="color: #dc2626;">OUT OF STOCK!</strong>`
                : `Your product <strong>"${data.productName}"</strong> is <strong style="color: #ea580c;">running low.</strong>`
            }
          </p>
          <div style="background-color: ${isOutOfStock ? "#fee2e2" : "#fef3c7"}; padding: 16px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 8px 0;"><strong>Current quantity:</strong> ${data.currentQuantity} ${data.unit}</p>
            <p style="margin: 8px 0;"><strong>Alert threshold:</strong> ${data.alertThreshold} ${data.unit}</p>
          </div>
          <p style="color: #666;">Please reorder as soon as possible to avoid stockouts.</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            This is an automated alert from STOKI. If you have any questions, please contact our support.
          </p>
        </div>
      `;
    } else {
      textContent = `Bonjour ${data.userName},\n\n${
        isOutOfStock
          ? `Votre produit "${data.productName}" est EN RUPTURE DE STOCK !`
          : `Votre produit "${data.productName}" est en stock bas.`
      }\n\nQuantité actuelle : ${data.currentQuantity} ${data.unit}\nSeuil d'alerte : ${data.alertThreshold} ${data.unit}\n\nVeuillez réapprovisionner dès que possible.\n\nCordialement,\nL'équipe STOKI`;

      htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: ${isOutOfStock ? "#dc2626" : "#ea580c"};">
            ${isOutOfStock ? "🔴 Alerte Rupture" : "🟠 Alerte Stock Bas"}
          </h2>
          <p>Bonjour <strong>${data.userName}</strong>,</p>
          <p style="font-size: 16px; color: #333;">
            ${
              isOutOfStock
                ? `Votre produit <strong>"${data.productName}"</strong> est <strong style="color: #dc2626;">EN RUPTURE DE STOCK !</strong>`
                : `Votre produit <strong>"${data.productName}"</strong> est <strong style="color: #ea580c;">en stock bas.</strong>`
            }
          </p>
          <div style="background-color: ${isOutOfStock ? "#fee2e2" : "#fef3c7"}; padding: 16px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 8px 0;"><strong>Quantité actuelle :</strong> ${data.currentQuantity} ${data.unit}</p>
            <p style="margin: 8px 0;"><strong>Seuil d'alerte :</strong> ${data.alertThreshold} ${data.unit}</p>
          </div>
          <p style="color: #666;">Veuillez réapprovisionner dès que possible pour éviter les ruptures.</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            Ceci est une alerte automatique de STOKI. Pour toute question, veuillez contacter notre support.
          </p>
        </div>
      `;
    }

    const response = await resend.emails.send({
      from: "alerts@stoki.app",
      to: data.userEmail,
      subject,
      html: htmlContent,
      text: textContent,
    });

    if (response.error) {
      console.error("[Email] Erreur lors de l'envoi:", response.error);
      return false;
    }

    console.log(`[Email] Alerte envoyée à ${data.userEmail} pour ${data.productName}`);
    return true;
  } catch (error) {
    console.error("[Email] Exception lors de l'envoi d'email:", error);
    return false;
  }
}

/**
 * Envoie un email de rapport hebdomadaire
 */
export async function sendWeeklyReportEmail(
  userEmail: string,
  userName: string,
  movementCount: number,
  alertCount: number,
  productCount: number,
  language: "fr" | "en"
): Promise<boolean> {
  if (!resend || !resendApiKey) {
    console.warn("[Email] Resend non configuré (RESEND_API_KEY manquante)");
    return false;
  }

  try {
    const isEnglish = language === "en";

    const subject = isEnglish
      ? "📊 Your STOKI Weekly Report"
      : "📊 Votre rapport hebdomadaire STOKI";

    let htmlContent: string;
    let textContent: string;

    if (isEnglish) {
      textContent = `Hello ${userName},\n\nHere's your weekly STOKI report:\n\n• ${movementCount} stock movement(s) recorded\n• ${alertCount} product(s) in alert\n• ${productCount} product(s) in inventory\n\n${
        alertCount > 0
          ? `⚠️ ${alertCount} product(s) need(s) your attention. Check your dashboard!`
          : "✅ All products are well stocked. Keep it up!"
      }\n\nBest regards,\nSTOKI Team`;

      htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #3b82f6;">📊 Weekly Report</h2>
          <p>Hello <strong>${userName}</strong>,</p>
          <p>Here's your weekly STOKI summary:</p>
          <div style="background-color: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 12px 0;"><strong>📦 Stock movements:</strong> ${movementCount}</p>
            <p style="margin: 12px 0;"><strong>⚠️ Products in alert:</strong> ${alertCount}</p>
            <p style="margin: 12px 0;"><strong>📊 Total products:</strong> ${productCount}</p>
          </div>
          <div style="background-color: ${alertCount > 0 ? "#fef3c7" : "#dcfce7"}; padding: 16px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; color: ${alertCount > 0 ? "#92400e" : "#166534"};">
              ${
                alertCount > 0
                  ? `⚠️ ${alertCount} product(s) need(s) your attention. Check your dashboard!`
                  : "✅ All products are well stocked. Keep it up!"
              }
            </p>
          </div>
        </div>
      `;
    } else {
      textContent = `Bonjour ${userName},\n\nVoici votre rapport hebdomadaire STOKI :\n\n• ${movementCount} mouvement(s) de stock enregistré(s)\n• ${alertCount} produit(s) en alerte\n• ${productCount} produit(s) dans votre inventaire\n\n${
        alertCount > 0
          ? `⚠️ ${alertCount} produit(s) nécessite(nt) votre attention. Consultez votre tableau de bord !`
          : "✅ Tous vos produits sont bien approvisionnés. Continuez comme ça !"
      }\n\nCordialement,\nL'équipe STOKI`;

      htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #3b82f6;">📊 Rapport Hebdomadaire</h2>
          <p>Bonjour <strong>${userName}</strong>,</p>
          <p>Voici votre résumé hebdomadaire STOKI :</p>
          <div style="background-color: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 12px 0;"><strong>📦 Mouvements de stock :</strong> ${movementCount}</p>
            <p style="margin: 12px 0;"><strong>⚠️ Produits en alerte :</strong> ${alertCount}</p>
            <p style="margin: 12px 0;"><strong>📊 Total produits :</strong> ${productCount}</p>
          </div>
          <div style="background-color: ${alertCount > 0 ? "#fef3c7" : "#dcfce7"}; padding: 16px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; color: ${alertCount > 0 ? "#92400e" : "#166534"};">
              ${
                alertCount > 0
                  ? `⚠️ ${alertCount} produit(s) nécessite(nt) votre attention. Consultez votre tableau de bord !`
                  : "✅ Tous vos produits sont bien approvisionnés. Continuez comme ça !"
              }
            </p>
          </div>
        </div>
      `;
    }

    const response = await resend.emails.send({
      from: "reports@stoki.app",
      to: userEmail,
      subject,
      html: htmlContent,
      text: textContent,
    });

    if (response.error) {
      console.error("[Email] Erreur lors de l'envoi du rapport:", response.error);
      return false;
    }

    console.log(`[Email] Rapport hebdomadaire envoyé à ${userEmail}`);
    return true;
  } catch (error) {
    console.error("[Email] Exception lors de l'envoi du rapport:", error);
    return false;
  }
}
