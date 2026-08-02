import { useState } from "react";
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
import { useContactsAPI, type Contact } from "@/hooks/useContactsAPI";
import { Loader2, Phone, Mail, User } from "lucide-react";
import { toast } from "sonner";

type Props = {
  onContactSelected: (contact: Contact) => void;
};

export default function ContactsImporter({ onContactSelected }: Props) {
  const [open, setOpen] = useState(false);
  const { isAvailable, isLoading, error, contacts, loadContacts } = useContactsAPI();
  const [searchQuery, setSearchQuery] = useState("");

  const handleOpenDialog = async () => {
    setOpen(true);
    if (contacts.length === 0 && isAvailable) {
      await loadContacts();
    }
  };

  const handleSelectContact = (contact: Contact) => {
    onContactSelected(contact);
    setOpen(false);
    setSearchQuery("");
    toast.success(`${contact.name} sélectionné`);
  };

  const filteredContacts = contacts.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.phone?.includes(searchQuery)
  );

  if (!isAvailable) {
    return (
      <Button size="sm" variant="outline" disabled className="text-xs">
        Contacts non disponibles
      </Button>
    );
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={handleOpenDialog}
        className="text-xs"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
            Chargement...
          </>
        ) : (
          <>
            <Phone className="w-3.5 h-3.5 mr-1" />
            Importer contact
          </>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Importer un contact</DialogTitle>
            <DialogDescription>
              Sélectionnez un contact de votre téléphone pour pré-remplir les informations
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Message d'erreur */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Champ de recherche */}
            {contacts.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs">Rechercher un contact</Label>
                <Input
                  placeholder="Nom ou téléphone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="text-sm"
                />
              </div>
            )}

            {/* Liste des contacts */}
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : filteredContacts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {contacts.length === 0
                    ? "Aucun contact disponible"
                    : "Aucun contact ne correspond à votre recherche"}
                </p>
              ) : (
                filteredContacts.map((contact) => (
                  <button
                    key={contact.id}
                    onClick={() => handleSelectContact(contact)}
                    className="w-full p-3 border rounded-lg hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{contact.name}</p>
                        {contact.phone && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                            <Phone className="w-3 h-3" />
                            {contact.phone}
                          </p>
                        )}
                        {contact.email && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                            <Mail className="w-3 h-3" />
                            {contact.email}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Boutons */}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setOpen(false)}
              >
                Annuler
              </Button>
              {contacts.length === 0 && !isLoading && !error && (
                <Button
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                  onClick={loadContacts}
                >
                  <Phone className="w-4 h-4 mr-2" />
                  Charger contacts
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
