import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BarChart2,
  FileDown,
  ArrowLeft,
  AlertTriangle,
  Package,
  TrendingUp,
  Calendar,
  Loader2,
  ClipboardList,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";

type Report = {
  id: number;
  userId: number;
  type: "manual" | "automatic";
  movementCount: number;
  alertCount: number;
  productCount: number;
  periodStart: Date;
  periodEnd: Date;
  createdAt: Date;
};

function formatDate(date: Date | string, language: string): string {
  const d = new Date(date);
  return d.toLocaleDateString(language === "fr" ? "fr-FR" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(date: Date | string, language: string): string {
  const d = new Date(date);
  return d.toLocaleString(language === "fr" ? "fr-FR" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function exportReportToPDF(report: Report, language: string, userName?: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const isEn = language === "en";
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 20;

  // ── En-tête ──────────────────────────────────────────────────────────────
  doc.setFillColor(37, 99, 235); // bleu STOKI
  doc.rect(0, 0, pageW, 35, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("STOKI", margin, 16);

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(isEn ? "Inventory Management" : "Gestion d'Inventaire", margin, 24);

  doc.setFontSize(10);
  doc.text(
    isEn ? "Stock Report" : "Rapport de Stock",
    pageW - margin,
    16,
    { align: "right" }
  );
  doc.text(
    `${isEn ? "Generated" : "Généré le"} ${formatDateTime(report.createdAt, language)}`,
    pageW - margin,
    24,
    { align: "right" }
  );

  // ── Infos générales ───────────────────────────────────────────────────────
  doc.setTextColor(30, 30, 30);
  let y = 50;

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(isEn ? "Report Summary" : "Résumé du Rapport", margin, y);
  y += 8;

  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, pageW - margin, y);
  y += 8;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);

  const infoRows = [
    [isEn ? "Report type" : "Type de rapport", report.type === "manual" ? (isEn ? "Manual" : "Manuel") : (isEn ? "Automatic (weekly)" : "Automatique (hebdomadaire)")],
    [isEn ? "Period" : "Période", `${formatDate(report.periodStart, language)} → ${formatDate(report.periodEnd, language)}`],
    [isEn ? "Generated on" : "Généré le", formatDateTime(report.createdAt, language)],
    ...(userName ? [[isEn ? "User" : "Utilisateur", userName]] : []),
  ];

  for (const [label, value] of infoRows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text(`${label} :`, margin, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 30, 30);
    doc.text(value, margin + 45, y);
    y += 7;
  }

  y += 6;

  // ── Statistiques clés ─────────────────────────────────────────────────────
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 30, 30);
  doc.text(isEn ? "Key Statistics" : "Statistiques Clés", margin, y);
  y += 8;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, pageW - margin, y);
  y += 10;

  const stats = [
    {
      label: isEn ? "Stock movements (last 7 days)" : "Mouvements de stock (7 derniers jours)",
      value: report.movementCount.toString(),
      color: [37, 99, 235] as [number, number, number],
    },
    {
      label: isEn ? "Products in alert (low stock / out of stock)" : "Produits en alerte (stock bas / rupture)",
      value: report.alertCount.toString(),
      color: report.alertCount > 0 ? ([239, 68, 68] as [number, number, number]) : ([34, 197, 94] as [number, number, number]),
    },
    {
      label: isEn ? "Total products in inventory" : "Total produits dans l'inventaire",
      value: report.productCount.toString(),
      color: [107, 114, 128] as [number, number, number],
    },
  ];

  const boxW = (pageW - margin * 2 - 10) / 3;
  let bx = margin;

  for (const stat of stats) {
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(bx, y, boxW, 28, 3, 3, "F");
    doc.setDrawColor(...stat.color);
    doc.setLineWidth(0.5);
    doc.roundedRect(bx, y, boxW, 28, 3, 3, "S");

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...stat.color);
    doc.text(stat.value, bx + boxW / 2, y + 13, { align: "center" });

    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 80);
    const lines = doc.splitTextToSize(stat.label, boxW - 4);
    doc.text(lines, bx + boxW / 2, y + 21, { align: "center" });

    bx += boxW + 5;
  }

  y += 38;

  // ── Analyse ───────────────────────────────────────────────────────────────
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 30, 30);
  doc.text(isEn ? "Analysis" : "Analyse", margin, y);
  y += 8;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, pageW - margin, y);
  y += 8;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);

  let analysis: string;
  if (isEn) {
    if (report.alertCount === 0) {
      analysis = `All ${report.productCount} products are well stocked. No immediate action required. ${report.movementCount} movement(s) were recorded during the period, reflecting normal activity.`;
    } else {
      analysis = `${report.alertCount} out of ${report.productCount} products require attention (low stock or out of stock). We recommend placing orders with your suppliers as soon as possible to avoid disruptions. ${report.movementCount} movement(s) were recorded during the period.`;
    }
  } else {
    if (report.alertCount === 0) {
      analysis = `Tous vos ${report.productCount} produits sont bien approvisionnés. Aucune action immédiate requise. ${report.movementCount} mouvement(s) ont été enregistrés sur la période, ce qui reflète une activité normale.`;
    } else {
      analysis = `${report.alertCount} produit(s) sur ${report.productCount} nécessitent votre attention (stock bas ou rupture). Nous vous recommandons de passer des commandes auprès de vos fournisseurs dès que possible pour éviter les ruptures. ${report.movementCount} mouvement(s) ont été enregistrés sur la période.`;
    }
  }

  const analysisLines = doc.splitTextToSize(analysis, pageW - margin * 2);
  doc.text(analysisLines, margin, y);
  y += analysisLines.length * 6 + 10;

  // ── Pied de page ──────────────────────────────────────────────────────────
  const footerY = doc.internal.pageSize.getHeight() - 15;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, footerY - 5, pageW - margin, footerY - 5);
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.setFont("helvetica", "normal");
  doc.text(
    isEn ? "Generated by STOKI - Intelligent Inventory Management" : "Généré par STOKI - Gestion d'Inventaire Intelligente",
    pageW / 2,
    footerY,
    { align: "center" }
  );

  const filename = `stoki-rapport-${new Date(report.createdAt).toISOString().split("T")[0]}.pdf`;
  doc.save(filename);
}

