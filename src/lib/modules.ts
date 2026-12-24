import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'

export interface AppModule {
  slug: string
  label: string
  icon: LucideIcon
  /** Écran disponible dès maintenant. */
  ready: boolean
  /** Étape de la feuille de route (voir PLAN.md) pour les modules à venir. */
  milestone?: number
  summary: string
  features: string[]
}

/** Menu principal de la caisse, dans l'ordre demandé. */
export const MODULES: AppModule[] = [
  {
    slug: '',
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    ready: true,
    summary: "Chiffre d'affaires, bénéfice estimé et activité de la boutique.",
    features: [],
  },
  {
    slug: 'caisse',
    label: 'Nouvelle vente',
    icon: ShoppingCart,
    ready: true,
    summary: 'Encaisser rapidement, avec ou sans Internet.',
    features: [],
  },
  {
    slug: 'produits',
    label: 'Produits',
    icon: Package,
    ready: false,
    milestone: 4,
    summary: 'Votre catalogue complet, avec photos, codes-barres et prix.',
    features: [
      'Ajouter, modifier et supprimer un produit',
      'Photo du produit, code-barres et référence',
      "Prix d'achat, prix de vente et catégorie",
      'Quantité en stock et stock minimum',
      'Activer ou désactiver un produit',
    ],
  },
  {
    slug: 'stocks',
    label: 'Stocks',
    icon: Warehouse,
    ready: false,
    milestone: 6,
    summary: 'Chaque mouvement de marchandise, tracé et valorisé.',
    features: [
      'Entrées et sorties de marchandises',
      'Ajustements et inventaires',
      'Alertes de stock faible',
      'Historique des mouvements',
      'Pertes et produits endommagés',
      'Coût des marchandises',
    ],
  },
  {
    slug: 'commandes',
    label: 'Commandes',
    icon: ClipboardList,
    ready: false,
    milestone: 7,
    summary: 'Les commandes de vos clients, de la prise à la livraison.',
    features: [
      'Enregistrer et modifier une commande',
      'Suivre les commandes en attente',
      'Marquer comme payée ou livrée',
      'Annuler une commande',
      'Historique complet',
    ],
  },
  {
    slug: 'clients',
    label: 'Clients',
    icon: Users,
    ready: false,
    milestone: 7,
    summary: 'Votre fichier clients et leurs achats.',
    features: [
      'Nom, téléphone et adresse',
      'Historique et total des achats',
      'Solde (crédit client)',
      'Notes',
    ],
  },
  {
    slug: 'depenses',
    label: 'Dépenses',
    icon: ReceiptText,
    ready: false,
    milestone: 8,
    summary: 'Loyer, transport, électricité, salaires : tout ce qui sort.',
    features: [
      'Enregistrer une dépense',
      'Catégories : loyer, transport, électricité, salaires, autres',
      'Total des dépenses par période',
      'Marge brute et bénéfice estimé',
    ],
  },
  {
    slug: 'rapports',
    label: 'Rapports',
    icon: BarChart3,
    ready: false,
    milestone: 8,
    summary: 'Des rapports clairs, à exporter en PDF ou Excel.',
    features: [
      'Ventes journalières, hebdomadaires, mensuelles et annuelles',
      'Produits les plus et les moins vendus',
      "Évolution du chiffre d'affaires",
      'Rapports des dépenses, bénéfices et stocks',
      'Export PDF et Excel',
    ],
  },
  {
    slug: 'parametres',
    label: 'Paramètres',
    icon: Settings,
    ready: false,
    milestone: 9,
    summary: 'Votre commerce, votre ticket, votre imprimante.',
    features: [
      'Nom, logo, adresse et téléphone du commerce',
      'Devise (XAF, XOF, CDF, USD…) et langue',
      'Taxes et format du ticket',
      'Imprimante thermique Bluetooth ou USB',
      'Sauvegarde et synchronisation',
    ],
  },
]
