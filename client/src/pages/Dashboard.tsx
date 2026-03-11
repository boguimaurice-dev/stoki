import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Package, AlertTriangle, CheckCircle, Plus, Minus } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";

export default function Dashboard() {
  const { t } = useLanguage();
  const { data: dashboard, isLoading } = trpc.products.getDashboard.useQuery();
  const adjustStockMutation = trpc.products.adjustStock.useMutation();
  const utils = trpc.useUtils();

  const handleQuickAdjust = async (productId: number, adjustment: number) => {
    try {
      await adjustStockMutation.mutateAsync({
        id: productId,
        adjustment,
      });
      utils.products.getDashboard.invalidate();
      toast.success(t("stockAdjusted"));
    } catch (error) {
      toast.error(t("error"));
    }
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
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">{t("dashboard")}</h1>
        {dashboard && dashboard.totalAlerts > 0 && (
          <div className="flex items-center gap-2 text-orange-600">
            <AlertTriangle className="w-5 h-5" />
            <p className="text-lg font-medium">
              {dashboard.totalAlerts} {t("productsInAlert")}
            </p>
          </div>
        )}
      </div>

      {/* Out of Stock */}
      <Card className="border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-700">
            <Package className="w-5 h-5" />
            🔴 {t("outOfStock")} ({dashboard?.outOfStock.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {dashboard?.outOfStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noProducts")}</p>
          ) : (
            dashboard?.outOfStock.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between p-3 bg-white rounded-lg border"
              >
                <div className="flex-1">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("quantity")}: <span className="font-semibold text-foreground">{product.quantity}</span>
                    {product.unit && (
                      <span className="ml-1 text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">{product.unit}</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleQuickAdjust(product.id, 1)}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Low Stock */}
      <Card className="border-orange-200 bg-orange-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-orange-700">
            <AlertTriangle className="w-5 h-5" />
            🟠 {t("lowStock")} ({dashboard?.lowStock.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {dashboard?.lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noProducts")}</p>
          ) : (
            dashboard?.lowStock.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between p-3 bg-white rounded-lg border"
              >
                <div className="flex-1">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("quantity")}: <span className="font-semibold text-foreground">{product.quantity}</span>
                    {product.unit && (
                      <span className="ml-1 text-xs font-semibold text-orange-600 bg-orange-100 px-1.5 py-0.5 rounded">{product.unit}</span>
                    )}
                    {" / "}{t("alertThreshold")}: {product.alertThreshold}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleQuickAdjust(product.id, -1)}
                    disabled={product.quantity === 0}
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleQuickAdjust(product.id, 1)}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Available */}
      <Card className="border-green-200 bg-green-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-700">
            <CheckCircle className="w-5 h-5" />
            🟢 {t("available")} ({dashboard?.available.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {dashboard?.available.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noProducts")}</p>
          ) : (
            dashboard?.available.slice(0, 5).map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between p-3 bg-white rounded-lg border"
              >
                <div className="flex-1">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("quantity")}: <span className="font-semibold text-foreground">{product.quantity}</span>
                    {product.unit && (
                      <span className="ml-1 text-xs font-semibold text-green-700 bg-green-100 px-1.5 py-0.5 rounded">{product.unit}</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleQuickAdjust(product.id, -1)}
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleQuickAdjust(product.id, 1)}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
          {dashboard && dashboard.available.length > 5 && (
            <Link href="/products">
              <Button variant="ghost" className="w-full">
                {t("products")} →
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Add Product Button */}
      <Link href="/products/new">
        <Button className="w-full" size="lg">
          <Plus className="w-5 h-5 mr-2" />
          {t("addProduct")}
        </Button>
      </Link>
    </div>
  );
}
