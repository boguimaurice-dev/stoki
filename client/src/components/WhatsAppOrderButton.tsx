import { useState } from "react";
import { MessageCircle, Phone, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";

type Props = {
  productId: number;
  productName: string;
  currentQuantity: number;
  alertThreshold: number;
  unit?: string | null;
  /** Taille du bouton : "icon" pour icône seule, "sm" pour petit bouton avec texte */
  size?: "icon" | "sm";
  className?: string;
};

export default function WhatsAppOrderButton({
  productId,
  productName,
  currentQuantity,
  alertThreshold,
  unit,
  size = "icon",
  className = "",
}: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [showCreateSupplier, setShowCreateSupplier] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("");
  const [quantityToOrder, setQuantityToOrder] = useState<number>(
    Math.max(alertThreshold * 2 - currentQuantity, alertThreshold)
  );
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierPhone, setNewSupplierPhone] = useState("");
  const [newSupplierEmail, setNewSupplierEmail] = useState("");
  const [newSupplierAddress, setNewSupplierAddress] = useState("");

  // Charger les fournisseurs liés au produit
  const { data: productSuppliers, isLoading, refetch: refetchSuppliers } = trpc.suppliers.getProductSuppliers.useQuery(
    { productId },
    { enabled: open }
  );

  // Mutations
  const createSupplierMutation = trpc.suppliers.create.useMutation();
  const addProductSupplierMutation = trpc.suppliers.addToProduct.useMutation();

  // Trouver le fournisseur sélectionné
  const selectedLink = productSuppliers?.find(
    (ps) => String(ps.supplierId) === selectedSupplierId
  );

  // Initialiser avec le fournisseur préféré quand les données arrivent
  const handleOpen = () => {
    setOpen(true);
    setQuantityToOrder(Math.max(alertThreshold * 2 - currentQuantity, alertThreshold));
  };

  // Quand les fournisseurs sont chargés, sélectionner le préféré automatiquement
  const preferredSupplier = productSuppliers?.find((ps) => ps.isPreferred === 1);
  const effectiveSupplierId = selectedSupplierId ||
    (preferredSupplier ? String(preferredSupplier.supplierId) : "");
  const effectiveLink = productSuppliers?.find(
    (ps) => String(ps.supplierId) === effectiveSupplierId
  );

  // Générer le message WhatsApp pré-rempli
  const generateMessage = () => {
    const unitLabel = unit ? ` ${unit}` : "";
    const today = new Date().toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    return (
      `Bonjour,\n\n` +
      `Je souhaite commander le produit suivant :\n\n` +
      `📦 *Produit* : ${productName}\n` +
      `🔢 *Quantité commandée* : ${quantityToOrder}${unitLabel}\n` +
      `📊 *Stock actuel* : ${currentQuantity}${unitLabel}\n\n` +
      `📅 *Date de commande* : ${today}\n\n` +
      `Merci de confirmer la disponibilité et le délai de livraison.\n\n` +
      `Cordialement,\nSTOKI`
    );
  };

  // Créer un nouveau fournisseur et le lier au produit
  const handleCreateSupplier = async () => {
    if (!newSupplierName.trim() || !newSupplierPhone.trim()) {
      toast.error("Nom et téléphone requis");
      return;
    }

    try {
      createSupplierMutation.mutate(
        {
          name: newSupplierName,
          phone: newSupplierPhone,
          email: newSupplierEmail || undefined,
          address: newSupplierAddress || undefined,
        },
        {
          onSuccess: async (newSupplier) => {
            // Lier le fournisseur au produit
            await addProductSupplierMutation.mutateAsync({
              productId,
              supplierId: newSupplier.id,
              isPreferred: true,
            });

            // Rafraîchir la liste des fournisseurs
            await refetchSuppliers();

            // Sélectionner automatiquement le nouveau fournisseur
            setSelectedSupplierId(String(newSupplier.id));

            // Réinitialiser le formulaire
            setNewSupplierName("");
            setNewSupplierPhone("");
            setNewSupplierEmail("");
            setNewSupplierAddress("");
            setShowCreateSupplier(false);

            toast.success("Fournisseur créé et sélectionné !");
          },
          onError: () => {
            toast.error("Erreur lors de la création du fournisseur");
          },
        }
      );
    } catch (error) {
      toast.error("Erreur lors de la création du fournisseur");
    }
  };

  // Ouvrir WhatsApp avec le message pré-rempli
  const handleSendWhatsApp = () => {
    const supplier = effectiveLink;
    if (!supplier) {
      toast.error(t("whatsappNoSupplier"));
      return;
    }

    const phone = supplier.supplierPhone;
    if (!phone) {
      toast.error(t("whatsappNoPhone"));
      return;
    }

    // Nettoyer le numéro : enlever espaces, tirets, parenthèses
    const cleanPhone = phone.replace(/[\s\-().+]/g, "");
    // Ajouter le préfixe international si pas présent (Côte d'Ivoire = 225)
    const intlPhone = cleanPhone.startsWith("00")
      ? cleanPhone.slice(2)
      : cleanPhone.startsWith("225") || cleanPhone.length >= 11
      ? cleanPhone
      : `225${cleanPhone}`;

    const message = generateMessage();
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${intlPhone}?text=${encodedMessage}`;

    window.open(whatsappUrl, "_blank");
    setOpen(false);
    toast.success("WhatsApp ouvert avec le message pré-rempli !");
  };

  return (
    <>
      <Button
        size={size === "icon" ? "icon" : "sm"}
        variant="outline"
        className={`text-green-600 border-green-300 hover:bg-green-50 hover:text-green-700 ${className}`}
        onClick={handleOpen}
        title={t("whatsappOrder")}
      >
        <MessageCircle className="w-4 h-4" />
        {size === "sm" && (
          <span className="ml-1 text-xs">{t("whatsappOrder")}</span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm mx-auto max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-700">
              <MessageCircle className="w-5 h-5" />
              {t("whatsappModalTitle")}
            </DialogTitle>
            <DialogDescription>{t("whatsappModalDesc")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Infos produit */}
            <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
              <p className="font-semibold">{productName}</p>
              <p className="text-muted-foreground">
                Stock actuel : <span className="font-medium text-foreground">{currentQuantity}{unit ? ` ${unit}` : ""}</span>
                {" · "}Seuil : <span className="font-medium text-orange-600">{alertThreshold}{unit ? ` ${unit}` : ""}</span>
              </p>
            </div>

            {/* Sélecteur de fournisseur ou formulaire de création */}
            {!showCreateSupplier ? (
              <div className="space-y-1.5">
                <Label>{t("whatsappSupplier")}</Label>
                {isLoading ? (
                  <p className="text-sm text-muted-foreground">Chargement...</p>
                ) : !productSuppliers || productSuppliers.length === 0 ? (
                  <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg text-sm text-orange-700 space-y-2">
                    <p>{t("whatsappNoSupplier")}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full text-orange-700 border-orange-300 hover:bg-orange-100"
                      onClick={() => setShowCreateSupplier(true)}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Créer un fournisseur
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Select
                      value={effectiveSupplierId}
                      onValueChange={setSelectedSupplierId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={t("whatsappSelectSupplier")} />
                      </SelectTrigger>
                      <SelectContent>
                        {productSuppliers.map((ps) => (
                          <SelectItem key={ps.supplierId} value={String(ps.supplierId)}>
                            <div className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                              <span>{ps.supplierName}</span>
                              {ps.isPreferred === 1 && (
                                <span className="text-xs text-yellow-600 font-medium">⭐ Préféré</span>
                              )}
                              {ps.supplierPhone && (
                                <span className="text-xs text-muted-foreground">{ps.supplierPhone}</span>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => setShowCreateSupplier(true)}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Ajouter un fournisseur
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              /* Formulaire de création de fournisseur */
              <div className="space-y-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <Label className="font-semibold text-blue-900">Créer un nouveau fournisseur</Label>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCreateSupplier(false)}
                    className="text-xs"
                  >
                    ✕
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Nom du fournisseur *</Label>
                  <Input
                    placeholder="Ex: Fournisseur ABC"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    className="text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Téléphone *</Label>
                  <Input
                    placeholder="Ex: +225 01 23 45 67 89"
                    value={newSupplierPhone}
                    onChange={(e) => setNewSupplierPhone(e.target.value)}
                    className="text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Email (optionnel)</Label>
                  <Input
                    type="email"
                    placeholder="Ex: contact@fournisseur.com"
                    value={newSupplierEmail}
                    onChange={(e) => setNewSupplierEmail(e.target.value)}
                    className="text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs">Adresse (optionnel)</Label>
                  <Input
                    placeholder="Ex: Rue de la Paix, Abidjan"
                    value={newSupplierAddress}
                    onChange={(e) => setNewSupplierAddress(e.target.value)}
                    className="text-sm"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowCreateSupplier(false)}
                  >
                    Annuler
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                    onClick={handleCreateSupplier}
                    disabled={createSupplierMutation.isPending || addProductSupplierMutation.isPending}
                  >
                    {createSupplierMutation.isPending || addProductSupplierMutation.isPending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                        Création...
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Créer
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Quantité à commander */}
            {!showCreateSupplier && (
              <div className="space-y-1.5">
                <Label>{t("whatsappQuantityToOrder")}{unit ? ` (${unit})` : ""}</Label>
                <Input
                  type="number"
                  min={1}
                  value={quantityToOrder}
                  onChange={(e) => setQuantityToOrder(Math.max(1, Number(e.target.value)))}
                  className="text-lg font-semibold"
                />
              </div>
            )}

            {/* Aperçu du message */}
            {!showCreateSupplier && effectiveLink && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">{t("whatsappMessagePreview")}</Label>
                <Textarea
                  readOnly
                  value={generateMessage()}
                  className="text-xs h-36 resize-none bg-green-50 border-green-200 font-mono"
                />
              </div>
            )}

            {/* Boutons */}
            {!showCreateSupplier && (
              <div className="flex gap-2 pt-1">
                <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                  {t("cancel")}
                </Button>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                  onClick={handleSendWhatsApp}
                  disabled={!effectiveLink || !effectiveLink.supplierPhone}
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  {t("whatsappSend")}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
