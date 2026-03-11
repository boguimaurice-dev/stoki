import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "./const";
import MobileNav from "./components/MobileNav";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import ProductForm from "./pages/ProductForm";
import History from "./pages/History";
import Notifications from "./pages/Notifications";
import Settings from "./pages/Settings";
import OnboardingTutorial, { useOnboarding } from "./components/OnboardingTutorial";
import AssistantIA from "./pages/AssistantIA";
import InventaireRapide from "./pages/InventaireRapide";
import Suppliers from "./pages/Suppliers";
import Subscription from "./pages/Subscription";
import { Loader2 } from "lucide-react";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    window.location.href = getLoginUrl();
    return null;
  }

  return <>{children}</>;
}

function AppContent() {
  const { showOnboarding, completeOnboarding } = useOnboarding();

  // Show onboarding tutorial on first login
  if (showOnboarding) {
    return <OnboardingTutorial onComplete={completeOnboarding} />;
  }

  return (
    <div className="min-h-screen pb-20">
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/products" component={Products} />
        <Route path="/products/new" component={ProductForm} />
        <Route path="/products/:id/edit" component={ProductForm} />
        <Route path="/history" component={History} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/settings" component={Settings} />
        <Route path="/assistant" component={AssistantIA} />
        <Route path="/inventaire" component={InventaireRapide} />
        <Route path="/suppliers" component={Suppliers} />
        <Route path="/subscription" component={Subscription} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
      <MobileNav />
    </div>
  );
}

function Router() {
  return (
    <AuthGuard>
      <AppContent />
    </AuthGuard>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LanguageProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
