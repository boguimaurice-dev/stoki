import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { useAuth } from "@/_core/hooks/useAuth";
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
import Feedback from "./pages/Feedback";
import LandingPage from "./pages/LandingPage";
import ReportsHistory from "./pages/ReportsHistory";
import Journal from "./pages/Journal";
import OrderNotebook from "./pages/OrderNotebook";
import { Loader2 } from "lucide-react";

function AppContent() {
  const { isAuthenticated, loading } = useAuth();
  const { showOnboarding, completeOnboarding } = useOnboarding();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Utilisateur non connecté → landing page publique
  if (!isAuthenticated) {
    return <LandingPage />;
  }

  // Onboarding tutorial (first login)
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
        <Route path="/orders" component={OrderNotebook} />
        <Route path="/subscription" component={Subscription} />
        <Route path="/feedback" component={Feedback} />
        <Route path="/reports" component={ReportsHistory} />
        <Route path="/journal" component={Journal} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
      <MobileNav />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LanguageProvider>
          <TooltipProvider>
            <Toaster />
            <AppContent />
          </TooltipProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
