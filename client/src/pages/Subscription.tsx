import { useState, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, CreditCard, Calendar, Zap, Shield, Star } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function Subscription() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "quarterly">("monthly");
  const [isVerifying, setIsVerifying] = useState(false);

  const { data: subStatus, isLoading, refetch } = trpc.subscriptions.getStatus.useQuery(
    undefined,
    {
      // Rafraîchir toutes les 30 secondes pour détecter les activations webhook
      refetchInterval: 30_000,
    }
  );
  const initPayment = trpc.subscriptions.initializePayment.useMutation();
  const verifyPayment = trpc.subscriptions.verifyPayment.useMutation();

  // Vérifier le paiement au retour de Paystack
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");
    if (reference) {
      setIsVerifying(true);
      verifyPayment.mutateAsync({ reference })
        .then(() => {
          toast.success(t("paymentSuccess"));
          refetch();
          // Nettoyer l'URL
          window.history.replaceState({}, "", "/subscription");
        })
        .catch(() => {
          // Paiement peut avoir été activé via webhook, on rafraîchit quand même
          refetch();
          toast.error(t("paymentFailed"));
        })
        .finally(() => setIsVerifying(false));
    }
  }, []);

  const handleSubscribe = async () => {
    if (!user?.email) {
      toast.error(language === "fr" ? "Email requis pour le paiement. Veuillez mettre à jour votre profil." : "Email required for payment. Please update your profile.");
      return;
    }
    try {
      const result = await initPayment.mutateAsync({
        plan: selectedPlan,
        email: user.email,
      });
      // Rediriger vers Paystack
      if (result.authorizationUrl) {
        window.location.href = result.authorizationUrl;
      } else {
        toast.error(language === "fr" ? "Erreur lors de l'initialisation du paiement" : "Error initializing payment");
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "";
      if (errorMsg.includes("Paystack not configured")) {
        toast.error(language === "fr" ? "Paystack n'est pas configuré. Veuillez contacter l'administrateur." : "Paystack is not configured. Please contact administrator.");
      } else {
        toast.error(language === "fr" ? "Erreur lors du paiement. Veuillez réessayer." : "Payment error. Please try again.");
      }
    }
  };

  if (isLoading || isVerifying) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-3">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
      {isVerifying && <p className="text-sm text-muted-foreground">{t("verifyingPayment")}</p>}
    </div>
  );

  const isActive = subStatus?.status === "active";
  const endDate = subStatus?.endDate ? new Date(subStatus.endDate) : null;

  return (
    <div className="container py-6 space-y-6 max-w-lg pb-28">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
          <CreditCard className="w-7 h-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold">{t("subscriptionTitle")}</h1>
        <p className="text-muted-foreground text-sm">Accédez à toutes les fonctionnalités de STOKI</p>
      </div>

      {/* Statut actuel */}
      {isActive && endDate && (
        <Card className="border-green-200 bg-green-50 dark:bg-green-950/30">
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
            <div>
              <p className="font-semibold text-green-800 dark:text-green-400">{t("subscriptionActive")}</p>
              <p className="text-sm text-green-700 dark:text-green-500">
                {t("subscriptionEndDate")} : {endDate.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
              </p>
            </div>
            <Badge className="ml-auto bg-green-600 text-white capitalize">{subStatus?.plan}</Badge>
          </CardContent>
        </Card>
      )}

      {/* Avantages */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500" />
            Ce que vous obtenez
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {[
            "Gestion illimitée des produits",
            "Alertes automatiques de rupture",
            "Assistant IA (texte, vocal, photo)",
            "Import Excel et analyse intelligente",
            "Prévisions de rupture",
            "Module Fournisseurs complet",
            "Export Excel de l'inventaire",
            "Inventaire rapide multi-produits",
          ].map((feature, i) => (
            <div key={i} className="flex items-center gap-2.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
              <span>{feature}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Plans */}
      <div className="space-y-3">
        <h2 className="font-semibold text-base">Choisissez votre plan</h2>

        {/* Plan Mensuel */}
        <button
          onClick={() => setSelectedPlan("monthly")}
          className={`w-full text-left rounded-xl border-2 p-4 transition-all ${
            selectedPlan === "monthly"
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{t("planMonthly")}</p>
              <p className="text-sm text-muted-foreground mt-0.5">{t("planMonthlyDesc")}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-lg text-primary">2 000 FCFA</p>
              <p className="text-xs text-muted-foreground">/ mois</p>
            </div>
          </div>
        </button>

        {/* Plan Trimestriel */}
        <button
          onClick={() => setSelectedPlan("quarterly")}
          className={`w-full text-left rounded-xl border-2 p-4 transition-all relative ${
            selectedPlan === "quarterly"
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/40"
          }`}
        >
          <Badge className="absolute -top-2 right-4 bg-amber-500 text-white text-xs">Économisez 17%</Badge>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{t("planQuarterly")}</p>
              <p className="text-sm text-muted-foreground mt-0.5">{t("planQuarterlyDesc")}</p>
            </div>
            <div className="text-right">
              <p className="font-bold text-lg text-primary">5 000 FCFA</p>
              <p className="text-xs text-muted-foreground">/ trimestre</p>
            </div>
          </div>
        </button>
      </div>

      {/* Bouton paiement */}
      <div className="space-y-3">
        <Button
          onClick={handleSubscribe}
          disabled={initPayment.isPending}
          className="w-full h-13 text-base font-semibold gap-2"
          size="lg"
        >
          {initPayment.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Zap className="w-5 h-5" />
          )}
          {isActive ? t("renewSubscription") : t("subscribeNow")}
        </Button>

        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Shield className="w-3.5 h-3.5" />
          <span>Paiement sécurisé via Paystack · Orange Money · MTN · Carte bancaire</span>
        </div>
      </div>
    </div>
  );
}
