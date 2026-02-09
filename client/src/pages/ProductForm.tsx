import { useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ArrowLeft } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const productSchema = z.object({
  name: z.string().min(1, "Product name is required").max(255),
  quantity: z.number().int().min(0),
  alertThreshold: z.number().int().min(0),
  purchasePrice: z.string().optional(),
  salePrice: z.string().optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

export default function ProductForm() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/products/:id/edit");
  const productId = params?.id ? parseInt(params.id) : null;
  const isEdit = !!productId;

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
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      quantity: 0,
      alertThreshold: 5,
      purchasePrice: "",
      salePrice: "",
    },
  });

  useEffect(() => {
    if (product) {
      reset({
        name: product.name,
        quantity: product.quantity,
        alertThreshold: product.alertThreshold,
        purchasePrice: product.purchasePrice || "",
        salePrice: product.salePrice || "",
      });
    }
  }, [product, reset]);

  const onSubmit = async (data: ProductFormData) => {
    try {
      if (isEdit) {
        await updateMutation.mutateAsync({
          id: productId,
          ...data,
        });
        toast.success(t("productUpdated"));
      } else {
        await createMutation.mutateAsync(data);
        toast.success(t("productAdded"));
      }
      
      utils.products.list.invalidate();
      utils.products.getDashboard.invalidate();
      setLocation("/products");
    } catch (error) {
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
    <div className="container py-6 space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setLocation("/products")}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-3xl font-bold">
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
            {/* Product Name */}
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

            {/* Quantity and Alert Threshold */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity">{t("quantity")} *</Label>
                <Input
                  id="quantity"
                  type="number"
                  {...register("quantity", { valueAsNumber: true })}
                  className="h-12 text-base"
                />
                {errors.quantity && (
                  <p className="text-sm text-destructive">{errors.quantity.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="alertThreshold">{t("alertThreshold")} *</Label>
                <Input
                  id="alertThreshold"
                  type="number"
                  {...register("alertThreshold", { valueAsNumber: true })}
                  className="h-12 text-base"
                />
                {errors.alertThreshold && (
                  <p className="text-sm text-destructive">{errors.alertThreshold.message}</p>
                )}
              </div>
            </div>

            {/* Purchase Price and Sale Price */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="purchasePrice">{t("purchasePrice")}</Label>
                <Input
                  id="purchasePrice"
                  {...register("purchasePrice")}
                  placeholder="0.00"
                  className="h-12 text-base"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="salePrice">{t("salePrice")}</Label>
                <Input
                  id="salePrice"
                  {...register("salePrice")}
                  placeholder="0.00"
                  className="h-12 text-base"
                />
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setLocation("/products")}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                className="flex-1"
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
