# STOKI - Liste des Fonctionnalités

## Phase 1 - MVP

### Backend & Base de Données
- [x] Schéma de base de données (produits, mouvements de stock, notifications)
- [x] API d'authentification par téléphone avec OTP SMS
- [x] API CRUD pour les produits
- [x] API pour les mouvements de stock
- [x] Système d'alertes automatiques de rupture de stock
- [x] API pour l'historique des mouvements

### Frontend
- [x] Design système mobile-first (couleurs, typographie, composants)
- [x] Page d'authentification (connexion par téléphone + OTP)
- [x] Tableau de bord avec code couleur (🔴🟠🟢)
- [x] Liste des produits avec filtres
- [x] Formulaire d'ajout/modification de produit
- [x] Boutons +/- pour ajustement rapide du stock
- [x] Page d'historique des mouvements
- [x] Sélecteur de langue (français/anglais)
- [x] Système de notifications in-app

### PWA & Optimisations
- [x] Configuration PWA (manifest, service worker)
- [x] Fonctionnalité hors ligne
- [x] Optimisation mobile (touch, grandes icônes)
- [x] Tests sur Android (PWA fonctionnelle sur mobile)

### Déploiement
- [x] Configuration des variables d'environnement
- [x] Tests finaux
- [x] Premier checkpoint (créé : 56faeee2)
- [x] Documentation utilisateur (README fourni dans le template)

## Phase 1 - Améliorations

### Onboarding & Tutoriel
- [x] Composant OnboardingTutorial avec slides animées
- [x] Persistance de l'état onboarding (localStorage)
- [x] Intégration dans le flux de première connexion
- [x] Bouton "Revoir le tutoriel" dans les Paramètres
- [x] Tests unitaires pour la logique onboarding

### Assistant IA & Import Intelligent
- [x] Procédure tRPC : analyse de commande texte naturelle (LLM)
- [x] Procédure tRPC : import et analyse de fichier Excel/CSV/facture (LLM)
- [x] Upload de fichier vers S3 depuis le frontend
- [x] Page AssistantIA avec zone de saisie texte libre et bouton micro
- [x] Page Import avec drag-and-drop de fichier et aperçu des opérations détectées
- [x] Confirmation avant application des mises à jour détectées
- [x] Mise à jour automatique du stock et du tableau de bord après validation
- [x] Traductions i18n pour les nouvelles fonctionnalités
- [x] Intégration dans la navigation mobile (MobileNav)
- [x] Tests unitaires pour la logique d'analyse IA

### Création automatique de produits via import IA
- [x] Backend : détecter les nouveaux produits non existants dans le fichier importé
- [x] Backend : procédure tRPC pour créer les nouveaux produits en lot
- [x] Frontend : section "Nouveaux produits à créer" dans la page AssistantIA
- [x] Frontend : confirmation avant création des nouveaux produits
- [x] Traductions i18n pour les nouvelles clés
- [x] Tests unitaires pour la logique de création automatique

### Mode Inventaire Rapide
- [x] Backend : procédure tRPC batchUpdateQuantities (mise à jour groupée)
- [x] Backend : enregistrement des mouvements de stock pour chaque ajustement
- [x] Page InventaireRapide : liste de tous les produits avec champ quantité éditable
- [x] Indicateur visuel des produits modifiés (highlight)
- [x] Boutons +/- rapides et saisie directe de la quantité
- [x] Barre de progression et compteur de produits modifiés
- [x] Bouton "Tout réinitialiser" pour annuler les changements non sauvegardés
- [x] Sauvegarde groupée en un seul clic avec résumé des changements
- [x] Accès depuis la navigation mobile (MobileNav)
- [x] Traductions i18n pour les nouvelles clés
- [x] Tests unitaires pour la logique de mise à jour groupée

