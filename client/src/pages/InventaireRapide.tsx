import { useState, useMemo, useCallback, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList,
  Search,
  Minus,
  Plus,
  RotateCcw,
  Save,
  CheckCircle2,
  Loader2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Filter,
  StickyNote,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type FilterMode = "all" | "modified" | "alert";

type ProductRow = {
  id: number;
  name: string;
  unit: string;
  originalQty: number;
  currentQty: number;
  alertThreshold: number;
  isDirty: boolean;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function InventaireRapide() {
  const { t } = useLanguage();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [initialized, setInitialized] = useState(false);

  // Load products
  const { data: products, isLoading } = trpc.products.list.useQuery();

  // Initialize rows once when products load
  useEffect(() => {
    if (products && !initialized) {
      setRows(
        products.map((p) => ({
          id: p.id,
          name: p.name,
          unit: p.unit || "pièce",
          originalQty: p.quantity,
          currentQty: p.quantity,
          alertThreshold: p.alertThreshold,
          isDirty: false,
        }))
      );
      setInitialized(true);
    }
  }, [products, initialized]);

  const batchUpdate = trpc.products.batchUpdateQuantities.useMutation();
  const utils = trpc.useUtils();

  // ─── Derived state ─────────────────────────────────────────────────────────
  const modifiedRows = useMemo(() => rows.filter((r) => r.isDirty), [rows]);

  const filteredRows = useMemo(() => {
    let result = rows;
    if (search.trim()) {
      result = result.filter((r) =>
        r.name.toLowerCase().includes(search.toLowerCase())
      );
    }
    if (filter === "modified") result = result.filter((r) => r.isDirty);
    if (filter === "alert") result = result.filter((r) => r.currentQty <= r.alertThreshold);
    return result;
  }, [rows, search, filter]);

  // ─── Handlers ──────────────────────────────────────────────────────────────

  const updateQty = useCallback((id: number, newQty: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, currentQty: Math.max(0, newQty), isDirty: Math.max(0, newQty) !== r.originalQty }
          : r
      )
    );
  }, []);

  const increment = useCallback((id: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, currentQty: r.currentQty + 1, isDirty: r.currentQty + 1 !== r.originalQty }
          : r
      )
    );
  }, []);

  const decrement = useCallback((id: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              currentQty: Math.max(0, r.currentQty - 1),
              isDirty: Math.max(0, r.currentQty - 1) !== r.originalQty,
            }
          : r
      )
    );
  }, []);

  const resetRow = useCallback((id: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, currentQty: r.originalQty, isDirty: false } : r
      )
    );
  }, []);

  const resetAll = () => {
    setRows((prev) =>
      prev.map((r) => ({ ...r, currentQty: r.originalQty, isDirty: false }))
    );
    setNote("");
    if (filter === "modified") setFilter("all");
    toast.info("Modifications réinitialisées");
  };

  const handleSave = async () => {
    if (modifiedRows.length === 0) {
      toast.info(t("quickInventoryNoChanges"));
      return;
    }

    try {
      const result = await batchUpdate.mutateAsync({
        updates: modifiedRows.map((r) => ({
          id: r.id,
          newQuantity: r.currentQty,
          previousQuantity: r.originalQty,
        })),
        note: note.trim() || undefined,
      });

      // Update original quantities after save
      setRows((prev) =>
        prev.map((r) => {
          const updated = result.results.find((res) => res.id === r.id);
          return updated ? { ...r, originalQty: r.currentQty, isDirty: false } : r;
        })
      );

      await utils.products.getDashboard.invalidate();
      await utils.products.list.invalidate();
      await utils.stockMovements.list.invalidate();

      toast.success(`${t("quickInventorySaved")} (${result.updatedCount} produit(s))`);
      setNote("");
      if (filter === "modified") setFilter("all");
    } catch {
      toast.error(t("error"));
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="container py-6 max-w-2xl pb-28">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold">{t("quickInventory")}</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>{t("noProducts")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-6 max-w-2xl pb-36">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
          <ClipboardList className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("quickInventory")}</h1>
          <p className="text-sm text-muted-foreground">{t("quickInventoryDesc")}</p>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-3 mb-4 mt-4">
        <div className="flex-1 bg-muted rounded-xl p-3 text-center">
          <p className="text-2xl font-bold text-foreground">{rows.length}</p>
          <p className="text-xs text-muted-foreground">{t("products")}</p>
        </div>
        <div className={`flex-1 rounded-xl p-3 text-center transition-colors ${
          modifiedRows.length > 0 ? "bg-primary/10" : "bg-muted"
        }`}>
          <p className={`text-2xl font-bold ${modifiedRows.length > 0 ? "text-primary" : "text-foreground"}`}>
            {modifiedRows.length}
          </p>
          <p className="text-xs text-muted-foreground">{t("quickInventoryModified")}</p>
        </div>
        <div className={`flex-1 rounded-xl p-3 text-center ${
          rows.filter(r => r.currentQty <= r.alertThreshold).length > 0 ? "bg-red-50" : "bg-muted"
        }`}>
          <p className={`text-2xl font-bold ${
            rows.filter(r => r.currentQty <= r.alertThreshold).length > 0 ? "text-red-600" : "text-foreground"
          }`}>
            {rows.filter(r => r.currentQty <= r.alertThreshold).length}
          </p>
          <p className="text-xs text-muted-foreground">{t("lowStock")}</p>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("quickInventorySearch")}
            className="pl-9 h-11 rounded-xl"
          />
        </div>
        <div className="flex gap-1 bg-muted p-1 rounded-xl">
          {(["all", "modified", "alert"] as FilterMode[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f ? "bg-white shadow text-foreground" : "text-muted-foreground"
              }`}
            >
              {f === "all" ? t("quickInventoryAll") : f === "modified" ? t("quickInventoryModifiedOnly") : t("quickInventoryAlertOnly")}
              {f === "modified" && modifiedRows.length > 0 && (
                <span className="ml-1 bg-primary text-white rounded-full px-1.5 py-0.5 text-[10px]">
                  {modifiedRows.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Product list */}
      <div className="space-y-2 mb-4">
        <AnimatePresence>
          {filteredRows.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Filter className="w-8 h-8 mx-auto mb-2 opacity-30" />
              Aucun produit ne correspond à ce filtre
            </div>
          ) : (
            filteredRows.map((row) => {
              const diff = row.currentQty - row.originalQty;
              const isAlert = row.currentQty <= row.alertThreshold;
              const isOutOfStock = row.currentQty === 0;

              return (
                <motion.div
                  key={row.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={`rounded-xl border-2 transition-all ${
                    row.isDirty
                      ? "border-primary bg-primary/5"
                      : isOutOfStock
                      ? "border-red-200 bg-red-50/50"
                      : isAlert
                      ? "border-orange-200 bg-orange-50/50"
                      : "border-border bg-background"
                  }`}
                >
                  <div className="flex items-center gap-3 p-3">
                    {/* Status dot */}
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 ${
                      isOutOfStock ? "bg-red-500" : isAlert ? "bg-orange-400" : "bg-green-500"
                    }`} />

                    {/* Product name */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm truncate">{row.name}</p>
                        {isAlert && !isOutOfStock && (
                          <AlertTriangle className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                        )}
                        {isOutOfStock && (
                          <Badge variant="destructive" className="text-xs py-0">Rupture</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">
                          {t("quickInventoryPrevQty")}: {Number(row.originalQty).toFixed(2)}
                          {row.unit && (
                            <span className="ml-1 text-xs font-semibold text-primary bg-primary/10 px-1 py-0.5 rounded">{row.unit}</span>
                          )}
                        </span>
                        {row.isDirty && (
                          <span className={`text-xs font-semibold flex items-center gap-0.5 ${
                            diff > 0 ? "text-green-600" : "text-red-600"
                          }`}>
                            {diff > 0
                              ? <TrendingUp className="w-3 h-3" />
                              : <TrendingDown className="w-3 h-3" />
                            }
                            {diff > 0 ? "+" : ""}{Number(diff).toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => decrement(row.id)}
                        className="w-9 h-9 rounded-lg bg-muted hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-colors active:scale-95"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <Input
                        type="number"
                        value={Number(row.currentQty).toFixed(2)}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) updateQty(row.id, val);
                        }}
                        className={`w-16 h-9 text-center font-bold text-base rounded-lg border-2 p-0 ${
                          row.isDirty ? "border-primary text-primary" : "border-border"
                        }`}
                        min={0}
                        step="0.01"
                      />

                      <button
                        onClick={() => increment(row.id)}
                        className="w-9 h-9 rounded-lg bg-muted hover:bg-green-100 hover:text-green-600 flex items-center justify-center transition-colors active:scale-95"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      {row.isDirty && (
                        <button
                          onClick={() => resetRow(row.id)}
                          className="w-9 h-9 rounded-lg bg-muted hover:bg-muted/80 flex items-center justify-center transition-colors text-muted-foreground"
                          title="Annuler cette modification"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>

      {/* Bottom action bar — fixed */}
      <div className="fixed bottom-16 left-0 right-0 z-40 bg-background/95 backdrop-blur border-t border-border">
        <div className="container max-w-2xl py-3 space-y-2">
          {/* Note field toggle */}
          {modifiedRows.length > 0 && (
            <AnimatePresence>
              {showNote ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <Input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t("quickInventoryNotePlaceholder")}
                    className="h-10 rounded-xl text-sm"
                  />
                </motion.div>
              ) : null}
            </AnimatePresence>
          )}

          <div className="flex gap-2">
            {modifiedRows.length > 0 && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-12 w-12 rounded-xl flex-shrink-0"
                  onClick={() => setShowNote((v) => !v)}
                  title={t("quickInventoryNote")}
                >
                  <StickyNote className={`w-4 h-4 ${showNote ? "text-primary" : ""}`} />
                </Button>
                <Button
                  variant="outline"
                  className="h-12 rounded-xl flex-shrink-0 text-muted-foreground"
                  onClick={resetAll}
                >
                  <RotateCcw className="w-4 h-4 mr-1.5" />
                  {t("quickInventoryReset")}
                </Button>
              </>
            )}

            <Button
              className="flex-1 h-12 rounded-xl font-semibold"
              onClick={handleSave}
              disabled={batchUpdate.isPending || modifiedRows.length === 0}
            >
              {batchUpdate.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Enregistrement...</>
              ) : modifiedRows.length > 0 ? (
                <><CheckCircle2 className="w-4 h-4 mr-2" />{t("quickInventorySave")} ({modifiedRows.length})</>
              ) : (
                <><Save className="w-4 h-4 mr-2" />{t("quickInventorySave")}</>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
