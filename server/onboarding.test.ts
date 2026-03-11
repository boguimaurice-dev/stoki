import { describe, expect, it, beforeEach } from "vitest";

// Simulating localStorage behavior for onboarding logic
const ONBOARDING_KEY = "stoki_onboarding_done";

const mockStorage: Record<string, string> = {};

const mockLocalStorage = {
  getItem: (key: string) => mockStorage[key] ?? null,
  setItem: (key: string, value: string) => { mockStorage[key] = value; },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); },
};

// Onboarding logic (mirrors the hook logic)
function shouldShowOnboarding(storage: typeof mockLocalStorage): boolean {
  return storage.getItem(ONBOARDING_KEY) === null;
}

function completeOnboarding(storage: typeof mockLocalStorage): void {
  storage.setItem(ONBOARDING_KEY, "true");
}

function resetOnboarding(storage: typeof mockLocalStorage): void {
  storage.removeItem(ONBOARDING_KEY);
}

describe("Onboarding Logic", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
  });

  it("should show onboarding for new users (no localStorage key)", () => {
    const result = shouldShowOnboarding(mockLocalStorage);
    expect(result).toBe(true);
  });

  it("should NOT show onboarding after completion", () => {
    completeOnboarding(mockLocalStorage);
    const result = shouldShowOnboarding(mockLocalStorage);
    expect(result).toBe(false);
  });

  it("should show onboarding again after reset", () => {
    completeOnboarding(mockLocalStorage);
    resetOnboarding(mockLocalStorage);
    const result = shouldShowOnboarding(mockLocalStorage);
    expect(result).toBe(true);
  });

  it("should persist completion state in localStorage", () => {
    completeOnboarding(mockLocalStorage);
    const stored = mockLocalStorage.getItem(ONBOARDING_KEY);
    expect(stored).toBe("true");
  });

  it("should remove key on reset", () => {
    completeOnboarding(mockLocalStorage);
    resetOnboarding(mockLocalStorage);
    const stored = mockLocalStorage.getItem(ONBOARDING_KEY);
    expect(stored).toBeNull();
  });
});

describe("Onboarding Slides Content", () => {
  const frSlides = [
    { title: "Bienvenue sur STOKI !", desc: "Votre cahier de stock intelligent." },
    { title: "Tableau de bord", desc: "Visualisez l'état de votre stock" },
    { title: "Gérez vos produits", desc: "Ajoutez vos produits facilement." },
    { title: "Ajustez en 1 clic", desc: "Utilisez les boutons + et -" },
    { title: "Alertes automatiques", desc: "Recevez des notifications" },
    { title: "Prêt à démarrer !", desc: "Commencez par ajouter vos premiers produits." },
  ];

  it("should have exactly 6 slides", () => {
    expect(frSlides).toHaveLength(6);
  });

  it("should have a welcome slide as first slide", () => {
    expect(frSlides[0].title).toContain("Bienvenue");
  });

  it("should have a call-to-action as last slide", () => {
    expect(frSlides[frSlides.length - 1].title).toContain("Prêt");
  });

  it("all slides should have title and description", () => {
    frSlides.forEach((slide, i) => {
      expect(slide.title, `Slide ${i + 1} missing title`).toBeTruthy();
      expect(slide.desc, `Slide ${i + 1} missing description`).toBeTruthy();
    });
  });
});
