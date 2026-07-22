import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Package, AlertTriangle, CheckCircle, Plus, Minus, TrendingDown, Clock, Info } from "lucide-react";
import WhatsAppOrderButton from "@/components/WhatsAppOrderButton";
import { Link } from "wouter";
import { toast } from "sonner";
import type { translations } from "@/lib/i18n";

type TKey = keyof typeof translations.fr;

// ─── Forecast badge helper ────────────────────────────────────────────────────────────────────────────────
type ForecastItem = {
  productId: number;
  daysRemaining: number | null;
  dailyConsumptionRate: number;
};

function ForecastBadge({ forecast, t, language }: {
  forecast?: ForecastItem;
  t: (key: TKey) => string;
  language: string;
}) {
  if (!forecast) return null;
  const { daysRemaining, dailyConsumptionRate } = forecast;

  // Pas de données de consommation
  if (dailyConsumptionRate === 0 || daysRemaining === null) return null;

  // Épuisé
  if (daysRemaining === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
        <Clock className="w-3 h-3" />
        {t("forecastExhausted")}
      </span>
    );
  }

  // Urgence : ≤ 3 jours
  if (daysRemaining <= 3) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full animate-pulse">
        <Clock className="w-3 h-3" />
        ~{daysRemaining} {daysRemaining === 1 ? t("forecastDayRemaining") : t("forecastDaysRemaining")}
      </span>
    );
  }

  // Bientôt : 4–7 jours
  if (daysRemaining <= 7) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">
        <Clock className="w-3 h-3" />
        ~{daysRemaining} {t("forecastDaysRemaining")}
      </span>
    );
  }

  // OK : > 7 jours
  return (
    <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
      <Clock className="w-3 h-3" />
      ~{daysRemaining} {t("forecastDaysRemaining")}
    </span>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const { t, language } = useLanguage();
  const { data: dashboard, isLoading } = trpc.products.getDashboard.useQuery();
  const { data: forecasts } = trpc.products.getForecast.useQuery();
  const adjustStockMutation = trpc.products.adjustStock.useMutation();
  const utils = trpc.useUtils();

  // Build a map productId → forecast for quick lookup
  const forecastMap = new Map<number, ForecastItem>();
  if (forecasts) {
    for (const f of forecasts) {
      forecastMap.set(f.productId, f);
    }
  }

  // Products with urgent forecast (≤ 7 days) that are NOT already in alert sections
  const urgentForecasts = forecasts
    ? forecasts.filter(f =>
        f.daysRemaining !== null &&
        f.daysRemaining <= 7 &&
        f.dailyConsumptionRate > 0 &&
        f.currentQuantity > f.alertThreshold // only show if not already in alert
      ).sort((a, b) => (a.daysRemaining ?? 99) - (b.daysRemaining ?? 99))
    : [];

  const handleQuickAdjust = async (productId: number, adjustment: number) => {
    try {
      await adjustStockMutation.mutateAsync({ id: productId, adjustment });
      utils.products.getDashboard.invalidate();
      utils.products.getForecast.invalidate();
      toast.success(t("stockAdjusted"));
    } catch {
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
    <div className="container py-6 space-y-6 max-w-2xl pb-28">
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

      {/* ── Prévisions urgentes ── */}
      {urgentForecasts.length > 0 && (
        <Card className="border-purple-200 bg-purple-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-purple-800 text-base">
              <TrendingDown className="w-5 h-5" />
              {t("forecastSection")}
              <Badge variant="outline" className="text-xs border-purple-300 text-purple-700 bg-purple-50 ml-auto">
                <Info className="w-3 h-3 mr-1" />
                {t("forecastTooltip")}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {urgentForecasts.map(f => (
              <div
                key={f.productId}
                className="flex items-center justify-between p-3 bg-white rounded-lg border border-purple-100"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{f.productName}</p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <ForecastBadge forecast={f} t={t} language={language} />
                    <span className="text-xs text-muted-foreground">
                      {t("forecastConsumption")} {f.dailyConsumptionRate.toFixed(1)} {f.unit}{t("forecastPerDay")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-2">
                  <WhatsAppOrderButton
                    productId={f.productId}
                    productName={f.productName}
                    currentQuantity={f.currentQuantity}
                    alertThreshold={f.alertThreshold}
                    unit={f.unit}
                    size="icon"
                  />
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={() => handleQuickAdjust(f.productId, 1)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Out of Stock ── */}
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
              <div key={product.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{product.name}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <p className="text-sm text-muted-foreground">
                      {t("quantity")}: <span className="font-semibold text-foreground">{Number(product.quantity).toFixed(2)}</span>
                      {product.unit && (
                        <span className="ml-1 text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">{product.unit}</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-2">
                  <WhatsAppOrderButton
                    productId={product.id}
                    productName={product.name}
                    currentQuantity={product.quantity}
                    alertThreshold={product.alertThreshold}
                    unit={product.unit}
                    size="icon"
                  />
                  <Button size="icon" variant="outline" onClick={() => handleQuickAdjust(product.id, 1)}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* ── Low Stock ── */}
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
              <div key={product.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{product.name}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <p className="text-sm text-muted-foreground">
                      {t("quantity")}: <span className="font-semibold text-foreground">{Number(product.quantity).toFixed(2)}</span>
                      {product.unit && (
                        <span className="ml-1 text-xs font-semibold text-orange-600 bg-orange-100 px-1.5 py-0.5 rounded">{product.unit}</span>
                      )}
                      {" / "}{t("alertThreshold")}: {Number(product.alertThreshold).toFixed(2)}
                    </p>
                    <ForecastBadge forecast={forecastMap.get(product.id)} t={t} language={language} />
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-2">
                  <WhatsAppOrderButton
                    productId={product.id}
                    productName={product.name}
                    currentQuantity={product.quantity}
                    alertThreshold={product.alertThreshold}
                    unit={product.unit}
                    size="icon"
                  />
                  <Button size="icon" variant="outline" onClick={() => handleQuickAdjust(product.id, -1)} disabled={product.quantity === 0}>
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="outline" onClick={() => handleQuickAdjust(product.id, 1)}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* ── Available ── */}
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
              <div key={product.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{product.name}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <p className="text-sm text-muted-foreground">
                      {t("quantity")}: <span className="font-semibold text-foreground">{Number(product.quantity).toFixed(2)}</span>
                      {product.unit && (
                        <span className="ml-1 text-xs font-semibold text-green-700 bg-green-100 px-1.5 py-0.5 rounded">{product.unit}</span>
                      )}
                    </p>
                    <ForecastBadge forecast={forecastMap.get(product.id)} t={t} language={language} />
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-2">
                  <Button size="icon" variant="outline" onClick={() => handleQuickAdjust(product.id, -1)}>
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="outline" onClick={() => handleQuickAdjust(product.id, 1)}>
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
