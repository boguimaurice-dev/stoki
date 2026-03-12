import { useState } from "react";
import { getLoginUrl } from "@/const";
import {
  Package, TrendingUp, Bell, Smartphone, Wifi, MessageCircle,
  Star, ChevronRight, Check, Globe, Zap, Shield, BarChart3,
  Users, ArrowRight, Menu, X
} from "lucide-react";

type Lang = "fr" | "en";

const content = {
  fr: {
    nav: {
      features: "Fonctionnalités",
      pricing: "Tarifs",
      start: "Commencer gratuitement",
    },
    hero: {
      badge: "Pour les petits commerces africains",
      title: "Votre cahier de stock",
      titleAccent: "intelligent",
      subtitle: "STOKI vous aide à savoir ce que vous avez en stock et quand racheter. Simple, rapide, conçu pour votre téléphone.",
      cta: "Commencer gratuitement",
      ctaSub: "Aucune carte bancaire requise",
      stats: [
        { value: "30 sec", label: "pour ajouter un produit" },
        { value: "100%", label: "fonctionne hors ligne" },
        { value: "0 FCFA", label: "pour commencer" },
      ],
    },
    problem: {
      title: "Vous reconnaissez-vous ?",
      items: [
        { icon: "😰", text: "Vous découvrez la rupture de stock au moment de la vente" },
        { icon: "📝", text: "Votre cahier papier est difficile à lire et à tenir à jour" },
        { icon: "📞", text: "Vous oubliez d'appeler votre fournisseur à temps" },
        { icon: "💸", text: "Vous perdez des ventes à cause d'un stock mal géré" },
      ],
    },
    features: {
      title: "Tout ce dont vous avez besoin",
      subtitle: "Des outils simples et puissants pour gérer votre stock sans stress",
      items: [
        {
          icon: Package,
          color: "bg-blue-100 text-blue-600",
          title: "Gestion simple",
          desc: "Ajoutez vos produits en quelques secondes. Boutons + et - pour ajuster le stock instantanément.",
        },
        {
          icon: Bell,
          color: "bg-orange-100 text-orange-600",
          title: "Alertes automatiques",
          desc: "Recevez une alerte dès qu'un produit est en rupture ou bientôt épuisé. Ne soyez plus jamais pris au dépourvu.",
        },
        {
          icon: TrendingUp,
          color: "bg-green-100 text-green-600",
          title: "Prévisions intelligentes",
          desc: "STOKI calcule combien de jours il vous reste de stock selon votre rythme de vente des 30 derniers jours.",
        },
        {
          icon: Zap,
          color: "bg-purple-100 text-purple-600",
          title: "Assistant IA",
          desc: "Dites simplement \"J'ai reçu 50 sacs de riz\" et STOKI met à jour votre stock automatiquement.",
        },
        {
          icon: MessageCircle,
          color: "bg-green-100 text-green-700",
          title: "Commande WhatsApp",
          desc: "Commandez directement à vos fournisseurs via WhatsApp depuis l'application, avec un message pré-rempli.",
        },
        {
          icon: Wifi,
          color: "bg-gray-100 text-gray-600",
          title: "Fonctionne hors ligne",
          desc: "Pas de connexion internet ? Pas de problème. STOKI fonctionne même sans réseau.",
        },
      ],
    },
    howItWorks: {
      title: "Comment ça marche ?",
      steps: [
        { num: "1", title: "Créez votre compte", desc: "Inscription gratuite en 30 secondes avec votre téléphone." },
        { num: "2", title: "Ajoutez vos produits", desc: "Entrez le nom, la quantité et le seuil d'alerte de chaque produit." },
        { num: "3", title: "Gérez en temps réel", desc: "Mettez à jour votre stock après chaque vente ou réception de marchandise." },
        { num: "4", title: "Recevez des alertes", desc: "STOKI vous prévient quand il faut racheter. Vous ne manquez plus rien." },
      ],
    },
    pricing: {
      title: "Des tarifs adaptés à votre budget",
      subtitle: "Commencez gratuitement. Passez à un plan payant quand vous êtes prêt.",
      plans: [
        {
          name: "Essai gratuit",
          price: "0 FCFA",
          period: "",
          desc: "Pour découvrir STOKI",
          features: ["Jusqu'à 20 produits", "Alertes de stock", "Historique 7 jours", "Support communautaire"],
          cta: "Commencer maintenant",
          highlight: false,
        },
        {
          name: "Mensuel",
          price: "2 000 FCFA",
          period: "/ mois",
          desc: "Pour les commerçants actifs",
          features: ["Produits illimités", "Assistant IA", "Prévisions de rupture", "Export Excel", "Fournisseurs", "Rapport hebdomadaire", "Support prioritaire"],
          cta: "S'abonner",
          highlight: true,
        },
        {
          name: "Trimestriel",
          price: "5 000 FCFA",
          period: "/ 3 mois",
          desc: "Économisez 17%",
          features: ["Tout du plan mensuel", "Économie de 1 000 FCFA", "Orange Money, MTN, Moov"],
          cta: "S'abonner",
          highlight: false,
        },
      ],
    },
    testimonials: {
      title: "Ils utilisent STOKI",
      items: [
        {
          name: "Aminata K.",
          role: "Épicerie, Cocody",
          text: "Avant STOKI, je découvrais la rupture de riz au moment où le client demandait. Maintenant je suis prévenue 3 jours avant !",
          stars: 5,
        },
        {
          name: "Kofi M.",
          role: "Provende, Yopougon",
          text: "L'assistant IA est magique. Je dis juste ce que j'ai reçu et le stock se met à jour tout seul.",
          stars: 5,
        },
        {
          name: "Fatou D.",
          role: "Boutique vivriers, Adjamé",
          text: "Simple à utiliser, même sans être fort en technologie. Mon cahier papier prend la poussière maintenant.",
          stars: 5,
        },
      ],
    },
    cta: {
      title: "Prêt à gérer votre stock intelligemment ?",
      subtitle: "Rejoignez les commerçants qui font confiance à STOKI pour ne plus jamais manquer de stock.",
      button: "Commencer gratuitement",
      sub: "Aucune carte bancaire • Annulation à tout moment",
    },
    footer: {
      tagline: "Le cahier de stock intelligent des petits commerces africains.",
      links: ["Fonctionnalités", "Tarifs", "Contact"],
      copy: "© 2026 STOKI. Conçu avec ❤️ pour l'Afrique.",
    },
  },
  en: {
    nav: {
      features: "Features",
      pricing: "Pricing",
      start: "Start for free",
    },
    hero: {
      badge: "For small African businesses",
      title: "Your smart",
      titleAccent: "stock notebook",
      subtitle: "STOKI helps you know what you have in stock and when to reorder. Simple, fast, designed for your phone.",
      cta: "Start for free",
      ctaSub: "No credit card required",
      stats: [
        { value: "30 sec", label: "to add a product" },
        { value: "100%", label: "works offline" },
        { value: "0 FCFA", label: "to get started" },
      ],
    },
    problem: {
      title: "Do you recognize yourself?",
      items: [
        { icon: "😰", text: "You discover stockouts at the moment of sale" },
        { icon: "📝", text: "Your paper notebook is hard to read and keep updated" },
        { icon: "📞", text: "You forget to call your supplier on time" },
        { icon: "💸", text: "You lose sales due to poor stock management" },
      ],
    },
    features: {
      title: "Everything you need",
      subtitle: "Simple and powerful tools to manage your stock without stress",
      items: [
        {
          icon: Package,
          color: "bg-blue-100 text-blue-600",
          title: "Simple management",
          desc: "Add your products in seconds. + and - buttons to adjust stock instantly.",
        },
        {
          icon: Bell,
          color: "bg-orange-100 text-orange-600",
          title: "Automatic alerts",
          desc: "Get an alert when a product is out of stock or running low. Never be caught off guard again.",
        },
        {
          icon: TrendingUp,
          color: "bg-green-100 text-green-600",
          title: "Smart forecasts",
          desc: "STOKI calculates how many days of stock you have left based on your last 30 days of sales.",
        },
        {
          icon: Zap,
          color: "bg-purple-100 text-purple-600",
          title: "AI Assistant",
          desc: "Just say \"I received 50 bags of rice\" and STOKI updates your stock automatically.",
        },
        {
          icon: MessageCircle,
          color: "bg-green-100 text-green-700",
          title: "WhatsApp orders",
          desc: "Order directly from your suppliers via WhatsApp from the app, with a pre-filled message.",
        },
        {
          icon: Wifi,
          color: "bg-gray-100 text-gray-600",
          title: "Works offline",
          desc: "No internet connection? No problem. STOKI works even without a network.",
        },
      ],
    },
    howItWorks: {
      title: "How does it work?",
      steps: [
        { num: "1", title: "Create your account", desc: "Free registration in 30 seconds with your phone." },
        { num: "2", title: "Add your products", desc: "Enter the name, quantity and alert threshold for each product." },
        { num: "3", title: "Manage in real time", desc: "Update your stock after each sale or merchandise receipt." },
        { num: "4", title: "Receive alerts", desc: "STOKI notifies you when to reorder. You never miss anything." },
      ],
    },
    pricing: {
      title: "Pricing adapted to your budget",
      subtitle: "Start for free. Upgrade to a paid plan when you're ready.",
      plans: [
        {
          name: "Free trial",
          price: "0 FCFA",
          period: "",
          desc: "To discover STOKI",
          features: ["Up to 20 products", "Stock alerts", "7-day history", "Community support"],
          cta: "Start now",
          highlight: false,
        },
        {
          name: "Monthly",
          price: "2,000 FCFA",
          period: "/ month",
          desc: "For active merchants",
          features: ["Unlimited products", "AI Assistant", "Stock forecasts", "Excel export", "Suppliers", "Weekly report", "Priority support"],
          cta: "Subscribe",
          highlight: true,
        },
        {
          name: "Quarterly",
          price: "5,000 FCFA",
          period: "/ 3 months",
          desc: "Save 17%",
          features: ["Everything in monthly", "Save 1,000 FCFA", "Orange Money, MTN, Moov"],
          cta: "Subscribe",
          highlight: false,
        },
      ],
    },
    testimonials: {
      title: "They use STOKI",
      items: [
        {
          name: "Aminata K.",
          role: "Grocery store, Cocody",
          text: "Before STOKI, I discovered rice stockouts when the customer asked. Now I'm warned 3 days in advance!",
          stars: 5,
        },
        {
          name: "Kofi M.",
          role: "Feed store, Yopougon",
          text: "The AI assistant is magical. I just say what I received and the stock updates itself.",
          stars: 5,
        },
        {
          name: "Fatou D.",
          role: "Grocery shop, Adjamé",
          text: "Simple to use, even without being tech-savvy. My paper notebook is collecting dust now.",
          stars: 5,
        },
      ],
    },
    cta: {
      title: "Ready to manage your stock intelligently?",
      subtitle: "Join merchants who trust STOKI to never run out of stock again.",
      button: "Start for free",
      sub: "No credit card • Cancel anytime",
    },
    footer: {
      tagline: "The smart stock notebook for small African businesses.",
      links: ["Features", "Pricing", "Contact"],
      copy: "© 2026 STOKI. Made with ❤️ for Africa.",
    },
  },
};

