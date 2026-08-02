import { useState, useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Send, ShoppingCart, Package } from "lucide-react";
import { toast } from "sonner";

interface OrderItem {
  productId: number;
  productName: string;
  quantity: number;
  unit: string;
  supplierId: number;
}

export default function OrderNotebook() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState("1");

  // Charger les produits et fournisseurs
  const { data: products = [], isLoading: loadingProducts } = trpc.products.list.useQuery();
  const { data: suppliers = [], isLoading: loadingSuppliers } = trpc.suppliers.list.useQuery();

  // Grouper les commandes par fournisseur
  const ordersBySupplier = useMemo(() => {
    const grouped: Record<
      number,
      {
        supplierId: number;
        supplierName: string;
        supplierPhone: string;
        items: OrderItem[];
      }
    > = {};

    orders.forEach((order) => {
      if (!grouped[order.supplierId]) {
        const supplier = suppliers.find((s) => s.id === order.supplierId);
        grouped[order.supplierId] = {
          supplierId: order.supplierId,
          supplierName: supplier?.name || "Fournisseur inconnu",
          supplierPhone: supplier?.phone || "",
          items: [],
        };
      }
      grouped[order.supplierId].items.push(order);
    });

    return Object.values(grouped);
  }, [orders, suppliers]);

  // Ajouter un produit à la commande
  const handleAddProduct = () => {
    if (!selectedSupplierId || !selectedProductId || !quantity) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }

    const product = products.find((p) => p.id === selectedProductId);
    if (!product) {
      toast.error("Produit non trouvé");
      return;
    }

    const newItem: OrderItem = {
      productId: selectedProductId,
      productName: product.name,
      quantity: parseFloat(quantity),
      unit: product.unit || "pièce",
      supplierId: selectedSupplierId,
    };

    // Vérifier si le produit est déjà dans la commande
    const existingOrder = orders.find(
      (o) => o.productId === selectedProductId && o.supplierId === selectedSupplierId
    );

    if (existingOrder) {
      const updated = orders.map((o) =>
        o.productId === selectedProductId && o.supplierId === selectedSupplierId
          ? { ...o, quantity: o.quantity + parseFloat(quantity) }
          : o
      );
      setOrders(updated);
      toast.success("Quantité mise à jour");
    } else {
      setOrders([...orders, newItem]);
      toast.success("Produit ajouté à la commande");
    }

    setSelectedProductId(null);
    setQuantity("1");
    setShowAddProduct(false);
  };

  // Supprimer un produit de la commande
  const handleRemoveProduct = (productId: number, supplierId: number) => {
    const filtered = orders.filter((o) => !(o.productId === productId && o.supplierId === supplierId));
    setOrders(filtered);
    toast.success("Produit retiré");
  };

  // Générer le message WhatsApp pour une commande
  const generateWhatsAppMessage = (
    order: (typeof ordersBySupplier)[0]
  ) => {
    const items = order.items
      .map((item) => `• ${item.productName}: ${item.quantity.toFixed(2)} ${item.unit}`)
      .join("\n");

    return `Bonjour ${order.supplierName},\n\nJe souhaite commander:\n${items}\n\nMerci!`;
  };

  // Envoyer la commande par WhatsApp
  const handleSendOrder = (order: (typeof ordersBySupplier)[0]) => {
    const message = generateWhatsAppMessage(order);
    const phone = order.supplierPhone.replace(/\D/g, "");
    const waLink = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(waLink, "_blank");

    // Supprimer la commande après envoi
    setOrders(orders.filter((o) => o.supplierId !== order.supplierId));
    toast.success("Commande envoyée par WhatsApp");
  };

  if (loadingProducts || loadingSuppliers) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-5 max-w-3xl pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-primary" />
            Carnet de Commandes
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {orders.length} produit{orders.length !== 1 ? "s" : ""} en attente
          </p>
        </div>
        <Button onClick={() => setShowAddProduct(true)} className="h-11 gap-2">
          <Plus className="w-4 h-4" />
          {t("add")}
        </Button>
      </div>

      {/* Commandes par fournisseur */}
      {ordersBySupplier.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ShoppingCart className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-muted-foreground mb-4">Aucune commande en cours</p>
            <Button onClick={() => setShowAddProduct(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Ajouter un produit
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {ordersBySupplier.map((order) => (
            <Card key={order.supplierId} className="overflow-hidden">
              <CardHeader className="bg-primary/5 pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">{order.supplierName}</CardTitle>
                    {order.supplierPhone && (
                      <p className="text-xs text-muted-foreground mt-1">{order.supplierPhone}</p>
                    )}
                  </div>
                  <Badge variant="secondary">{order.items.length} produit(s)</Badge>
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                {/* Liste des produits */}
                <div className="space-y-2 mb-4">
                  {order.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.supplierId}`}
                      className="flex items-center justify-between p-2 bg-muted/50 rounded-lg"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.quantity.toFixed(2)} {item.unit}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleRemoveProduct(item.productId, item.supplierId)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Bouton d'envoi */}
                <Button
                  onClick={() => handleSendOrder(order)}
                  className="w-full bg-green-600 hover:bg-green-700 gap-2"
                >
                  <Send className="w-4 h-4" />
                  Envoyer par WhatsApp
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Ajouter produit */}
      <Dialog open={showAddProduct} onOpenChange={setShowAddProduct}>
        <DialogContent className="max-w-md mx-4">
          <DialogHeader>
            <DialogTitle>Ajouter un produit à la commande</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Sélectionner fournisseur */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Fournisseur *</label>
              <select
                value={selectedSupplierId || ""}
                onChange={(e) => setSelectedSupplierId(parseInt(e.target.value) || null)}
                className="w-full h-10 px-3 border rounded-lg bg-background text-sm"
              >
                <option value="">Sélectionner un fournisseur</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sélectionner produit */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Produit *</label>
              <select
                value={selectedProductId || ""}
                onChange={(e) => setSelectedProductId(parseInt(e.target.value) || null)}
                disabled={!selectedSupplierId}
                className="w-full h-10 px-3 border rounded-lg bg-background text-sm disabled:opacity-50"
              >
                <option value="">Sélectionner un produit</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.quantity.toFixed(2)} {p.unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Quantité */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Quantité *</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="1"
                className="h-10"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowAddProduct(false)}
              className="flex-1"
            >
              Annuler
            </Button>
            <Button onClick={handleAddProduct} className="flex-1">
              <Package className="w-4 h-4 mr-2" />
              Ajouter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
