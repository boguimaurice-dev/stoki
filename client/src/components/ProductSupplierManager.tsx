import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Star, Trash2, Loader2 } from "lucide-react";

type Props = {
  productId: number;
  productName: string;
  onSupplierCountChange?: () => void;
};

export default function ProductSupplierManager({
  productId,
  productName,
  onSupplierCountChange,
}: Props) {
  const [open, setOpen] = useState(false);

  // Charger tous les fournisseurs de l'utilisateur
  const { data: allSuppliers, isLoading: loadingAllSuppliers } = trpc.suppliers.list.useQuery(
    undefined,
    { enabled: open }
  );

  // Charger les fournisseurs liés au produit
  const { data: linkedSuppliers, isLoading: loadingLinked, refetch: refetchLinked } = trpc.suppliers.getProductSuppliers.useQuery(
    { productId },
    { enabled: open }
  );

  // Mutations
  const addSupplierMutation = trpc.suppliers.addToProduct.useMutation();
  const updateLinkMutation = trpc.suppliers.updateLink.useMutation();
  const removeSupplierMutation = trpc.suppliers.removeFromProduct.useMutation();

  // Déterminer quels fournisseurs sont liés
  const linkedSupplierIds = new Set(linkedSuppliers?.map((s) => s.supplierId) || []);

  // Gérer la sélection/désélection d'un fournisseur
  const handleToggleSupplier = async (supplierId: number, isLinked: boolean) => {
    try {
      if (isLinked) {
        // Trouver le linkId et supprimer
        const link = linkedSuppliers?.find((s) => s.supplierId === supplierId);
        if (link) {
          await removeSupplierMutation.mutateAsync({ linkId: link.id });
          toast.success("Fournisseur retiré du produit");
        }
      } else {
        // Ajouter le fournisseur
        await addSupplierMutation.mutateAsync({
          productId,
          supplierId,
          isPreferred: false,
        });
        toast.success("Fournisseur ajouté au produit");
      }

      // Rafraîchir la liste
      await refetchLinked();
      onSupplierCountChange?.();
    } catch (error) {
      toast.error("Erreur lors de la modification");
    }
  };

  // Marquer/demarquer comme préféré
  const handleTogglePreferred = async (linkId: number, currentPreferred: number) => {
    try {
      await updateLinkMutation.mutateAsync({
        linkId,
        isPreferred: currentPreferred === 0,
      });
      toast.success(currentPreferred === 0 ? "Marqué comme préféré" : "Retiré des préférés");
      await refetchLinked();
    } catch (error) {
      toast.error("Erreur lors de la modification");
    }
  };

  const isLoading = loadingAllSuppliers || loadingLinked;

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
        className="text-xs"
      >
        Fournisseurs ({linkedSuppliers?.length || 0})
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Gérer les fournisseurs</DialogTitle>
            <DialogDescription>{productName}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : !allSuppliers || allSuppliers.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Aucun fournisseur disponible. Créez d'abord des fournisseurs.
              </p>
            ) : (
              <div className="space-y-2">
                {allSuppliers.map((supplier) => {
                  const isLinked = linkedSupplierIds.has(supplier.id);
                  const linkedData = linkedSuppliers?.find((s) => s.supplierId === supplier.id);

                  return (
                    <div
                      key={supplier.id}
                      className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <Checkbox
                        checked={isLinked}
                        onCheckedChange={() => handleToggleSupplier(supplier.id, isLinked)}
                        disabled={addSupplierMutation.isPending || removeSupplierMutation.isPending}
                      />

                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{supplier.name}</p>
                        {supplier.phone && (
                          <p className="text-xs text-muted-foreground">{supplier.phone}</p>
                        )}
                      </div>

                      {isLinked && linkedData && (
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() =>
                              handleTogglePreferred(linkedData.id, linkedData.isPreferred)
                            }
                            disabled={updateLinkMutation.isPending}
                            title={
                              linkedData.isPreferred === 1
                                ? "Retirer des préférés"
                                : "Marquer comme préféré"
                            }
                          >
                            <Star
                              className={`w-4 h-4 ${
                                linkedData.isPreferred === 1
                                  ? "fill-yellow-400 text-yellow-600"
                                  : "text-muted-foreground"
                              }`}
                            />
                          </Button>

                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => handleToggleSupplier(supplier.id, true)}
                            disabled={removeSupplierMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
              Fermer
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
