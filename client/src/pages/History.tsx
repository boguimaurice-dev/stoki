import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowUp, ArrowDown } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr, enUS } from "date-fns/locale";

export default function History() {
  const { t, language } = useLanguage();
  const { data: movements, isLoading } = trpc.stockMovements.list.useQuery();

  const locale = language === "fr" ? fr : enUS;

  type MovementsList = NonNullable<typeof movements>;
  
  const groupByDate = (movementsList: MovementsList) => {
    if (!movementsList) return {};
    
    const groups: Record<string, MovementsList> = {};
    
    movementsList.forEach((movement: any) => {
      const date = new Date(movement.createdAt).toLocaleDateString(language === "fr" ? "fr-FR" : "en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(movement);
    });
    
    return groups;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const groupedMovements = groupByDate(movements || []);

  return (
    <div className="container py-6 space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">{t("history")}</h1>
        <p className="text-muted-foreground mt-1">{t("movements")}</p>
      </div>

      {/* Movements List */}
      {Object.keys(groupedMovements).length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">{t("noMovements")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedMovements).map(([date, dateMovements]: [string, any]) => (
            <div key={date} className="space-y-3">
              <h2 className="text-lg font-semibold text-muted-foreground">{date}</h2>
              
              {dateMovements.map((movement: any) => (
                <Card key={movement.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      {/* Icon */}
                      <div
                        className={`p-2 rounded-full ${
                          movement.type === "IN"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {movement.type === "IN" ? (
                          <ArrowUp className="w-5 h-5" />
                        ) : (
                          <ArrowDown className="w-5 h-5" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold">{movement.productName}</p>
                            <p className="text-sm text-muted-foreground">
                              {movement.type === "IN" ? t("stockIn") : t("stockOut")} •{" "}
                              <span className="font-semibold">{Number(movement.quantity).toFixed(2)}</span>
                              {movement.productUnit && (
                                <span className="ml-1 text-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">{movement.productUnit}</span>
                              )}
                            </p>
                            {movement.reason && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {movement.reason}
                              </p>
                            )}
                          </div>
                          
                          <Badge
                            variant="outline"
                            className={
                              movement.type === "IN"
                                ? "bg-green-50 text-green-700 border-green-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }
                          >
                            {movement.type === "IN" ? "+" : "-"}
                            {Number(movement.quantity).toFixed(2)}
                            {movement.productUnit && ` ${movement.productUnit}`}
                          </Badge>
                        </div>

                        <p className="text-xs text-muted-foreground mt-2">
                          {formatDistanceToNow(new Date(movement.createdAt), {
                            addSuffix: true,
                            locale,
                          })}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
