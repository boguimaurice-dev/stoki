import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertTriangle, XCircle, Check } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";

export default function Notifications() {
  const { t, language } = useLanguage();
  const { data: notifications, isLoading } = trpc.notifications.list.useQuery();
  const markAsReadMutation = trpc.notifications.markAsRead.useMutation();
  const utils = trpc.useUtils();

  const locale = language === "fr" ? fr : enUS;

  const handleMarkAsRead = async (id: number) => {
    try {
      await markAsReadMutation.mutateAsync({ id });
      utils.notifications.list.invalidate();
      utils.notifications.getUnreadCount.invalidate();
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-6 max-w-2xl pb-24">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">{t("notifications")}</h1>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {notifications?.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">{t("noNotifications")}</p>
            </CardContent>
          </Card>
        ) : (
          notifications?.map((notification) => (
            <Card
              key={notification.id}
              className={notification.isRead === 0 ? "border-primary/50 bg-primary/5" : ""}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {/* Icon */}
                  <div
                    className={`p-2 rounded-full ${
                      notification.type === "OUT_OF_STOCK"
                        ? "bg-red-100 text-red-700"
                        : "bg-orange-100 text-orange-700"
                    }`}
                  >
                    {notification.type === "OUT_OF_STOCK" ? (
                      <XCircle className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <p className="font-medium">{notification.message}</p>
                      {notification.isRead === 0 && (
                        <Badge className="bg-primary text-primary-foreground ml-2">
                          {language === "fr" ? "Nouveau" : "New"}
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground mb-3">
                      {formatDistanceToNow(new Date(notification.createdAt), {
                        addSuffix: true,
                        locale,
                      })}
                    </p>

                    {notification.isRead === 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkAsRead(notification.id)}
                      >
                        <Check className="w-4 h-4 mr-2" />
                        {t("markAsRead")}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
