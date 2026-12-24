import type { CurrencyCode } from './format'

export type CategoryId = 'epicerie' | 'boissons' | 'frais' | 'hygiene' | 'divers'

export interface Category {
  id: CategoryId
  name: string
  /** Couleur de la vignette produit (classe Tailwind de fond). */
  tone: string
}

export interface Product {
  id: string
  name: string
  reference: string
  barcode: string
  category: CategoryId
  purchasePrice: number
  salePrice: number
  stock: number
  minStock: number
  unit: string
  active: boolean
}

export interface Customer {
  id: string
  name: string
  phone: string
  address: string
  balance: number
  notes?: string
}

export type PaymentMethod = 'especes' | 'mobile_money' | 'carte'

export interface Payment {
  method: PaymentMethod
  amount: number
  /** Opérateur Mobile Money ou référence de transaction carte. */
  detail?: string
}

export interface SaleLine {
  productId: string
  name: string
  quantity: number
  unitPrice: number
  unitCost: number
}

export interface Sale {
  /** Identifiant unique généré sur l'appareil : sert à éviter les doublons à la synchronisation. */
  id: string
  number: string
  createdAt: string
  lines: SaleLine[]
  subtotal: number
  discount: number
  discountLabel?: string
  taxRate: number
  tax: number
  total: number
  payments: Payment[]
  /** Monnaie rendue au client lors d'un paiement en espèces. */
  change: number
  customerId?: string
  status: 'payee' | 'remboursee'
  refund?: { at: string; reason: string }
  /** 'historique' = données de démonstration, 'local' = enregistrée sur cet appareil. */
  origin: 'historique' | 'local'
}

export type ExpenseCategory =
  | 'loyer'
  | 'transport'
  | 'electricite'
  | 'salaires'
  | 'autres'

export interface Expense {
  id: string
  date: string
  category: ExpenseCategory
  label: string
  amount: number
}

export interface Shop {
  name: string
  slogan: string
  address: string
  phone: string
  currency: CurrencyCode
  taxRate: number
  taxLabel: string
  receiptFooter: string
}
