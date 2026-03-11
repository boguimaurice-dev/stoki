import { useState, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  Bell,
  Rocket,
  ChevronRight,
  ChevronLeft,
  X,
} from "lucide-react";

const ONBOARDING_KEY = "stoki_onboarding_done";

interface OnboardingSlide {
  icon: React.ReactNode;
  titleKey: keyof typeof import("@/lib/i18n").translations.fr;
  descKey: keyof typeof import("@/lib/i18n").translations.fr;
  bg: string;
  iconBg: string;
  iconColor: string;
}

const slides: OnboardingSlide[] = [
  {
    icon: <Rocket className="w-16 h-16" />,
    titleKey: "onboardingWelcomeTitle",
    descKey: "onboardingWelcomeDesc",
    bg: "from-blue-50 to-indigo-100",
    iconBg: "bg-blue-600",
    iconColor: "text-white",
  },
  {
    icon: <LayoutDashboard className="w-16 h-16" />,
    titleKey: "onboardingDashboardTitle",
    descKey: "onboardingDashboardDesc",
    bg: "from-green-50 to-emerald-100",
    iconBg: "bg-emerald-600",
    iconColor: "text-white",
  },
  {
    icon: <Package className="w-16 h-16" />,
    titleKey: "onboardingProductsTitle",
    descKey: "onboardingProductsDesc",
    bg: "from-orange-50 to-amber-100",
    iconBg: "bg-amber-500",
    iconColor: "text-white",
  },
  {
    icon: <PlusCircle className="w-16 h-16" />,
    titleKey: "onboardingStockTitle",
    descKey: "onboardingStockDesc",
    bg: "from-purple-50 to-violet-100",
    iconBg: "bg-violet-600",
    iconColor: "text-white",
  },
  {
    icon: <Bell className="w-16 h-16" />,
    titleKey: "onboardingAlertsTitle",
    descKey: "onboardingAlertsDesc",
    bg: "from-red-50 to-rose-100",
    iconBg: "bg-rose-600",
    iconColor: "text-white",
  },
  {
    icon: <Rocket className="w-16 h-16" />,
    titleKey: "onboardingStartTitle",
    descKey: "onboardingStartDesc",
    bg: "from-blue-50 to-cyan-100",
    iconBg: "bg-blue-600",
    iconColor: "text-white",
  },
];

interface OnboardingTutorialProps {
  onComplete: () => void;
}

export default function OnboardingTutorial({ onComplete }: OnboardingTutorialProps) {
  const { t } = useLanguage();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(1);

  const isLast = currentSlide === slides.length - 1;
  const slide = slides[currentSlide];

  const goNext = () => {
    if (isLast) {
      handleComplete();
    } else {
      setDirection(1);
      setCurrentSlide((prev) => prev + 1);
    }
  };

  const goPrev = () => {
    if (currentSlide > 0) {
      setDirection(-1);
      setCurrentSlide((prev) => prev - 1);
    }
  };

  const handleComplete = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    onComplete();
  };

  const variants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 300 : -300,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -300 : 300,
      opacity: 0,
    }),
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* Skip button */}
      <div className="flex justify-end p-4">
        <button
          onClick={handleComplete}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-4 h-4" />
          {t("onboardingSkip")}
        </button>
      </div>

      {/* Slide content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 overflow-hidden">
        <AnimatePresence custom={direction} mode="wait">
          <motion.div
            key={currentSlide}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="flex flex-col items-center text-center w-full max-w-sm"
          >
            {/* Icon container */}
            <div
              className={`w-32 h-32 rounded-3xl ${slide.iconBg} flex items-center justify-center mb-8 shadow-lg`}
            >
              <div className={slide.iconColor}>{slide.icon}</div>
            </div>

            {/* Background gradient blob */}
            <div
              className={`absolute inset-0 -z-10 bg-gradient-to-b ${slide.bg} opacity-40 pointer-events-none`}
            />

            {/* Text */}
            <h1 className="text-2xl font-bold text-foreground mb-4 leading-tight">
              {t(slide.titleKey)}
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              {t(slide.descKey)}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Dots indicator */}
      <div className="flex justify-center gap-2 py-4">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => {
              setDirection(i > currentSlide ? 1 : -1);
              setCurrentSlide(i);
            }}
            className={`rounded-full transition-all duration-300 ${
              i === currentSlide
                ? "w-6 h-2 bg-primary"
                : "w-2 h-2 bg-muted-foreground/30"
            }`}
          />
        ))}
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center gap-3 px-6 pb-8">
        {currentSlide > 0 ? (
          <Button
            variant="outline"
            size="lg"
            onClick={goPrev}
            className="flex-1 h-14 text-base"
          >
            <ChevronLeft className="w-5 h-5 mr-1" />
            {t("onboardingPrev")}
          </Button>
        ) : (
          <div className="flex-1" />
        )}

        <Button
          size="lg"
          onClick={goNext}
          className="flex-1 h-14 text-base font-semibold"
        >
          {isLast ? (
            <>
              {t("onboardingStart")}
              <Rocket className="w-5 h-5 ml-2" />
            </>
          ) : (
            <>
              {t("onboardingNext")}
              <ChevronRight className="w-5 h-5 ml-1" />
            </>
          )}
        </Button>
      </div>

      {/* Step counter */}
      <div className="text-center pb-4 text-xs text-muted-foreground">
        {t("onboardingStep")} {currentSlide + 1} {t("onboardingOf")} {slides.length}
      </div>
    </div>
  );
}

/** Hook to check if onboarding should be shown */
export function useOnboarding() {
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const done = localStorage.getItem(ONBOARDING_KEY);
    if (!done) {
      setShowOnboarding(true);
    }
  }, []);

  const completeOnboarding = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    setShowOnboarding(false);
  };

  const resetOnboarding = () => {
    localStorage.removeItem(ONBOARDING_KEY);
    setShowOnboarding(true);
  };

  return { showOnboarding, completeOnboarding, resetOnboarding };
}
