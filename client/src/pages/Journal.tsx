import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Download, FileText, TrendingUp, TrendingDown, RefreshCw, Package, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import jsPDF from "jspdf";

const PAGE_SIZE = 50;

type OperationType = "IN" | "OUT" | "ADJUSTMENT" | "INVENTORY" | "all";

const opLabels: Record<string, { fr: string; en: string; color: string }> = {
  IN:         { fr: "Entrée",     en: "In",        color: "bg-green-100 text-green-800" },
  OUT:        { fr: "Sortie",     en: "Out",        color: "bg-red-100 text-red-800" },
  ADJUSTMENT: { fr: "Ajustement", en: "Adjustment", color: "bg-yellow-100 text-yellow-800" },
  INVENTORY:  { fr: "Inventaire", en: "Inventory",  color: "bg-blue-100 text-blue-800" },
};

const sourceLabels: Record<string, { fr: string; en: string }> = {
  manual:    { fr: "Manuel",    en: "Manual" },
  inventory: { fr: "Inventaire",en: "Inventory" },
  creation:  { fr: "Création",  en: "Creation" },
  ai:        { fr: "IA",        en: "AI" },
};

function formatDate(d: string | Date, lang: string) {
  return new Date(d).toLocaleString(lang === "fr" ? "fr-FR" : "en-US", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatCurrency(val: string | null | undefined) {
  if (!val) return "—";
  const n = Number(val);
  if (isNaN(n)) return "—";
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 0 }) + " FCFA";
}

