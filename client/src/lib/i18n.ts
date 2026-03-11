export type Language = "fr" | "en";

export const translations = {
  fr: {
    // Common
    cancel: "Annuler",
    save: "Enregistrer",
    delete: "Supprimer",
    edit: "Modifier",
    add: "Ajouter",
    search: "Rechercher",
    loading: "Chargement...",
    error: "Erreur",
    success: "Succès",
    
    // Auth
    login: "Connexion",
    logout: "Déconnexion",
    phoneNumber: "Numéro de téléphone",
    
    // Dashboard
    dashboard: "Tableau de bord",
    outOfStock: "En Rupture",
    lowStock: "Bientôt Fini",
    available: "Disponible",
    productsInAlert: "produits en alerte",
    
    // Products
    products: "Produits",
    product: "Produit",
    productName: "Nom du produit",
    quantity: "Quantité",
    alertThreshold: "Seuil d'alerte",
    purchasePrice: "Prix d'achat",
    salePrice: "Prix de vente",
    addProduct: "Ajouter un produit",
    editProduct: "Modifier le produit",
    deleteProduct: "Supprimer le produit",
    noProducts: "Aucun produit",
    
    // Stock
    stock: "Stock",
    adjustStock: "Ajuster le stock",
    stockIn: "Entrée",
    stockOut: "Sortie",
    reason: "Raison",
    
    // History
    history: "Historique",
    movements: "Mouvements",
    noMovements: "Aucun mouvement",
    date: "Date",
    type: "Type",
    
    // Notifications
    notifications: "Notifications",
    noNotifications: "Aucune notification",
    markAsRead: "Marquer comme lu",
    
    // Settings
    settings: "Paramètres",
    language: "Langue",
    french: "Français",
    english: "English",
    
    // Messages
    productAdded: "Produit ajouté avec succès",
    productUpdated: "Produit mis à jour avec succès",
    productDeleted: "Produit supprimé avec succès",
    stockAdjusted: "Stock ajusté avec succès",
    confirmDelete: "Êtes-vous sûr de vouloir supprimer ce produit ?",

    // Onboarding
    onboardingWelcomeTitle: "Bienvenue sur STOKI !",
    onboardingWelcomeDesc: "Votre cahier de stock intelligent. Gérez vos produits, évitez les ruptures et développez votre commerce.",
    onboardingDashboardTitle: "Tableau de bord",
    onboardingDashboardDesc: "Visualisez l'état de votre stock en un coup d'œil grâce au code couleur : 🔴 Rupture, 🟠 Stock bas, 🟢 Disponible.",
    onboardingProductsTitle: "Gérez vos produits",
    onboardingProductsDesc: "Ajoutez vos produits facilement. Définissez un seuil d'alerte pour être prévenu avant la rupture.",
    onboardingStockTitle: "Ajustez en 1 clic",
    onboardingStockDesc: "Utilisez les boutons + et - pour mettre à jour votre stock instantanément. Chaque mouvement est enregistré automatiquement.",
    onboardingAlertsTitle: "Alertes automatiques",
    onboardingAlertsDesc: "Recevez des notifications dès qu'un produit approche du seuil critique. Ne soyez plus jamais pris au dépourvu.",
    onboardingStartTitle: "Prêt à démarrer !",
    onboardingStartDesc: "Commencez par ajouter vos premiers produits. En quelques minutes, votre stock sera organisé et sous contrôle.",
    onboardingNext: "Suivant",
    onboardingPrev: "Précédent",
    onboardingStart: "Commencer",
    onboardingSkip: "Passer",
    onboardingStep: "Étape",
    onboardingOf: "sur",
    onboardingReplay: "Revoir le tutoriel",
  },
  en: {
    // Common
    cancel: "Cancel",
    save: "Save",
    delete: "Delete",
    edit: "Edit",
    add: "Add",
    search: "Search",
    loading: "Loading...",
    error: "Error",
    success: "Success",
    
    // Auth
    login: "Login",
    logout: "Logout",
    phoneNumber: "Phone Number",
    
    // Dashboard
    dashboard: "Dashboard",
    outOfStock: "Out of Stock",
    lowStock: "Low Stock",
    available: "Available",
    productsInAlert: "products in alert",
    
    // Products
    products: "Products",
    product: "Product",
    productName: "Product Name",
    quantity: "Quantity",
    alertThreshold: "Alert Threshold",
    purchasePrice: "Purchase Price",
    salePrice: "Sale Price",
    addProduct: "Add Product",
    editProduct: "Edit Product",
    deleteProduct: "Delete Product",
    noProducts: "No products",
    
    // Stock
    stock: "Stock",
    adjustStock: "Adjust Stock",
    stockIn: "In",
    stockOut: "Out",
    reason: "Reason",
    
    // History
    history: "History",
    movements: "Movements",
    noMovements: "No movements",
    date: "Date",
    type: "Type",
    
    // Notifications
    notifications: "Notifications",
    noNotifications: "No notifications",
    markAsRead: "Mark as read",
    
    // Settings
    settings: "Settings",
    language: "Language",
    french: "Français",
    english: "English",
    
    // Messages
    productAdded: "Product added successfully",
    productUpdated: "Product updated successfully",
    productDeleted: "Product deleted successfully",
    stockAdjusted: "Stock adjusted successfully",
    confirmDelete: "Are you sure you want to delete this product?",

    // Onboarding
    onboardingWelcomeTitle: "Welcome to STOKI!",
    onboardingWelcomeDesc: "Your smart stock notebook. Manage your products, avoid stockouts and grow your business.",
    onboardingDashboardTitle: "Dashboard",
    onboardingDashboardDesc: "See your stock status at a glance with color codes: 🔴 Out of stock, 🟠 Low stock, 🟢 Available.",
    onboardingProductsTitle: "Manage your products",
    onboardingProductsDesc: "Add your products easily. Set an alert threshold to be notified before running out.",
    onboardingStockTitle: "Adjust in 1 click",
    onboardingStockDesc: "Use the + and - buttons to update your stock instantly. Every movement is recorded automatically.",
    onboardingAlertsTitle: "Automatic alerts",
    onboardingAlertsDesc: "Receive notifications as soon as a product approaches the critical threshold. Never be caught off guard again.",
    onboardingStartTitle: "Ready to start!",
    onboardingStartDesc: "Start by adding your first products. In just a few minutes, your stock will be organized and under control.",
    onboardingNext: "Next",
    onboardingPrev: "Previous",
    onboardingStart: "Get Started",
    onboardingSkip: "Skip",
    onboardingStep: "Step",
    onboardingOf: "of",
    onboardingReplay: "Replay tutorial",
  },
};

export function useTranslation(lang: Language = "fr") {
  return {
    t: (key: keyof typeof translations.fr) => translations[lang][key] || key,
    lang,
  };
}