export default function LandingPage() {
  const [lang, setLang] = useState<Lang>("fr");
  const [menuOpen, setMenuOpen] = useState(false);
  const c = content[lang];

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">
      {/* ── NAVIGATION ── */}
      <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-100 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Package className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900">STOKI</span>
          </div>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-6">
            <button onClick={() => scrollTo("features")} className="text-sm text-gray-600 hover:text-blue-600 transition-colors">{c.nav.features}</button>
            <button onClick={() => scrollTo("pricing")} className="text-sm text-gray-600 hover:text-blue-600 transition-colors">{c.nav.pricing}</button>
            <button
              onClick={() => setLang(l => l === "fr" ? "en" : "fr")}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 transition-colors"
            >
              <Globe className="w-4 h-4" />
              {lang === "fr" ? "EN" : "FR"}
            </button>
            <a
              href={getLoginUrl()}
              className="bg-blue-600 text-white text-sm font-semibold px-5 py-2 rounded-xl hover:bg-blue-700 transition-colors"
            >
              {c.nav.start}
            </a>
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center gap-3 md:hidden">
            <button onClick={() => setLang(l => l === "fr" ? "en" : "fr")} className="text-gray-500">
              <Globe className="w-5 h-5" />
            </button>
            <button onClick={() => setMenuOpen(v => !v)} className="text-gray-700">
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-3">
            <button onClick={() => scrollTo("features")} className="block w-full text-left text-gray-700 py-2">{c.nav.features}</button>
            <button onClick={() => scrollTo("pricing")} className="block w-full text-left text-gray-700 py-2">{c.nav.pricing}</button>
            <a
              href={getLoginUrl()}
              className="block w-full text-center bg-blue-600 text-white font-semibold py-3 rounded-xl"
            >
              {c.nav.start}
            </a>
          </div>
        )}
      </nav>

      {/* ── HERO ── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50 pt-16 pb-20 px-4">
        {/* Background decoration */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-100 rounded-full opacity-30 -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-100 rounded-full opacity-30 translate-y-1/2 -translate-x-1/2" />

        <div className="relative max-w-5xl mx-auto">
          <div className="max-w-2xl">
            {/* Badge */}
            <span className="inline-flex items-center gap-1.5 bg-blue-100 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
              <Smartphone className="w-3.5 h-3.5" />
              {c.hero.badge}
            </span>

            {/* Title */}
            <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight mb-4">
              {c.hero.title}{" "}
              <span className="text-blue-600">{c.hero.titleAccent}</span>
            </h1>

            <p className="text-lg text-gray-600 mb-8 leading-relaxed">
              {c.hero.subtitle}
            </p>

            {/* CTA */}
            <div className="flex flex-col sm:flex-row gap-3 mb-10">
              <a
                href={getLoginUrl()}
                className="flex items-center justify-center gap-2 bg-blue-600 text-white font-bold text-base px-8 py-4 rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 hover:shadow-xl hover:-translate-y-0.5"
              >
                {c.hero.cta}
                <ArrowRight className="w-5 h-5" />
              </a>
              <p className="text-sm text-gray-500 self-center">{c.hero.ctaSub}</p>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap gap-6">
              {c.hero.stats.map((stat, i) => (
                <div key={i} className="text-center">
                  <div className="text-2xl font-extrabold text-blue-600">{stat.value}</div>
                  <div className="text-xs text-gray-500">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Phone mockup */}
          <div className="absolute right-0 top-0 hidden lg:block w-64 xl:w-80">
            <div className="bg-gray-900 rounded-[2.5rem] p-3 shadow-2xl rotate-3 hover:rotate-0 transition-transform duration-500">
              <div className="bg-white rounded-[2rem] overflow-hidden">
                {/* Status bar */}
                <div className="bg-blue-600 px-4 py-3 flex items-center justify-between">
                  <span className="text-white text-sm font-bold">STOKI</span>
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-white/60 rounded-full" />
                    <div className="w-2 h-2 bg-white/60 rounded-full" />
                    <div className="w-2 h-2 bg-white rounded-full" />
                  </div>
                </div>
                {/* Mock content */}
                <div className="p-3 space-y-2">
                  <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full" />
                    <div>
                      <div className="text-xs font-semibold text-red-700">Riz 25kg</div>
                      <div className="text-xs text-red-500">0 sac — Rupture</div>
                    </div>
                  </div>
                  <div className="bg-orange-50 border border-orange-200 rounded-xl p-2.5 flex items-center gap-2">
                    <div className="w-2 h-2 bg-orange-500 rounded-full" />
                    <div>
                      <div className="text-xs font-semibold text-orange-700">Huile palme</div>
                      <div className="text-xs text-orange-500">3 bouteilles — Bas</div>
                    </div>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded-xl p-2.5 flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    <div>
                      <div className="text-xs font-semibold text-green-700">Farine de blé</div>
                      <div className="text-xs text-green-500">24 sacs — OK</div>
                    </div>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded-xl p-2.5 flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    <div>
                      <div className="text-xs font-semibold text-green-700">Sucre</div>
                      <div className="text-xs text-green-500">12 kg — OK</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── PROBLEM ── */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center text-gray-900 mb-10">{c.problem.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {c.problem.items.map((item, i) => (
              <div key={i} className="flex items-start gap-3 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <span className="text-2xl">{item.icon}</span>
                <p className="text-gray-700 text-sm leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="features" className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">{c.features.title}</h2>
            <p className="text-gray-500 max-w-xl mx-auto">{c.features.subtitle}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {c.features.items.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <div key={i} className="bg-gray-50 rounded-2xl p-5 hover:shadow-md transition-shadow border border-gray-100">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${feature.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1">{feature.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{feature.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-16 px-4 bg-blue-600">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center text-white mb-12">{c.howItWorks.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {c.howItWorks.steps.map((step, i) => (
              <div key={i} className="relative text-center">
                {i < c.howItWorks.steps.length - 1 && (
                  <div className="hidden lg:block absolute top-6 left-[calc(50%+2rem)] right-0 h-0.5 bg-blue-400" />
                )}
                <div className="w-12 h-12 bg-white text-blue-600 rounded-full flex items-center justify-center text-lg font-extrabold mx-auto mb-4 shadow-lg">
                  {step.num}
                </div>
                <h3 className="font-bold text-white mb-1">{step.title}</h3>
                <p className="text-blue-100 text-sm leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ── */}
      <section id="pricing" className="py-16 px-4 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">{c.pricing.title}</h2>
            <p className="text-gray-500">{c.pricing.subtitle}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {c.pricing.plans.map((plan, i) => (
              <div
                key={i}
                className={`rounded-2xl p-6 border-2 relative ${
                  plan.highlight
                    ? "border-blue-600 bg-blue-50 shadow-xl shadow-blue-100"
                    : "border-gray-200 bg-white"
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                    {lang === "fr" ? "Populaire" : "Popular"}
                  </span>
                )}
                <h3 className="font-bold text-gray-900 mb-1">{plan.name}</h3>
                <p className="text-xs text-gray-500 mb-3">{plan.desc}</p>
                <div className="flex items-baseline gap-1 mb-5">
                  <span className="text-3xl font-extrabold text-gray-900">{plan.price}</span>
                  <span className="text-gray-500 text-sm">{plan.period}</span>
                </div>
                <ul className="space-y-2 mb-6">
                  {plan.features.map((f, j) => (
                    <li key={j} className="flex items-center gap-2 text-sm text-gray-700">
                      <Check className="w-4 h-4 text-green-500 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  href={getLoginUrl()}
                  className={`block text-center font-semibold py-3 rounded-xl transition-colors ${
                    plan.highlight
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {plan.cta}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center text-gray-900 mb-10">{c.testimonials.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {c.testimonials.items.map((t, i) => (
              <div key={i} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: t.stars }).map((_, j) => (
                    <Star key={j} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-gray-700 leading-relaxed mb-4 italic">"{t.text}"</p>
                <div>
                  <div className="font-semibold text-gray-900 text-sm">{t.name}</div>
                  <div className="text-xs text-gray-500">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="py-20 px-4 bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-extrabold mb-4">{c.cta.title}</h2>
          <p className="text-blue-100 mb-8 text-lg">{c.cta.subtitle}</p>
          <a
            href={getLoginUrl()}
            className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold text-lg px-10 py-4 rounded-2xl hover:bg-blue-50 transition-all shadow-xl hover:-translate-y-0.5"
          >
            {c.cta.button}
            <ChevronRight className="w-5 h-5" />
          </a>
          <p className="text-blue-200 text-sm mt-4">{c.cta.sub}</p>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-gray-900 text-gray-400 py-10 px-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
                <Package className="w-3.5 h-3.5 text-white" />
              </div>
              <div>
                <div className="text-white font-bold">STOKI</div>
                <div className="text-xs">{c.footer.tagline}</div>
              </div>
            </div>
            <div className="flex gap-6 text-sm">
              {c.footer.links.map((link, i) => (
                <span key={i} className="hover:text-white cursor-pointer transition-colors">{link}</span>
              ))}
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-6 text-center text-xs">
            {c.footer.copy}
          </div>
        </div>
      </footer>
    </div>
  );
}