export default function ReportsHistory() {
  const { t, language } = useLanguage();
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [isExporting, setIsExporting] = useState<number | null>(null);

  const { data: reportsList, isLoading } = trpc.reports.list.useQuery();

  const handleExportPDF = async (report: Report) => {
    setIsExporting(report.id);
    try {
      await exportReportToPDF(report, language);
      toast.success(language === "fr" ? "PDF téléchargé avec succès !" : "PDF downloaded successfully!");
    } catch (err) {
      toast.error(language === "fr" ? "Erreur lors de la génération du PDF." : "Error generating PDF.");
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="container py-6 space-y-6 max-w-2xl pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/settings">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-primary" />
            {language === "fr" ? "Historique des rapports" : "Reports History"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {language === "fr"
              ? "Suivez l'évolution de votre stock semaine par semaine."
              : "Track your stock evolution week by week."}
          </p>
        </div>
      </div>

      {/* Liste des rapports */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : !reportsList || reportsList.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <BarChart2 className="w-12 h-12 mx-auto text-muted-foreground/40" />
            <p className="text-muted-foreground font-medium">
              {language === "fr"
                ? "Aucun rapport généré pour l'instant."
                : "No reports generated yet."}
            </p>
            <p className="text-sm text-muted-foreground">
              {language === "fr"
                ? "Générez votre premier rapport depuis les Paramètres."
                : "Generate your first report from Settings."}
            </p>
            <Link href="/settings">
              <Button variant="outline" size="sm" className="mt-2">
                {language === "fr" ? "Aller aux Paramètres" : "Go to Settings"}
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {(reportsList as Report[]).map((report) => (
            <Card
              key={report.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => setSelectedReport(report)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge
                        variant={report.type === "automatic" ? "secondary" : "default"}
                        className="text-xs"
                      >
                        {report.type === "automatic"
                          ? (language === "fr" ? "Automatique" : "Automatic")
                          : (language === "fr" ? "Manuel" : "Manual")}
                      </Badge>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(report.createdAt, language)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {language === "fr" ? "Période :" : "Period:"}{" "}
                      {formatDate(report.periodStart, language)} → {formatDate(report.periodEnd, language)}
                    </p>
                    {/* Métriques */}
                    <div className="flex items-center gap-4 mt-2">
                      <span className="flex items-center gap-1 text-sm font-medium text-blue-600">
                        <TrendingUp className="w-3.5 h-3.5" />
                        {report.movementCount}
                      </span>
                      <span className={`flex items-center gap-1 text-sm font-medium ${report.alertCount > 0 ? "text-red-500" : "text-green-600"}`}>
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {report.alertCount}
                      </span>
                      <span className="flex items-center gap-1 text-sm font-medium text-gray-600">
                        <Package className="w-3.5 h-3.5" />
                        {report.productCount}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExportPDF(report);
                    }}
                    disabled={isExporting === report.id}
                  >
                    {isExporting === report.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileDown className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Légende des métriques */}
      {reportsList && reportsList.length > 0 && (
        <div className="flex items-center gap-4 text-xs text-muted-foreground px-1">
          <span className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-blue-500" />
            {language === "fr" ? "Mouvements" : "Movements"}
          </span>
          <span className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-red-500" />
            {language === "fr" ? "Alertes" : "Alerts"}
          </span>
          <span className="flex items-center gap-1">
            <Package className="w-3 h-3 text-gray-500" />
            {language === "fr" ? "Produits" : "Products"}
          </span>
        </div>
      )}

      {/* Modal détail rapport */}
      <Dialog open={!!selectedReport} onOpenChange={() => setSelectedReport(null)}>
        <DialogContent className="max-w-sm mx-auto">
          {selectedReport && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <BarChart2 className="w-5 h-5 text-primary" />
                  {language === "fr" ? "Détail du rapport" : "Report Detail"}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                {/* Badges */}
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={selectedReport.type === "automatic" ? "secondary" : "default"}>
                    {selectedReport.type === "automatic"
                      ? (language === "fr" ? "Automatique" : "Automatic")
                      : (language === "fr" ? "Manuel" : "Manual")}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {formatDateTime(selectedReport.createdAt, language)}
                  </span>
                </div>

                {/* Période */}
                <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
                  <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
                    {language === "fr" ? "Période analysée" : "Analyzed period"}
                  </p>
                  <p>{formatDate(selectedReport.periodStart, language)} → {formatDate(selectedReport.periodEnd, language)}</p>
                </div>

                {/* Statistiques */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-2xl font-bold text-blue-600">{selectedReport.movementCount}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {language === "fr" ? "Mouvements" : "Movements"}
                    </p>
                  </div>
                  <div className={`rounded-lg border p-3 text-center ${selectedReport.alertCount > 0 ? "border-red-200 bg-red-50" : "border-green-200 bg-green-50"}`}>
                    <p className={`text-2xl font-bold ${selectedReport.alertCount > 0 ? "text-red-600" : "text-green-600"}`}>
                      {selectedReport.alertCount}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {language === "fr" ? "Alertes" : "Alerts"}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-2xl font-bold text-gray-700">{selectedReport.productCount}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {language === "fr" ? "Produits" : "Products"}
                    </p>
                  </div>
                </div>

                {/* Message d'état */}
                <div className={`rounded-lg p-3 text-sm ${selectedReport.alertCount > 0 ? "bg-amber-50 text-amber-800 border border-amber-200" : "bg-green-50 text-green-800 border border-green-200"}`}>
                  {selectedReport.alertCount > 0 ? (
                    <p>
                      ⚠️ {selectedReport.alertCount}{" "}
                      {language === "fr"
                        ? `produit(s) en alerte. Vérifiez votre tableau de bord.`
                        : `product(s) in alert. Check your dashboard.`}
                    </p>
                  ) : (
                    <p>
                      ✅ {language === "fr"
                        ? "Tous les produits sont bien approvisionnés."
                        : "All products are well stocked."}
                    </p>
                  )}
                </div>

                {/* Bouton PDF */}
                <Button
                  className="w-full"
                  onClick={() => {
                    setSelectedReport(null);
                    handleExportPDF(selectedReport);
                  }}
                  disabled={isExporting === selectedReport.id}
                >
                  {isExporting === selectedReport.id ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {language === "fr" ? "Génération..." : "Generating..."}
                    </>
                  ) : (
                    <>
                      <FileDown className="w-4 h-4 mr-2" />
                      {language === "fr" ? "Télécharger en PDF" : "Download as PDF"}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
