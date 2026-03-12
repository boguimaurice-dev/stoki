import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, AlertTriangle, XCircle, Check, Bell, CreditCard } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";

type NotificationType = "LOW_STOCK" | "OUT_OF_STOCK" | "system";

function NotificationIcon({ type }: { type: NotificationType }) {
  if (type === "OUT_OF_STOCK") {
    return (
      <div className="p-2 rounded-full bg-red-100 text-red-700">
        <XCircle className="w-5 h-5" />
      </div>
    );
  }
  if (type === "LOW_STOCK") {
    return (
      <div className="p-2 rounded-full bg-orange-100 text-orange-700">
        <AlertTriangle className="w-5 h-5" />
      </div>
    );
  }
  // system
  return (
    <div className="p-2 rounded-full bg-blue-100 text-blue-700">
      <CreditCard className="w-5 h-5" />
    </div>
  );
}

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
      <div className="flex items-center gap-3">
        <Bell className="w-7 h-7 text-primary" />
        <h1 className="text-3xl font-bold">{t("notifications")}</h1>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {notifications?.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Bell className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-30" />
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
                  <NotificationIcon type={notification.type as NotificationType} />

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      {/* Titre (si disponible) */}
                      {notification.title ? (
                        <p className="font-semibold text-sm">{notification.title}</p>
                      ) : (
                        <p className="font-medium text-sm">{notification.message}</p>
                      )}
                      {notification.isRead === 0 && (
                        <Badge className="bg-primary text-primary-foreground shrink-0 text-xs">
                          {language === "fr" ? "Nouveau" : "New"}
                        </Badge>
                      )}
                    </div>

                    {/* Message (affiché seulement si titre existe) */}
                    {notification.title && (
                      <p className="text-sm text-muted-foreground mb-1">{notification.message}</p>
                    )}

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
