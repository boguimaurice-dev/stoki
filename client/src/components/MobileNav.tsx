import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Link, useLocation } from "wouter";
import {
  Home, Package, Bell, Settings, Sparkles, ClipboardList,
  History as HistoryIcon, Users, CreditCard, MoreHorizontal, X, MessageSquarePlus, ShoppingCart
} from "lucide-react";

export default function MobileNav() {
  const { t } = useLanguage();
  const [location] = useLocation();
  const [showMore, setShowMore] = useState(false);

  const mainLeft = [
    { path: "/", icon: Home, label: t("dashboard") },
    { path: "/products", icon: Package, label: t("products") },
  ];

  const mainRight = [
    { path: "/inventaire", icon: ClipboardList, label: t("quickInventory") },
    { path: "/notifications", icon: Bell, label: t("notifications") },
  ];

  const moreItems = [
    { path: "/orders", icon: ShoppingCart, label: "Commandes" },
    { path: "/suppliers", icon: Users, label: t("suppliers") },
    { path: "/history", icon: HistoryIcon, label: t("history") },
    { path: "/subscription", icon: CreditCard, label: t("subscription") },
    { path: "/feedback", icon: MessageSquarePlus, label: t("feedback") },
    { path: "/settings", icon: Settings, label: t("settings") },
  ];

  const isAIActive = location === "/assistant";
  const isMoreActive = moreItems.some(i => location === i.path || (i.path !== "/" && location.startsWith(i.path)));

  return (
    <>
      {/* Overlay menu "Plus" */}
      {showMore && (
        <div className="fixed inset-0 z-40" onClick={() => setShowMore(false)}>
          <div className="absolute bottom-20 left-0 right-0 mx-auto max-w-2xl px-4" onClick={e => e.stopPropagation()}>
            <div className="bg-background border border-border rounded-2xl shadow-xl overflow-hidden">
              <div className="grid grid-cols-2 divide-x divide-y divide-border">
                {moreItems.map(item => {
                  const Icon = item.icon;
                  const isActive = location === item.path || (item.path !== "/" && location.startsWith(item.path));
                  return (
                    <Link key={item.path} href={item.path}>
                      <button
                        onClick={() => setShowMore(false)}
                        className={`w-full flex items-center gap-3 px-5 py-4 transition-colors ${
                          isActive ? "text-primary bg-primary/5" : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <span className="text-sm font-medium">{item.label}</span>
                      </button>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barre de navigation principale */}
      <nav className="fixed bottom-0 left-0 right-0 bg-background border-t border-border z-50">
        <div className="container max-w-2xl">
          <div className="flex items-center justify-around py-2 relative">
            {/* Left items */}
            {mainLeft.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.path ||
                (item.path !== "/" && location.startsWith(item.path));
              return (
                <Link key={item.path} href={item.path}>
                  <button className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                    isActive ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
                  }`}>
                    <Icon className="w-6 h-6" />
                    <span className="text-xs font-medium">{item.label}</span>
                  </button>
                </Link>
              );
            })}

            {/* Bouton IA central */}
            <Link href="/assistant">
              <button
                className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition-all ${
                  isAIActive ? "text-primary bg-primary/10 scale-105" : "text-muted-foreground hover:text-primary"
                }`}
                title={t("aiAssistant")}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  isAIActive ? "bg-primary shadow-lg shadow-primary/30" : "bg-primary/10"
                }`}>
                  <Sparkles className={`w-5 h-5 ${isAIActive ? "text-white" : "text-primary"}`} />
                </div>
                <span className="text-xs font-medium">IA</span>
              </button>
            </Link>

            {/* Right items */}
            {mainRight.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.path ||
                (item.path !== "/" && location.startsWith(item.path));
              return (
                <Link key={item.path} href={item.path}>
                  <button className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                    isActive ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
                  }`}>
                    <Icon className="w-6 h-6" />
                    <span className="text-xs font-medium">{item.label}</span>
                  </button>
                </Link>
              );
            })}

            {/* Bouton Plus */}
            <button
              onClick={() => setShowMore(v => !v)}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors z-50 ${
                isMoreActive || showMore ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
              }`}
              title="Plus d'options"
            >
              {showMore ? <X className="w-6 h-6" /> : <MoreHorizontal className="w-6 h-6" />}
              <span className="text-xs font-medium">Plus</span>
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