export default function Journal() {
  const { language } = useLanguage();
  const t = (fr: string, en: string) => language === "fr" ? fr : en;

  const [page, setPage] = useState(0);
  const [opType, setOpType] = useState<OperationType>("all");
  const [source, setSource] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const queryInput = useMemo(() => ({
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    operationType: opType !== "all" ? opType as "IN" | "OUT" | "ADJUSTMENT" | "INVENTORY" : undefined,
    source: source !== "all" ? source : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  }), [page, opType, source, dateFrom, dateTo]);

  const statsInput = useMemo(() => ({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  }), [dateFrom, dateTo]);

  const { data, isLoading } = trpc.journal.list.useQuery(queryInput);
  const { data: stats } = trpc.journal.stats.useQuery(statsInput);
  const { refetch: fetchExport, isFetching: isExporting } = trpc.journal.exportData.useQuery(
    { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined, operationType: opType !== "all" ? opType as "IN" | "OUT" | "ADJUSTMENT" | "INVENTORY" : undefined },
    { enabled: false }
  );

  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  // ── Export CSV ────────────────────────────────────────────────────────────────
  const handleExportCSV = async () => {
    const result = await fetchExport();
    const rows = result.data ?? [];
    if (rows.length === 0) {
      toast.error(t("Aucune donnée à exporter", "No data to export"));
      return;
    }
    const headers = ["Date", t("Produit", "Product"), t("Unité", "Unit"), t("Type", "Type"), t("Source", "Source"), t("Qté", "Qty"), t("Prix unit.", "Unit price"), t("Valeur totale", "Total value"), t("Stock avant", "Balance before"), t("Stock après", "Balance after"), t("Note", "Note")];
    const csvRows = rows.map(e => [
      formatDate(e.createdAt, language),
      e.productName,
      e.productUnit ?? "",
      opLabels[e.operationType]?.[language] ?? e.operationType,
      sourceLabels[e.source ?? ""]?.[language] ?? (e.source ?? ""),
      e.quantity,
      e.unitPrice ?? "",
      e.totalValue ?? "",
      e.balanceBefore,
      e.balanceAfter,
      (e.note ?? "").replace(/,/g, ";"),
    ].join(","));
    const csv = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `journal-stoki-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("CSV téléchargé", "CSV downloaded"));
  };

  // ── Export PDF ────────────────────────────────────────────────────────────────
  const handleExportPDF = async () => {
    const result = await fetchExport();
    const rows = result.data ?? [];
    if (rows.length === 0) {
      toast.error(t("Aucune donnée à exporter", "No data to export"));
      return;
    }

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();

    // En-tête
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, W, 22, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("STOKI — " + t("Cahier de Caisse", "Cash Book"), 14, 14);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(t("Généré le", "Generated on") + " " + new Date().toLocaleString(language === "fr" ? "fr-FR" : "en-US"), W - 14, 14, { align: "right" });

    // Statistiques
    doc.setTextColor(30, 30, 30);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    let y = 30;
    const statItems = [
      { label: t("Entrées (qté)", "In (qty)"), value: String(stats?.totalIn ?? 0) },
      { label: t("Sorties (qté)", "Out (qty)"), value: String(stats?.totalOut ?? 0) },
      { label: t("Valeur entrées", "In value"), value: formatCurrency(String(stats?.totalInValue ?? 0)) },
      { label: t("Valeur sorties", "Out value"), value: formatCurrency(String(stats?.totalOutValue ?? 0)) },
      { label: t("Nb opérations", "Operations"), value: String(rows.length) },
    ];
    statItems.forEach((s, i) => {
      const x = 14 + i * 52;
      doc.setFillColor(240, 244, 255);
      doc.roundedRect(x, y - 5, 48, 12, 2, 2, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.text(s.label, x + 4, y + 1);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text(s.value, x + 4, y + 6);
    });

    // Tableau
    y = 50;
    const cols = [
      { label: "Date", w: 30 },
      { label: t("Produit", "Product"), w: 45 },
      { label: t("Type", "Type"), w: 20 },
      { label: t("Source", "Source"), w: 20 },
      { label: t("Qté", "Qty"), w: 12 },
      { label: t("Prix unit.", "Unit price"), w: 25 },
      { label: t("Valeur", "Value"), w: 25 },
      { label: t("Stock avant", "Before"), w: 18 },
      { label: t("Stock après", "After"), w: 18 },
      { label: t("Note", "Note"), w: 50 },
    ];

    // Header du tableau
    doc.setFillColor(37, 99, 235);
    doc.rect(14, y, W - 28, 7, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    let cx = 14;
    cols.forEach(c => { doc.text(c.label, cx + 1, y + 5); cx += c.w; });
    y += 7;

    // Lignes
    doc.setFont("helvetica", "normal");
    rows.slice(0, 500).forEach((e, i) => {
      if (y > 190) { doc.addPage(); y = 15; }
      doc.setFillColor(i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 255 : 255);
      doc.rect(14, y, W - 28, 6, "F");
      doc.setTextColor(30, 30, 30);
      cx = 14;
      const cells = [
        formatDate(e.createdAt, language).slice(0, 16),
        e.productName.slice(0, 22),
        opLabels[e.operationType]?.[language] ?? e.operationType,
        sourceLabels[e.source ?? ""]?.[language] ?? (e.source ?? ""),
        String(e.quantity),
        e.unitPrice ? Number(e.unitPrice).toLocaleString("fr-FR") : "—",
        e.totalValue ? Number(e.totalValue).toLocaleString("fr-FR") : "—",
        String(e.balanceBefore),
        String(e.balanceAfter),
        (e.note ?? "").slice(0, 28),
      ];
      cells.forEach((cell, ci) => {
        doc.setFontSize(6.5);
        doc.text(cell, cx + 1, y + 4);
        cx += cols[ci].w;
      });
      y += 6;
    });

    // Pied de page
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7);
      doc.setTextColor(150);
      doc.text(`STOKI — ${t("Cahier de caisse", "Cash Book")} — Page ${i}/${pageCount}`, W / 2, 205, { align: "center" });
    }

    doc.save(`journal-stoki-${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success(t("PDF téléchargé", "PDF downloaded"));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link href="/settings">
            <Button variant="ghost" size="icon" className="shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-lg truncate">{t("Cahier de Caisse", "Cash Book")}</h1>
            <p className="text-xs text-muted-foreground">{t("Journal automatique de toutes vos opérations", "Automatic log of all your operations")}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={isExporting}>
              <Download className="h-4 w-4 mr-1" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={isExporting}>
              <FileText className="h-4 w-4 mr-1" />
              PDF
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-4 space-y-4">
        {/* Statistiques */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="border-green-200 bg-green-50">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-600" />
                <div>
                  <p className="text-xs text-green-700">{t("Entrées", "In")}</p>
                  <p className="font-bold text-green-800">{stats?.totalIn ?? 0} {t("unités", "units")}</p>
                  <p className="text-xs text-green-600">{formatCurrency(String(stats?.totalInValue ?? 0))}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-600" />
                <div>
                  <p className="text-xs text-red-700">{t("Sorties", "Out")}</p>
                  <p className="font-bold text-red-800">{stats?.totalOut ?? 0} {t("unités", "units")}</p>
                  <p className="text-xs text-red-600">{formatCurrency(String(stats?.totalOutValue ?? 0))}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="text-xs text-blue-700">{t("Solde net", "Net balance")}</p>
                  <p className="font-bold text-blue-800">{(stats?.totalIn ?? 0) - (stats?.totalOut ?? 0)} {t("unités", "units")}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-purple-200 bg-purple-50">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-purple-600" />
                <div>
                  <p className="text-xs text-purple-700">{t("Opérations", "Operations")}</p>
                  <p className="font-bold text-purple-800">{total}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filtres */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{t("Filtres", "Filters")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Select value={opType} onValueChange={v => { setOpType(v as OperationType); setPage(0); }}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder={t("Type d'opération", "Operation type")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("Tous les types", "All types")}</SelectItem>
                <SelectItem value="IN">{t("Entrées", "In")}</SelectItem>
                <SelectItem value="OUT">{t("Sorties", "Out")}</SelectItem>
                <SelectItem value="INVENTORY">{t("Inventaire", "Inventory")}</SelectItem>
                <SelectItem value="ADJUSTMENT">{t("Ajustement", "Adjustment")}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={source} onValueChange={v => { setSource(v); setPage(0); }}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder={t("Source", "Source")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("Toutes sources", "All sources")}</SelectItem>
                <SelectItem value="manual">{t("Manuel", "Manual")}</SelectItem>
                <SelectItem value="inventory">{t("Inventaire", "Inventory")}</SelectItem>
                <SelectItem value="creation">{t("Création produit", "Product creation")}</SelectItem>
                <SelectItem value="ai">{t("Assistant IA", "AI Assistant")}</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">{t("Du", "From")}</label>
              <Input type="date" className="h-8 text-xs" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(0); }} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">{t("Au", "To")}</label>
              <Input type="date" className="h-8 text-xs" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(0); }} />
            </div>
          </CardContent>
        </Card>

        {/* Tableau */}
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
                {t("Chargement...", "Loading...")}
              </div>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
                <Package className="h-8 w-8 opacity-30" />
                <p className="text-sm">{t("Aucune opération enregistrée", "No operations recorded")}</p>
                <p className="text-xs">{t("Les opérations de stock apparaîtront ici automatiquement", "Stock operations will appear here automatically")}</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-100 border-b">
                        <th className="text-left px-3 py-2 font-medium">{t("Date", "Date")}</th>
                        <th className="text-left px-3 py-2 font-medium">{t("Produit", "Product")}</th>
                        <th className="text-left px-3 py-2 font-medium">{t("Type", "Type")}</th>
                        <th className="text-left px-3 py-2 font-medium">{t("Source", "Source")}</th>
                        <th className="text-right px-3 py-2 font-medium">{t("Qté", "Qty")}</th>
                        <th className="text-right px-3 py-2 font-medium">{t("Prix unit.", "Unit price")}</th>
                        <th className="text-right px-3 py-2 font-medium">{t("Valeur", "Value")}</th>
                        <th className="text-right px-3 py-2 font-medium">{t("Avant", "Before")}</th>
                        <th className="text-right px-3 py-2 font-medium">{t("Après", "After")}</th>
                        <th className="text-left px-3 py-2 font-medium">{t("Note", "Note")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((e, i) => (
                        <tr key={e.id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                          <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{formatDate(e.createdAt, language)}</td>
                          <td className="px-3 py-2 font-medium max-w-[140px] truncate">{e.productName}</td>
                          <td className="px-3 py-2">
                            <Badge className={`text-xs px-1.5 py-0 ${opLabels[e.operationType]?.color ?? "bg-gray-100 text-gray-700"}`}>
                              {opLabels[e.operationType]?.[language] ?? e.operationType}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">{sourceLabels[e.source ?? ""]?.[language] ?? (e.source ?? "—")}</td>
                          <td className="px-3 py-2 text-right font-mono">{Number(e.quantity).toFixed(2)} {e.productUnit}</td>
                          <td className="px-3 py-2 text-right font-mono">{e.unitPrice ? Number(e.unitPrice).toLocaleString("fr-FR") : "—"}</td>
                          <td className="px-3 py-2 text-right font-mono font-medium">{e.totalValue ? Number(e.totalValue).toLocaleString("fr-FR") + " F" : "—"}</td>
                          <td className="px-3 py-2 text-right text-muted-foreground">{Number(e.balanceBefore).toFixed(2)}</td>
                          <td className="px-3 py-2 text-right font-medium">{Number(e.balanceAfter).toFixed(2)}</td>
                          <td className="px-3 py-2 text-muted-foreground max-w-[120px] truncate">{e.note ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t">
                    <p className="text-xs text-muted-foreground">
                      {t("Affichage", "Showing")} {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} {t("sur", "of")} {total}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