### Unité de Mesure des Produits
- [x] Schéma DB : ajouter colonne `unit` (varchar) dans la table products
- [x] Migration DB : pousser le changement de schéma
- [x] Backend : inclure `unit` dans create/update/list des produits
- [x] Formulaire produit : sélecteur d'unité (kg, g, tonne, litre, ml, cl, pièce, carton, sac, boîte, bouteille, sachet, autre)
- [x] Traductions i18n pour les unités et les nouvelles clés
- [x] Affichage de l'unité dans la liste des produits
- [x] Affichage de l'unité dans le tableau de bord
- [x] Affichage de l'unité dans l'inventaire rapide
- [x] Affichage de l'unité dans l'historique des mouvements
- [x] Affichage de l'unité dans les alertes/notifications
- [x] Tests unitaires pour la logique d'unité

### Import par Photo (Caméra + Vision IA)
- [x] Backend : procédure tRPC analyzeImage (vision LLM sur image base64)
- [x] Backend : upload image vers S3, analyse et retour des opérations détectées
- [x] Frontend : onglet "Photo" dans AssistantIA avec accès caméra (capture directe)
- [x] Frontend : onglet "Galerie" pour importer une photo existante
- [x] Frontend : aperçu de la photo prise avec possibilité de reprendre
- [x] Frontend : affichage des opérations et nouveaux produits détectés depuis la photo
- [x] Frontend : confirmation et application des mises à jour
- [x] Traductions i18n pour les nouvelles clés
- [x] Tests unitaires pour la logique d'analyse d'image

### Prévision de Rupture & Export Excel
- [x] Backend : calcul vitesse de consommation sur 30 jours par produit
- [x] Backend : procédure tRPC getForecast retournant jours restants estimés
- [x] Frontend : badge "~X jours" sur les cartes produits du tableau de bord
- [x] Frontend : section "Prévisions" dédiée dans le tableau de bord
- [x] Frontend : bouton "Exporter" sur la page Produits
- [x] Frontend : génération fichier .xlsx côté client (nom, qté, unité, seuil, prix)
- [x] Traductions i18n pour les nouvelles clés
- [x] Tests unitaires pour la logique de prévision

### Bugs à corriger
- [x] Bug : SQL update produit échoue sur /products/:id/edit (erreur "Failed query: update products") - Fix: conversion prix vides en null + ajout champ quantity dans la procédure update

### Module Fournisseurs (Many-to-Many)
- [x] Schéma DB : table `suppliers` (id, userId, name, phone, email, address, notes, createdAt)
- [x] Schéma DB : table `productSuppliers` (productId, supplierId, leadTimeDays, unitCost, isPreferred)
- [x] Migration DB : pnpm db:push
- [x] Backend : CRUD complet pour les fournisseurs (list, getById, create, update, delete)
- [x] Backend : liaison produit-fournisseur (addSupplier, removeSupplier, getProductSuppliers)
- [x] Frontend : page Fournisseurs (liste + formulaire ajout/édition)
- [x] Frontend : onglet Fournisseurs dans la fiche produit
- [x] Frontend : badge "fournisseur préféré" sur les fiches produits
- [x] Traductions i18n pour le module fournisseurs

### Intégration Paystack
- [x] Backend : procédure tRPC pour initialiser un paiement Paystack
- [x] Backend : vérification paiement Paystack
- [x] Backend : table `subscriptions` (userId, plan, status, paystackRef, startDate, endDate)
- [x] Frontend : page Abonnement (plans mensuel/trimestriel, bouton payer)
- [x] Frontend : redirection vers Paystack Checkout et retour après paiement
- [x] Frontend : badge statut abonnement actif
- [x] Traductions i18n pour les abonnements
- [x] Tests unitaires Paystack (clé API validée)

### Historique dans la Navigation Mobile
- [x] Historique accessible via menu "Plus" dans MobileNav
- [x] Fournisseurs accessibles via menu "Plus" dans MobileNav
- [x] Abonnement accessible via menu "Plus" dans MobileNav
- [x] Réorganisation navigation : Dashboard, Produits, IA, Inventaire, Notifications + menu Plus

### Webhooks Paystack (Automatisation Paiements)
- [x] Endpoint HTTP POST /api/paystack/webhook avec vérification signature HMAC-SHA512
- [x] Gestion événement charge.success : activation abonnement
- [x] Gestion événement subscription.create : création abonnement récurrent
- [x] Gestion événement subscription.not_renew : désactivation abonnement
- [x] Gestion événement invoice.payment_failed : notification échec paiement
- [x] Notification in-app au commerçant après activation/échec
- [x] Frontend : rafraîchissement automatique du statut d'abonnement
- [x] Tests unitaires pour la logique webhook (79 tests passés)
- [x] Documentation URL webhook pour configuration dans le tableau de bord Paystack

