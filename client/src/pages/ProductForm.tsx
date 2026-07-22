import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowLeft, Ruler } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// ─── Unités disponibles ───────────────────────────────────────────────────────

const UNITS = [
  // Masse
  { group: "Masse", values: ["kg", "g", "t"] },
  // Volume
  { group: "Volume", values: ["L", "mL", "cL"] },
  // Conditionnement
  { group: "Conditionnement", values: ["pièce", "carton", "sac", "boîte", "bouteille", "sachet", "paquet", "douzaine", "tige"] },
  // Autre
  { group: "Autre", values: ["autre"] },
];

const ALL_UNITS = UNITS.flatMap((g) => g.values);

// Labels courts pour affichage dans les badges
const UNIT_SHORT: Record<string, string> = {
  kg: "kg", g: "g", t: "t",
  L: "L", mL: "mL", cL: "cL",
  pièce: "pce", carton: "ctn", sac: "sac",
  boîte: "bte", bouteille: "btl", sachet: "scht",
  paquet: "pqt", douzaine: "dz", tige: "tige",
  autre: "—",
};

// ─── Schema ───────────────────────────────────────────────────────────────────

const productSchema = z.object({
  name: z.string().min(1, "Le nom est requis").max(255),
  quantity: z.number().min(0),
  alertThreshold: z.number().min(0),
  unit: z.string().min(1).max(50),
  purchasePrice: z.string().optional(),
  salePrice: z.string().optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

// ─── Component ────────────────────────────────────────────────────────────────

export default function ProductForm() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/products/:id/edit");
  const productId = params?.id ? parseInt(params.id) : null;
  const isEdit = !!productId;
  const [customUnit, setCustomUnit] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const { data: product, isLoading: loadingProduct } = trpc.products.getById.useQuery(
    { id: productId! },
    { enabled: isEdit }
  );

  const createMutation = trpc.products.create.useMutation();
  const updateMutation = trpc.products.update.useMutation();
  const utils = trpc.useUtils();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
    watch,
    setValue,
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      quantity: 0,
      alertThreshold: 5,
      unit: "kg",
      purchasePrice: "",
      salePrice: "",
    },
  });

  const selectedUnit = watch("unit");

  useEffect(() => {
    if (product) {
      const unitIsKnown = ALL_UNITS.includes(product.unit || "kg");
      reset({
        name: product.name,
        quantity: product.quantity,
        alertThreshold: product.alertThreshold,
        unit: unitIsKnown ? (product.unit || "kg") : "autre",
        purchasePrice: product.purchasePrice || "",
        salePrice: product.salePrice || "",
      });
      if (!unitIsKnown && product.unit) {
        setCustomUnit(product.unit);
        setShowCustom(true);
      }
    }
  }, [product, reset]);

  const onSubmit = async (data: ProductFormData) => {
    // If "autre" is selected, use the custom unit value
    const finalUnit = data.unit === "autre" && customUnit.trim()
      ? customUnit.trim()
      : data.unit;

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({ id: productId, ...data, unit: finalUnit });
        toast.success(t("productUpdated"));
      } else {
        await createMutation.mutateAsync({ ...data, unit: finalUnit });
        toast.success(t("productAdded"));
      }
      utils.products.list.invalidate();
      utils.products.getDashboard.invalidate();
      setLocation("/products");
    } catch {
      toast.error(t("error"));
    }
  };

  if (isEdit && loadingProduct) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-6 max-w-2xl pb-28">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/products")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold">
          {isEdit ? t("editProduct") : t("addProduct")}
        </h1>
      </div>

      {/* Form */}
      <Card>
        <CardHeader>
          <CardTitle>{t("product")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

            {/* Nom du produit */}
            <div className="space-y-2">
              <Label htmlFor="name">{t("productName")} *</Label>
              <Input
                id="name"
                {...register("name")}
                placeholder={t("productName")}
                className="h-12 text-base"
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name.message}</p>
              )}
            </div>

            {/* Unité de mesure */}
            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-primary" />
                {t("unit")} *
              </Label>

              <Controller
                name="unit"
                control={control}
                render={({ field }) => (
                  <div className="space-y-3">
                    {UNITS.map((group) => (
                      <div key={group.group}>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                          {group.group}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {group.values.map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => {
                                field.onChange(u);
                                setShowCustom(u === "autre");
                              }}
                              className={`px-3 py-1.5 rounded-lg text-sm font-medium border-2 transition-all ${
                                field.value === u
                                  ? "border-primary bg-primary text-white shadow-sm"
                                  : "border-border bg-background text-foreground hover:border-primary/50"
                              }`}
                            >
                              {u === "autre" ? t("unitAutre") : u}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              />

              {/* Champ personnalisé si "autre" */}
              {(showCustom || selectedUnit === "autre") && (
                <div className="mt-2">
                  <Input
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    placeholder="Ex: palette, fût, rouleau..."
                    className="h-11"
                  />
                </div>
              )}

              {errors.unit && (
                <p className="text-sm text-destructive">{errors.unit.message}</p>
              )}
            </div>

            {/* Quantité et Seuil d'alerte */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity">
                  {t("quantity")}
                  {selectedUnit && selectedUnit !== "autre" && (
                    <span className="ml-1 text-xs text-primary font-semibold">({selectedUnit})</span>
                  )}
                  {selectedUnit === "autre" && customUnit && (
                    <span className="ml-1 text-xs text-primary font-semibold">({customUnit})</span>
                  )}
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  {...register("quantity", { valueAsNumber: true })}
                  className="h-12 text-base"
                  min={0}
                  step="0.01"
                />
                {errors.quantity && (
                  <p className="text-sm text-destructive">{errors.quantity.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="alertThreshold">
                  {t("alertThreshold")}
                  {selectedUnit && selectedUnit !== "autre" && (
                    <span className="ml-1 text-xs text-muted-foreground">({selectedUnit})</span>
                  )}
                </Label>
                <Input
                  id="alertThreshold"
                  type="number"
                  {...register("alertThreshold", { valueAsNumber: true })}
                  className="h-12 text-base"
                  min={0}
                  step="0.01"
                />
                {errors.alertThreshold && (
                  <p className="text-sm text-destructive">{errors.alertThreshold.message}</p>
                )}
              </div>
            </div>

            {/* Prix d'achat et Prix de vente */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="purchasePrice">{t("purchasePrice")} (FCFA)</Label>
                <Input
                  id="purchasePrice"
                  {...register("purchasePrice")}
                  placeholder="0"
                  className="h-12 text-base"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salePrice">{t("salePrice")} (FCFA)</Label>
                <Input
                  id="salePrice"
                  {...register("salePrice")}
                  placeholder="0"
                  className="h-12 text-base"
                />
              </div>
            </div>

            {/* Boutons */}
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-12"
                onClick={() => setLocation("/products")}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                className="flex-1 h-12 font-semibold"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {(createMutation.isPending || updateMutation.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {t("save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
