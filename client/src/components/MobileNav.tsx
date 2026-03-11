import { useLanguage } from "@/contexts/LanguageContext";
import { Link, useLocation } from "wouter";
import { Home, Package, History as HistoryIcon, Bell, Settings, Sparkles, ClipboardList } from "lucide-react";

export default function MobileNav() {
  const { t } = useLanguage();
  const [location] = useLocation();

  const leftItems = [
    { path: "/", icon: Home, label: t("dashboard") },
    { path: "/products", icon: Package, label: t("products") },
  ];

  const rightItems = [
    { path: "/inventaire", icon: ClipboardList, label: t("quickInventory") },
    { path: "/settings", icon: Settings, label: t("settings") },
  ];

  const isAIActive = location === "/assistant";

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-background border-t border-border z-50">
      <div className="container max-w-2xl">
        <div className="flex items-center justify-around py-2 relative">
          {/* Left items */}
          {leftItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path ||
              (item.path !== "/" && location.startsWith(item.path));

            return (
              <Link key={item.path} href={item.path}>
                <button
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                    isActive
                      ? "text-primary bg-primary/10"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-6 h-6" />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              </Link>
            );
          })}

          {/* Central AI button — floating, discrete */}
          <Link href="/assistant">
            <button
              className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition-all ${
                isAIActive
                  ? "text-primary bg-primary/10 scale-105"
                  : "text-muted-foreground hover:text-primary"
              }`}
              title={t("aiAssistant")}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                isAIActive
                  ? "bg-primary shadow-lg shadow-primary/30"
                  : "bg-primary/10"
              }`}>
                <Sparkles className={`w-5 h-5 ${isAIActive ? "text-white" : "text-primary"}`} />
              </div>
              <span className="text-xs font-medium">IA</span>
            </button>
          </Link>

          {/* Right items */}
          {rightItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path ||
              (item.path !== "/" && location.startsWith(item.path));

            return (
              <Link key={item.path} href={item.path}>
                <button
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                    isActive
                      ? "text-primary bg-primary/10"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-6 h-6" />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