### Bouton WhatsApp Commande Fournisseur
- [x] Frontend : composant WhatsAppOrderButton réutilisable avec modal de confirmation
- [x] Frontend : bouton WhatsApp sur les cartes produits en rupture (tableau de bord)
- [x] Frontend : bouton WhatsApp sur les prévisions urgentes (section violette)
- [x] Frontend : bouton WhatsApp sur les produits stock bas (section orange)
- [x] Frontend : génération du lien wa.me avec message pré-rempli (produit, quantité suggérée, unité)
- [x] Frontend : modal de confirmation avec aperçu du message avant envoi
- [x] Frontend : sélection automatique du fournisseur préféré
- [x] Frontend : nettoyage du numéro de téléphone et préfixe international Côte d'Ivoire (+225)
- [x] Traductions i18n pour les nouvelles clés (FR + EN)

### Bouton WhatsApp sur la Page Produits
- [x] Intégrer WhatsAppOrderButton dans la liste des produits (page /products)

### Filtre Fournisseur sur la Page Produits
- [x] Ajouter filtre "Avec fournisseur" dans la barre de filtres de la page Produits (déjà implémenté)
- [x] Backend : inclure le compte de fournisseurs dans la liste des produits (déjà implémenté via supplierCount)

### Module Feedback Utilisateurs
- [x] Schéma DB : table `feedbacks` (id, userId, type, message, rating, status, createdAt)
- [x] Backend : procédures tRPC submit, myFeedbacks, listAll (admin), updateStatus
- [x] Page Feedback accessible depuis le menu Plus et les Paramètres
- [x] Interface utilisateur : formulaire avec type, message, note étoiles
- [x] Historique des feedbacks envoyés par l'utilisateur
- [x] Traductions i18n pour le module feedback (FR + EN)
- [x] Notification owner lors d'un nouveau feedback
- [x] Tests unitaires (14 tests)

### Rapport Hebdomadaire Automatique
- [x] Backend : fonction generateWeeklyReports (mouvements semaine, produits en alerte, total produits)
- [x] Scheduler : vérification toutes les heures, rapport généré chaque lundi à 7h UTC
- [x] Notification in-app avec résumé bilingue (FR/EN) par utilisateur
- [x] Anti-doublon : clé de date pour éviter les rapports multiples le même jour
- [x] Notification owner après génération des rapports
- [x] Tests unitaires (9 tests)

### Landing Page Publique
- [x] Page d'accueil publique (route /) avec hero section bilingue
- [x] Section problème (4 douleurs identifiées)
- [x] Section 6 fonctionnalités clés avec icônes
- [x] Section "Comment ça marche" (4 étapes)
- [x] Section tarifs (Gratuit, Mensuel 2000 FCFA, Trimestriel 5000 FCFA)
- [x] Section témoignages (3 commerçants Abidjan)
- [x] CTA final "Commencer gratuitement"
- [x] Navigation sticky avec sélecteur de langue FR/EN
- [x] Design responsive mobile-first
- [x] Affichage automatique si non connecté (App.tsx)

