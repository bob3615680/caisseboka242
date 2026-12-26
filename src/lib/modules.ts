import {
  BarChart3,
  ClipboardList,
  CreditCard,
  Database,
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Store,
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
    ready: true,
    summary: 'Consultez les prix, références et niveaux de stock de votre catalogue.',
    features: [],
  },
  {
    slug: 'stocks',
    label: 'Stocks',
    icon: Warehouse,
    ready: true,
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
    ready: true,
    summary: 'Consultez les ventes enregistrées, leurs articles et leurs paiements.',
    features: [],
  },
  {
    slug: 'clients',
    label: 'Clients',
    icon: Users,
    ready: true,
    summary: 'Retrouvez vos clients, leurs coordonnées, achats et soldes.',
    features: [],
  },
  {
    slug: 'depenses',
    label: 'Dépenses',
    icon: ReceiptText,
    ready: true,
    summary: 'Consultez les dépenses enregistrées et leur répartition par catégorie.',
    features: [],
  },
  {
    slug: 'rapports',
    label: 'Rapports',
    icon: BarChart3,
    ready: true,
    summary: "Analysez le chiffre d'affaires, les marges, les ventes et les dépenses.",
    features: [],
  },
  {
    slug: 'caisses',
    label: 'Caisses',
    icon: Store,
    ready: true,
    summary: 'Créez, configurez, ouvrez, fermez et supprimez les caisses de votre boutique.',
    features: [],
  },
  {
    slug: 'abonnement',
    label: 'Abonnement',
    icon: CreditCard,
    ready: true,
    summary: 'Gérez et renouvelez votre forfait commerçant par Mobile Money via SasPay.',
    features: [],
  },
  {
    slug: 'admin',
    label: 'Administration',
    icon: Database,
    ready: true,
    summary: 'Consultez en lecture seule les tables users, sessions, checkouts et processed_payments.',
    features: [],
  },
  {
    slug: 'parametres',
    label: 'Paramètres',
    icon: Settings,
    ready: true,
    summary: 'Consultez la configuration de votre commerce, de la caisse et des tickets.',
    features: [],
  },
]
