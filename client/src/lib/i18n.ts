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
  },
};

export function useTranslation(lang: Language = "fr") {
  return {
    t: (key: keyof typeof translations.fr) => translations[lang][key] || key,
    lang,
  };
}
