import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { Language, useTranslation as getTranslation } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: keyof typeof import("@/lib/i18n").translations.fr) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("fr");
  const { t } = getTranslation(language);
  
  const { data: user } = trpc.auth.me.useQuery();
  const updateLanguageMutation = trpc.auth.updateLanguage.useMutation();

  // Sync with user's saved language preference
  useEffect(() => {
    if (user?.language) {
      setLanguageState(user.language as Language);
    }
  }, [user]);

  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    
    // Save to backend if user is authenticated
    if (user) {
      try {
        await updateLanguageMutation.mutateAsync({ language: lang });
      } catch (error) {
        console.error("Failed to update language:", error);
      }
    }
    
    // Save to localStorage for persistence
    localStorage.setItem("stoki_language", lang);
  };

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("stoki_language") as Language;
    if (saved && (saved === "fr" || saved === "en")) {
      setLanguageState(saved);
    }
  }, []);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}
