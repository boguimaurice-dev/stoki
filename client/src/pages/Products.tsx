import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Minus, Search, Edit, Trash2, Download } from "lucide-react";
import WhatsAppOrderButton from "@/components/WhatsAppOrderButton";
import ProductSupplierManager from "@/components/ProductSupplierManager";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Products() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [filterSupplier, setFilterSupplier] = useState<"all" | "with_supplier" | "without_supplier">("all");

  const { data: products, isLoading } = trpc.products.list.useQuery();
  const adjustStockMutation = trpc.products.adjustStock.useMutation();
  const deleteProductMutation = trpc.products.delete.useMutation();
  const utils = trpc.useUtils();

  const filteredProducts = products?.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      filterSupplier === "all" ||
      (filterSupplier === "with_supplier" && (p as any).supplierCount > 0) ||
      (filterSupplier === "without_supplier" && !(p as any).supplierCount);
    return matchesSearch && matchesFilter;
  });

  const handleQuickAdjust = async (productId: number, adjustment: number) => {
    try {
      await adjustStockMutation.mutateAsync({
        id: productId,
        adjustment,
      });
      utils.products.list.invalidate();
      toast.success(t("stockAdjusted"));
    } catch (error) {
      toast.error(t("error"));
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    
    try {
      await deleteProductMutation.mutateAsync({ id: deleteId });
      utils.products.list.invalidate();
      utils.products.getDashboard.invalidate();
      toast.success(t("productDeleted"));
      setDeleteId(null);
    } catch (error) {
      toast.error(t("error"));
    }
  };

  const handleExportExcel = () => {
    if (!products || products.length === 0) {
      toast.error(t("noProducts"));
      return;
    }
    setIsExporting(true);
    try {
      // Préparer les données
      const rows = products.map((p) => ({
        [t("productName")]: p.name,
        [t("quantity")]: p.quantity,
        [t("unitLabel")]: p.unit || "pièce",
        [t("alertThreshold")]: p.alertThreshold,
        [t("purchasePrice") + " (FCFA)"]: p.purchasePrice ? Number(p.purchasePrice) : "",
        [t("salePrice") + " (FCFA)"]: p.salePrice ? Number(p.salePrice) : "",
        Statut: p.quantity === 0 ? t("outOfStock") : p.quantity <= p.alertThreshold ? t("lowStock") : t("available"),
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);

      // Largeurs de colonnes
      worksheet["!cols"] = [
        { wch: 30 }, // Nom
        { wch: 12 }, // Quantité
        { wch: 12 }, // Unité
        { wch: 14 }, // Seuil
        { wch: 18 }, // Prix achat
        { wch: 18 }, // Prix vente
        { wch: 16 }, // Statut
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Inventaire STOKI");

      const date = new Date().toISOString().split("T")[0];
      XLSX.writeFile(workbook, `stoki-inventaire-${date}.xlsx`);
      toast.success(t("exportExcelSuccess"));
    } catch (err) {
      toast.error(t("error"));
    } finally {
      setIsExporting(false);
    }
  };

  const getStockStatus = (quantity: number, threshold: number) => {
    if (quantity === 0) return { label: t("outOfStock"), color: "bg-red-100 text-red-800 border-red-200" };
    if (quantity <= threshold) return { label: t("lowStock"), color: "bg-orange-100 text-orange-800 border-orange-200" };
    return { label: t("available"), color: "bg-green-100 text-green-800 border-green-200" };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{t("products")}</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={isExporting || !products?.length}
            title={t("exportExcelDesc")}
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-1.5" />
            )}
            {t("exportExcel")}
          </Button>
          <Link href="/products/new">
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1.5" />
              {t("add")}
            </Button>
          </Link>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          placeholder={t("search")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 h-12 text-base"
        />
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["all", "with_supplier", "without_supplier"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilterSupplier(f)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${
              filterSupplier === f
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            {f === "all" ? t("allProducts") : f === "with_supplier" ? t("withSupplier") : t("withoutSupplier")}
          </button>
        ))}
      </div>

      {/* Products List */}
      <div className="space-y-3">
        {filteredProducts?.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">{t("noProducts")}</p>
              <Link href="/products/new">
                <Button className="mt-4">
                  <Plus className="w-4 h-4 mr-2" />
                  {t("addProduct")}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          filteredProducts?.map((product) => {
            const status = getStockStatus(product.quantity, product.alertThreshold);
            return (
              <Card key={product.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{product.name}</h3>
                      <Badge className={status.color}>{status.label}</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setLocation(`/products/${product.id}/edit`)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setDeleteId(product.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                    <div>
                      <span className="text-muted-foreground">{t("quantity")}:</span>{" "}
                      <span className="font-bold text-base">{Number(product.quantity).toFixed(2)}</span>
                      {product.unit && (
                        <span className="ml-1 text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                          {product.unit}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-muted-foreground">{t("alertThreshold")}:</span>{" "}
                      <span className="font-medium">{Number(product.alertThreshold).toFixed(2)}</span>
                      {product.unit && (
                        <span className="ml-1 text-xs text-muted-foreground">{product.unit}</span>
                      )}
                    </div>
                    {product.purchasePrice && (
                      <div>
                        <span className="text-muted-foreground">{t("purchasePrice")}:</span>{" "}
                        <span className="font-medium">{product.purchasePrice}</span>
                      </div>
                    )}
                    {product.salePrice && (
                      <div>
                        <span className="text-muted-foreground">{t("salePrice")}:</span>{" "}
                        <span className="font-medium">{product.salePrice}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleQuickAdjust(product.id, -1)}
                      disabled={product.quantity === 0}
                    >
                      <Minus className="w-4 h-4 mr-2" />
                      -1
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleQuickAdjust(product.id, 1)}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      +1
                    </Button>
                    <ProductSupplierManager
                      productId={product.id}
                      productName={product.name}
                      onSupplierCountChange={() => utils.products.list.invalidate()}
                    />
                    <WhatsAppOrderButton
                      productId={product.id}
                      productName={product.name}
                      currentQuantity={product.quantity}
                      alertThreshold={product.alertThreshold}
                      unit={product.unit}
                      size="icon"
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteProduct")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirmDelete")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
