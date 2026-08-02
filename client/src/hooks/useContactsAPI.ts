import { useState, useCallback } from "react";

// Déclarer l'API Contacts pour TypeScript
declare global {
  interface Navigator {
    contacts?: ContactsManager;
  }
}

interface ContactsManager {
  select(props: string[], options?: { multiple?: boolean }): Promise<ContactInfo[]>;
}

interface ContactInfo {
  name?: string[];
  tel?: string[];
  email?: string[];
}

export interface Contact {
  id: string;
  name: string;
  phone?: string;
  email?: string;
}

export function useContactsAPI() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);

  // Vérifier si l'API Contacts est disponible
  const isAvailable = useCallback(() => {
    return "contacts" in navigator && "ContactsManager" in window;
  }, []);

  // Charger les contacts du téléphone
  const loadContacts = useCallback(async () => {
    if (!isAvailable()) {
      setError("L'API Contacts n'est pas disponible sur ce navigateur");
      return [];
    }

    setIsLoading(true);
    setError(null);

    try {
      const contactsManager = navigator.contacts;
      
      // Demander les permissions
      const props = ["name", "tel", "email"];
      const opts = { multiple: true };

      const selectedContacts = await contactsManager?.select(props, opts);

      if (!selectedContacts || selectedContacts.length === 0) {
        setContacts([]);
        return [];
      }

      // Transformer les contacts au format de l'app
      const formattedContacts: Contact[] = (selectedContacts || []).map(
        (contact: ContactInfo, index: number) => ({
          id: `contact-${index}-${Date.now()}`,
          name: (contact.name?.[0] as string) || "Sans nom",
          phone: (contact.tel?.[0] as string) || undefined,
          email: (contact.email?.[0] as string) || undefined,
        })
      );

      setContacts(formattedContacts);
      return formattedContacts;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Erreur lors du chargement des contacts";
      setError(errorMessage);
      console.error("[ContactsAPI] Erreur:", err);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [isAvailable]);

  return {
    isAvailable: isAvailable(),
    isLoading,
    error,
    contacts,
    loadContacts,
  };
}
