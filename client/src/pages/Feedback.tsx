import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Lightbulb, Bug, Heart, MessageSquare, Star, Send, ChevronLeft, Clock, CheckCircle2
} from "lucide-react";
import { Link } from "wouter";

type FeedbackType = "suggestion" | "bug" | "compliment" | "other";

const FEEDBACK_TYPES: { value: FeedbackType; icon: React.ElementType; colorClass: string }[] = [
  { value: "suggestion", icon: Lightbulb, colorClass: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "bug", icon: Bug, colorClass: "bg-red-100 text-red-700 border-red-200" },
  { value: "compliment", icon: Heart, colorClass: "bg-pink-100 text-pink-700 border-pink-200" },
  { value: "other", icon: MessageSquare, colorClass: "bg-blue-100 text-blue-700 border-blue-200" },
];

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  reviewed: "bg-blue-100 text-blue-700",
  resolved: "bg-green-100 text-green-700",
};

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(star => (
        <button
          key={star}
          type="button"
          onMouseEnter={() => setHovered(star)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onChange(star)}
          className="transition-transform hover:scale-110"
        >
          <Star
            className={`w-8 h-8 ${
              star <= (hovered || value)
                ? "fill-amber-400 text-amber-400"
                : "text-gray-300"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export default function Feedback() {
  const { t, language } = useLanguage();
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("suggestion");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const { data: myFeedbacks, refetch } = trpc.feedback.myFeedbacks.useQuery();

  const submitMutation = trpc.feedback.submit.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      setMessage("");
      setRating(0);
      refetch();
      toast.success(t("feedbackSubmitted"));
      setTimeout(() => setSubmitted(false), 4000);
    },
    onError: () => {
      toast.error(t("feedbackError"));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || message.length < 5) return;
    submitMutation.mutate({
      type: feedbackType,
      message: message.trim(),
      rating: rating > 0 ? rating : undefined,
    });
  };

  const getTypeLabel = (type: string) => {
    const map: Record<string, string> = {
      suggestion: t("feedbackSuggestion"),
      bug: t("feedbackBug"),
      compliment: t("feedbackCompliment"),
      other: t("feedbackOther"),
    };
    return map[type] || type;
  };

  const getStatusLabel = (status: string) => {
    const map: Record<string, string> = {
      pending: language === "fr" ? "En attente" : "Pending",
      reviewed: language === "fr" ? "Examiné" : "Reviewed",
      resolved: language === "fr" ? "Résolu" : "Resolved",
    };
    return map[status] || status;
  };

  return (
    <div className="container py-6 space-y-6 max-w-2xl pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/settings">
          <button className="p-2 rounded-lg hover:bg-muted transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{t("feedback")}</h1>
          <p className="text-sm text-muted-foreground">{t("feedbackDesc")}</p>
        </div>
      </div>

      {/* Formulaire */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("feedbackTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {submitted ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <CheckCircle2 className="w-16 h-16 text-green-500" />
              <p className="text-lg font-semibold text-green-700">{t("feedbackSubmitted")}</p>
              <p className="text-sm text-muted-foreground">
                {language === "fr" ? "Nous lisons chaque message avec attention." : "We read every message carefully."}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Type de feedback */}
              <div className="space-y-2">
                <Label>{t("feedbackType")}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {FEEDBACK_TYPES.map(({ value, icon: Icon, colorClass }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFeedbackType(value)}
                      className={`flex items-center gap-2 px-4 py-3 rounded-xl border-2 transition-all text-sm font-medium ${
                        feedbackType === value
                          ? colorClass + " border-current"
                          : "bg-background border-border text-muted-foreground hover:border-primary/30"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {getTypeLabel(value)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message */}
              <div className="space-y-2">
                <Label htmlFor="feedback-message">{t("feedbackMessage")}</Label>
                <Textarea
                  id="feedback-message"
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder={t("feedbackMessagePlaceholder")}
                  rows={4}
                  className="text-base resize-none"
                  maxLength={2000}
                />
                <p className="text-xs text-muted-foreground text-right">{message.length}/2000</p>
              </div>

              {/* Note */}
              <div className="space-y-2">
                <Label>{t("feedbackRating")} ({language === "fr" ? "optionnel" : "optional"})</Label>
                <StarRating value={rating} onChange={setRating} />
              </div>

              <Button
                type="submit"
                className="w-full h-12 text-base"
                disabled={submitMutation.isPending || message.trim().length < 5}
              >
                {submitMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    {language === "fr" ? "Envoi..." : "Sending..."}
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Send className="w-4 h-4" />
                    {t("feedbackSubmit")}
                  </span>
                )}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Historique */}
      {myFeedbacks && myFeedbacks.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-muted-foreground">{t("feedbackHistory")}</h2>
          {myFeedbacks.map(fb => {
            const typeInfo = FEEDBACK_TYPES.find(t => t.value === fb.type);
            const Icon = typeInfo?.icon || MessageSquare;
            return (
              <Card key={fb.id} className="overflow-hidden">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${typeInfo?.colorClass || ""}`}>
                        <Icon className="w-3 h-3" />
                        {getTypeLabel(fb.type)}
                      </span>
                      {fb.rating && (
                        <span className="flex items-center gap-0.5 text-xs text-amber-600">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {fb.rating}/5
                        </span>
                      )}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[fb.status] || ""}`}>
                      {getStatusLabel(fb.status)}
                    </span>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">{fb.message}</p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {new Date(fb.createdAt).toLocaleDateString(language === "fr" ? "fr-FR" : "en-US", {
                      day: "numeric", month: "long", year: "numeric"
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {myFeedbacks && myFeedbacks.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-4">{t("feedbackNoHistory")}</p>
      )}
    </div>
  );
}