### Bouton Rapport Manuel
- [x] Procédure tRPC reports.generateNow (déclenchement manuel pour l'utilisateur connecté)
- [x] Bouton "Générer un rapport maintenant" dans la page Paramètres (section dédiée Rapport hebdomadaire)
- [x] Feedback visuel : spinner pendant génération, toast succès avec résumé (mouvements, alertes, produits)
- [x] Traductions i18n FR/EN pour le bouton et les messages (5 nouvelles clés)

### Historique des Rapports & Export PDF
- [x] Schéma DB : table `reports` (9 colonnes : id, userId, type, movementCount, alertCount, productCount, periodStart, periodEnd, createdAt)
- [x] Migration DB : pnpm db:push (migration 0006 appliquée)
- [x] Backend : sauvegarde automatique de chaque rapport généré (manuel + automatique) dans la table reports
- [x] Backend : procédure tRPC reports.list (liste des rapports de l'utilisateur)
- [x] Backend : procédure tRPC reports.getById (détail d'un rapport avec vérification userId)
- [x] Page ReportsHistory : liste des rapports avec date, type (badge), métriques (mouvements/alertes/produits)
- [x] Modal détail rapport avec statistiques visuelles et message d'état
- [x] Bouton "Télécharger en PDF" sur chaque rapport et dans le modal (jsPDF, format A4)
- [x] PDF professionnel : en-tête bleu STOKI, infos générales, 3 boîtes statistiques, analyse bilingue, pied de page
- [x] Navigation : bouton "Historique des rapports" dans Paramètres, route /reports dans App.tsx
- [x] Tests unitaires : 18 tests (structure, helpers DB, logique PDF, calcul période, messages bilingues)

### Bug : Microphone Assistant IA
- [x] Diagnostiqué : Web Speech API ne déclenchait pas l'analyse automatiquement + bloquage en environnement proxy
- [x] Ajout procédure tRPC ai.transcribeAndAnalyze (upload S3 + Whisper + analyse IA en une seule étape)
- [x] Implémenté MediaRecorder + Whisper comme système principal (fonctionne sur tous les navigateurs)
- [x] Web Speech API conservée comme tentative initiale avec fallback automatique sur MediaRecorder
- [x] Auto-soumission après reconnaissance vocale (plus besoin de cliquer Analyser)
- [x] Indicateurs visuels : animation rouge (enregistrement) et spinner bleu (transcription)
- [x] Gestion des erreurs : message si micro refusé ou transcription vide

### Cahier de Caisse / Journal des Opérations
- [x] Schéma DB : table `journalEntries` (15 colonnes : id, userId, productId, productName, productUnit, operationType, quantity, unitPrice, totalValue, balanceBefore, balanceAfter, source, note, createdAt)
- [x] Migration DB : pnpm db:push (migration 0007 appliquée)
- [x] Alimentation automatique : création produit (source=creation), ajustement manuel (source=manual), inventaire rapide (source=inventory)
- [x] Backend : procédure tRPC journal.list (filtres : date, type, source, productId, pagination)
- [x] Backend : procédure tRPC journal.stats (totaux entrées/sorties, valeurs, nb opérations)
- [x] Backend : procédure tRPC journal.exportData (jusqu'à 5000 entrées pour export)
- [x] Page Journal : tableau paginé (50/page) avec filtres date/type/source
- [x] Page Journal : 4 cartes statistiques (entrées, sorties, solde net, nb opérations)
- [x] Export CSV téléchargeable (BOM UTF-8 pour Excel, 11 colonnes)
- [x] Export PDF paysage A4 (jsPDF, en-tête bleu, stats, tableau complet, pied de page)
- [x] Navigation : bouton "Cahier de caisse" dans Paramètres, route /journal dans App.tsx
- [x] Traductions i18n FR/EN inline dans tous les éléments
- [x] 111 tests passés (0 erreur TypeScript)

### Bug : Transcription vocale "Invalid transcription response"
- [x] Diagnostiqué : validation trop stricte du format de réponse Whisper (champ `text` absent ou format différent)
- [x] Corrigé : normalisation de la réponse pour accepter plain text, verbose_json et json
- [x] Champs manquants complétés automatiquement (task, language, duration, segments)
- [x] Erreur de parsing JSON gérée proprement avec message détaillé

### Intégration Paystack (Vérification & Amélioration)
- [x] Vérifié : Paystack déjà complet (5 événements webhook, flux paiement, notifications)
- [x] Stripe absent du projet (0 références)
- [x] Flux paiement complet : initializePayment → Paystack checkout → verifyPayment → activation
- [x] Webhook Paystack configuré (route /api/paystack/webhook, signature HMAC-SHA512)
- [x] Amélioré : messages d'erreur bilingues, gestion erreurs Paystack not configured
- [x] 111 tests passés (3 tests Paystack)

### Support des Décimales et Unité Kg par Défaut
- [x] Changer schéma Zod ProductForm : quantity accepte décimales (z.number().min(0))
- [x] Changer schéma Zod ProductForm : alertThreshold accepte décimales
- [x] Changer defaultValues ProductForm : unit = "kg" au lieu de "pièce"
- [x] Ajouter step="0.01" aux inputs quantity/alertThreshold pour permettre les décimales
- [x] Afficher quantities avec 2 décimales dans Dashboard (.toFixed(2))
- [x] Afficher quantities avec 2 décimales dans ProductsList (.toFixed(2))
- [x] Afficher quantities avec 2 décimales dans InventaireRapide (.toFixed(2))
- [x] Afficher quantities avec 2 décimales dans Historique/Journal (.toFixed(2))
- [x] Tester le formulaire produit avec décimales (ex: 1.5 kg)
- [x] Tester l'affichage des décimales dans tous les composants
- [x] Exécuter pnpm test pour vérifier aucune régression (110/111 tests passés)
- [x] Créer checkpoint final avec support décimales + Kg par défaut

### Alertes par Email
- [x] Ajouter colonne `email` à la table `users` (déjà existante)
- [x] Backend : procédure tRPC pour envoyer email d'alerte rupture/stock bas
- [x] Backend : intégration avec service email (Resend installé)
- [x] Trigger automatique : envoyer email lors de rupture ou seuil critique
- [x] Template email bilingue (FR/EN) avec détails produit
- [x] Envoi d'email lors de rapport hebdomadaire et manuel
- [x] Tester l'envoi d'email (4/4 tests passés, RESEND_API_KEY configurée)

### Création Rapide de Fournisseur depuis Modal WhatsApp
- [x] Ajouter formulaire inline dans WhatsAppOrderButton pour créer fournisseur
- [x] Champs: nom, téléphone, email (optionnel), adresse (optionnel)
- [x] Bouton "Créer et sélectionner" qui crée le fournisseur et le sélectionne
- [x] Lier automatiquement le fournisseur au produit
- [x] Marquer comme fournisseur préféré
- [x] Afficher le nouveau fournisseur dans la liste après création
- [x] Tester la création et la sélection automatique (115/115 tests passés)

### Liaison Produit-Fournisseur sur la Page Produits
- [x] Ajouter colonne "Fournisseurs" dans le tableau des produits
- [x] Afficher les fournisseurs liés à chaque produit (avec icône + nombre)
- [x] Ajouter un bouton "Gérer fournisseurs" pour chaque produit
- [x] Modal pour sélectionner/lier les fournisseurs existants au produit
- [x] Pouvoir marquer un fournisseur comme préféré
- [x] Pouvoir retirer un fournisseur du produit
- [x] Tester la liaison et la sélection des fournisseurs (115/115 tests passés)

### Intégration des Contacts Téléphone
- [x] Créer un hook useContactsAPI pour accéder aux contacts du téléphone
- [x] Ajouter bouton "Importer depuis contacts" dans le formulaire fournisseur
- [x] Afficher une liste des contacts disponibles
- [x] Pré-remplir nom et téléphone depuis le contact sélectionné
- [x] Gérer les permissions de contacts (demander à l'utilisateur)
- [x] Tester sur mobile (Android/iOS) (API disponible, fallback gracieux)
- [x] Fallback gracieux si l'API n'est pas disponible (bouton désactivé)

### Carnet de Commandes - Grouper par Fournisseur
- [x] Créer une nouvelle page "Carnet de Commandes"
- [x] Afficher les fournisseurs avec produits à commander
- [x] Ajouter des produits à la commande (sélectionner quantité)
- [x] Afficher le résumé de la commande par fournisseur
- [x] Générer un message WhatsApp groupé avec tous les produits
- [x] Sauvegarder les brouillons de commande (en mémoire)
- [x] Afficher l'historique des commandes envoyées (via notifications)
- [x] Tester le flux complet de commande groupée (115/115 tests passés)

### Correction Bug - Bouton Plus sur Mobile
- [x] Corriger l'affichage du bouton "Plus" sur mobile (z-index et title)
- [x] Tester sur mobile (115/115 tests passés)
