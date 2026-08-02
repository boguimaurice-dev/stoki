import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Phone, Mail, MapPin, FileText, Pencil, Trash2, Star, Users } from "lucide-react";
import { toast } from "sonner";
import ContactsImporter from "@/components/ContactsImporter";

type SupplierForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
};

const emptyForm: SupplierForm = { name: "", phone: "", email: "", address: "", notes: "" };

export default function Suppliers() {
  const { t } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const { data: suppliers = [], isLoading, refetch } = trpc.suppliers.list.useQuery();
  const createMutation = trpc.suppliers.create.useMutation();
  const updateMutation = trpc.suppliers.update.useMutation();
  const deleteMutation = trpc.suppliers.delete.useMutation();

  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.phone && s.phone.includes(search)) ||
    (s.email && s.email.toLowerCase().includes(search.toLowerCase()))
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const handleContactSelected = (contact: { name: string; phone?: string; email?: string }) => {
    setForm(f => ({
      ...f,
      name: contact.name || f.name,
      phone: contact.phone || f.phone,
      email: contact.email || f.email,
    }));
  };

  const openEdit = (s: typeof suppliers[0]) => {
    setEditingId(s.id);
    setForm({ name: s.name, phone: s.phone || "", email: s.email || "", address: s.address || "", notes: s.notes || "" });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error("Le nom est requis"); return; }
    try {
      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, ...form });
        toast.success(t("supplierUpdated"));
      } else {
        await createMutation.mutateAsync(form);
        toast.success(t("supplierAdded"));
      }
      setShowForm(false);
      refetch();
    } catch {
      toast.error(t("error"));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteMutation.mutateAsync({ id });
      toast.success(t("supplierDeleted"));
      setConfirmDeleteId(null);
      refetch();
    } catch {
      toast.error(t("error"));
    }
  };

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-screen">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="container py-6 space-y-5 max-w-2xl pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            {t("suppliers")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{suppliers.length} fournisseur{suppliers.length !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={openCreate} className="h-11 gap-2">
            <Plus className="w-4 h-4" />
            {t("add")}
          </Button>
          <ContactsImporter onContactSelected={handleContactSelected} />
        </div>
      </div>

      {/* Recherche */}
      <Input
        placeholder={t("search") + " fournisseur..."}
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="h-11"
      />

      {/* Liste */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t("noSuppliers")}</p>
          <p className="text-sm mt-1">Ajoutez votre premier fournisseur pour commencer</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(s => (
            <Card key={s.id} className="border border-border">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-base truncate">{s.name}</h3>
                    </div>
                    <div className="mt-2 space-y-1">
                      {s.phone && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span>{s.phone}</span>
                        </div>
                      )}
                      {s.email && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{s.email}</span>
                        </div>
                      )}
                      {s.address && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{s.address}</span>
                        </div>
                      )}
                      {s.notes && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate italic">{s.notes}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(s)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setConfirmDeleteId(s.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Formulaire */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md mx-4">
          <DialogHeader>
            <DialogTitle>{editingId ? t("editSupplier") : t("addSupplier")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Bouton importer contact dans le formulaire */}
            {showForm && !editingId && (
              <div className="pb-2 border-b">
                <ContactsImporter onContactSelected={handleContactSelected} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>{t("supplierName")} *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ex: Grossiste Abidjan" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("supplierPhone")}</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+225 07 00 00 00 00" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("supplierEmail")}</Label>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="contact@fournisseur.com" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("supplierAddress")}</Label>
              <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Quartier, Ville" className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>{t("supplierNotes")}</Label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Notes optionnelles..." className="h-11" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)} className="flex-1">{t("cancel")}</Button>
            <Button onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending} className="flex-1">
              {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Confirmation Suppression */}
      <Dialog open={confirmDeleteId !== null} onOpenChange={() => setConfirmDeleteId(null)}>
        <DialogContent className="max-w-sm mx-4">
          <DialogHeader>
            <DialogTitle>{t("deleteSupplier")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">{t("confirmDeleteSupplier")}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDeleteId(null)} className="flex-1">{t("cancel")}</Button>
            <Button variant="destructive" onClick={() => confirmDeleteId && handleDelete(confirmDeleteId)} disabled={deleteMutation.isPending} className="flex-1">
              {deleteMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
