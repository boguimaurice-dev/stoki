import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LogOut, Globe, PlayCircle, MessageSquarePlus } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useOnboarding } from "@/components/OnboardingTutorial";

export default function Settings() {
  const { t, language, setLanguage } = useLanguage();
  const { user, logout } = useAuth();
  const { resetOnboarding } = useOnboarding();

  const handleLanguageChange = async (newLang: "fr" | "en") => {
    await setLanguage(newLang);
    toast.success(t("success"));
  };

  const handleLogout = async () => {
    await logout();
    window.location.href = "/";
  };

  return (
    <div className="container py-6 space-y-6 max-w-2xl pb-24">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">{t("settings")}</h1>
      </div>

      {/* User Info */}
      {user && (
        <Card>
          <CardHeader>
            <CardTitle>{language === "fr" ? "Profil" : "Profile"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-muted-foreground">{language === "fr" ? "Nom" : "Name"}</Label>
              <p className="font-medium">{user.name || "-"}</p>
            </div>
            <div>
              <Label className="text-muted-foreground">Email</Label>
              <p className="font-medium">{user.email || "-"}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Language Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            {t("language")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="language">{t("language")}</Label>
            <Select value={language} onValueChange={handleLanguageChange}>
              <SelectTrigger id="language" className="h-12 text-base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fr">{t("french")}</SelectItem>
                <SelectItem value="en">{t("english")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Feedback */}
      <Card>
        <CardContent className="p-4">
          <Link href="/feedback">
            <Button
              variant="outline"
              className="w-full"
              size="lg"
            >
              <MessageSquarePlus className="w-5 h-5 mr-2" />
              {t("feedback")}
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Replay Tutorial */}
      <Card>
        <CardContent className="p-4">
          <Button
            variant="outline"
            className="w-full"
            size="lg"
            onClick={() => {
              resetOnboarding();
              window.location.href = "/";
            }}
          >
            <PlayCircle className="w-5 h-5 mr-2" />
            {t("onboardingReplay")}
          </Button>
        </CardContent>
      </Card>

      {/* Logout */}
      <Card>
        <CardContent className="p-4">
          <Button
            variant="destructive"
            className="w-full"
            size="lg"
            onClick={handleLogout}
          >
            <LogOut className="w-5 h-5 mr-2" />
            {t("logout")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
