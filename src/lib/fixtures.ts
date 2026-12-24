/**
 * Données de démonstration de CAISSEBOKA242.
 *
 * Tout ce que l'interface affiche provient de ce module (boutique, catalogue,
 * clients, historique des ventes et dépenses). Lors du passage à la base de
 * données, ces fonctions seront remplacées par des appels à l'API ; les
 * écrans n'ont pas à changer.
 */
import type {
  Category,
  Customer,
  Expense,
  PaymentMethod,
  Product,
  Sale,
  SaleLine,
  Shop,
} from './types'

export const SHOP: Shop = {
  name: 'Alimentation Boka',
  slogan: 'La gestion intelligente de votre commerce.',
  address: 'Avenue de la Paix, Poto-Poto, Brazzaville',
  phone: '+242 06 512 34 56',
  currency: 'XAF',
  taxRate: 18,
  taxLabel: 'TVA',
  receiptFooter: 'Merci pour votre achat ! À très bientôt.',
}

export const CATEGORIES: Category[] = [
  { id: 'epicerie', name: 'Épicerie', tone: 'bg-[oklch(0.93_0.05_75)]' },
  { id: 'boissons', name: 'Boissons', tone: 'bg-[oklch(0.92_0.04_240)]' },
  { id: 'frais', name: 'Produits frais', tone: 'bg-[oklch(0.93_0.05_150)]' },
  { id: 'hygiene', name: 'Hygiène & entretien', tone: 'bg-[oklch(0.93_0.04_300)]' },
  { id: 'divers', name: 'Divers', tone: 'bg-[oklch(0.93_0.04_30)]' },
]

type P = [
  name: string,
  category: Product['category'],
  purchase: number,
  sale: number,
  stock: number,
  min: number,
  unit: string,
  popularity: number,
]

const RAW_PRODUCTS: P[] = [
  ['Riz parfumé 5 kg', 'epicerie', 3800, 4500, 42, 10, 'sac', 9],
  ['Huile végétale 1 L', 'epicerie', 1050, 1300, 64, 15, 'bouteille', 10],
  ['Sucre en morceaux 1 kg', 'epicerie', 750, 950, 38, 12, 'paquet', 7],
  ['Lait en poudre 400 g', 'epicerie', 2100, 2600, 9, 10, 'boîte', 5],
  ['Tomate concentrée 70 g', 'epicerie', 120, 175, 180, 40, 'boîte', 12],
  ['Spaghetti 500 g', 'epicerie', 380, 500, 95, 20, 'paquet', 9],
  ['Sardines à l’huile 125 g', 'epicerie', 380, 500, 72, 20, 'boîte', 8],
  ['Bouillon cube x50', 'epicerie', 950, 1250, 26, 8, 'boîte', 7],
  ['Farine de blé 1 kg', 'epicerie', 600, 800, 4, 8, 'paquet', 4],
  ['Arachides grillées 250 g', 'epicerie', 300, 500, 40, 10, 'sachet', 6],
  ['Café soluble 200 g', 'epicerie', 2700, 3400, 14, 5, 'pot', 3],
  ['Eau minérale 1,5 L', 'boissons', 280, 400, 140, 36, 'bouteille', 12],
  ['Soda cola 33 cl', 'boissons', 330, 500, 96, 24, 'canette', 10],
  ['Bière blonde 65 cl', 'boissons', 650, 900, 118, 24, 'bouteille', 11],
  ['Jus de mangue 1 L', 'boissons', 750, 1000, 3, 6, 'brique', 4],
  ['Jus de gingembre 50 cl', 'boissons', 300, 500, 30, 10, 'bouteille', 6],
  ['Chikwangue', 'frais', 300, 500, 35, 10, 'pièce', 9],
  ['Œufs (plateau de 30)', 'frais', 2600, 3250, 12, 4, 'plateau', 5],
  ['Pain de mie', 'frais', 650, 900, 18, 6, 'pièce', 6],
  ['Pondu (feuilles de manioc)', 'frais', 400, 700, 22, 6, 'botte', 5],
  ['Savon de Marseille 300 g', 'hygiene', 350, 500, 60, 15, 'pain', 6],
  ['Lessive en poudre 1 kg', 'hygiene', 1100, 1500, 25, 8, 'paquet', 5],
  ['Dentifrice 75 ml', 'hygiene', 550, 800, 33, 8, 'tube', 4],
  ['Papier toilette x4', 'hygiene', 900, 1250, 0, 6, 'paquet', 4],
  ['Bougies x6', 'divers', 400, 600, 28, 6, 'paquet', 3],
  ['Piles AA x4', 'divers', 800, 1200, 19, 5, 'blister', 3],
  ['Allumettes x10', 'divers', 150, 250, 50, 10, 'lot', 4],
  ['Sachets plastiques x50', 'divers', 500, 750, 15, 5, 'lot', 2],
]

export const PRODUCTS: Product[] = RAW_PRODUCTS.map(
  ([name, category, purchasePrice, salePrice, stock, minStock, unit], i) => ({
    id: `p${String(i + 1).padStart(3, '0')}`,
    name,
    reference: `CB-${category.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(3, '0')}`,
    barcode: `61${String(20240000000 + i * 7919).padStart(11, '0')}`,
    category,
    purchasePrice,
    salePrice,
    stock,
    minStock,
    unit,
    active: true,
  }),
)

const POPULARITY = RAW_PRODUCTS.map((p) => p[7])

export const CUSTOMERS: Customer[] = [
  { id: 'c01', name: 'Mireille Okemba', phone: '+242065123401', address: 'Poto-Poto, Brazzaville', balance: 0, notes: 'Cliente fidèle, achète le riz par sac.' },
  { id: 'c02', name: 'Patrick Ngoma', phone: '+242055678902', address: 'Moungali, Brazzaville', balance: 12500, notes: 'Paie à la fin du mois.' },
  { id: 'c03', name: 'Restaurant Chez Mama Ndoki', phone: '+242069876503', address: 'Rue Mbaka, Bacongo', balance: 0, notes: 'Commande chaque lundi.' },
  { id: 'c04', name: 'Grâce Mabiala', phone: '+242044332204', address: 'Talangaï, Brazzaville', balance: 3500 },
  { id: 'c05', name: 'Jean-Pierre Kibongui', phone: '+242066554405', address: 'Ouenzé, Brazzaville', balance: 0 },
  { id: 'c06', name: 'Aïcha Diallo', phone: '+242057788906', address: 'Plateau des 15 ans', balance: 0 },
]

/* ---------- Historique généré (déterministe) ---------- */

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function dayKey(d: Date) {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}

const HISTORY_DAYS = 200

function pickWeighted(rand: () => number, weights: number[]) {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rand() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r <= 0) return i
  }
  return weights.length - 1
}

let historyCache: { key: number; sales: Sale[]; expenses: Expense[] } | null =
  null

/** Ventes et dépenses des 200 derniers jours, recalculées une fois par jour. */
export function getHistory(now = new Date()) {
  const key = dayKey(now)
  if (historyCache?.key === key) return historyCache

  const sales: Sale[] = []
  const expenses: Expense[] = []
  let counter = 1

  for (let back = HISTORY_DAYS; back >= 0; back--) {
    const day = new Date(now)
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - back)
    const rand = mulberry32(dayKey(day))

    // Activité : samedi plus fort, dimanche plus calme, légère croissance.
    const weekday = day.getDay()
    const weekFactor = weekday === 6 ? 1.45 : weekday === 0 ? 0.7 : 1
    const growth = 0.75 + (0.35 * (HISTORY_DAYS - back)) / HISTORY_DAYS
    const monthEnd = day.getDate() >= 27 || day.getDate() <= 3 ? 1.2 : 1
    const count = Math.round((9 + rand() * 8) * weekFactor * growth * monthEnd)

    for (let s = 0; s < count; s++) {
      const minutes = 7 * 60 + Math.floor(rand() * 14 * 60)
      const at = new Date(day)
      at.setMinutes(minutes)
      if (at > now) continue

      const lineCount = 1 + pickWeighted(rand, [5, 4, 2, 1])
      const lines: SaleLine[] = []
      for (let l = 0; l < lineCount; l++) {
        const idx = pickWeighted(rand, POPULARITY)
        const p = PRODUCTS[idx]
        if (lines.some((x) => x.productId === p.id)) continue
        const qty = p.salePrice < 600 ? 1 + Math.floor(rand() * 4) : 1 + (rand() < 0.2 ? 1 : 0)
        lines.push({
          productId: p.id,
          name: p.name,
          quantity: qty,
          unitPrice: p.salePrice,
          unitCost: p.purchasePrice,
        })
      }
      const subtotal = lines.reduce((a, x) => a + x.quantity * x.unitPrice, 0)
      const discount = subtotal > 8000 && rand() < 0.25 ? Math.round(subtotal * 0.05) : 0
      const total = subtotal - discount
      const methodIdx = pickWeighted(rand, [55, 35, 10])
      const method: PaymentMethod = (['especes', 'mobile_money', 'carte'] as const)[methodIdx]
      const refunded = rand() < 0.01

      sales.push({
        id: `h-${dayKey(day)}-${s}`,
        number: `V-${String(counter++).padStart(5, '0')}`,
        createdAt: at.toISOString(),
        lines,
        subtotal,
        discount,
        discountLabel: discount ? 'Remise 5 %' : undefined,
        taxRate: 0,
        tax: 0,
        total,
        payments: [
          {
            method,
            amount: total,
            detail:
              method === 'mobile_money'
                ? rand() < 0.6
                  ? 'MTN MoMo'
                  : 'Airtel Money'
                : undefined,
          },
        ],
        change: 0,
        customerId: rand() < 0.15 ? CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)].id : undefined,
        status: refunded ? 'remboursee' : 'payee',
        refund: refunded ? { at: at.toISOString(), reason: 'Produit défectueux' } : undefined,
        origin: 'historique',
      })
    }

    // Dépenses récurrentes (l'approvisionnement passe par les entrées de stock).
    const iso = new Date(day.getTime() + 9 * 3600_000).toISOString()
    if (day.getDate() === 1) {
      expenses.push({ id: `e-loyer-${dayKey(day)}`, date: iso, category: 'loyer', label: 'Loyer de la boutique', amount: 150_000 })
      expenses.push({ id: `e-sal-${dayKey(day)}`, date: iso, category: 'salaires', label: 'Salaire vendeur', amount: 85_000 })
    }
    if (day.getDate() === 10) {
      expenses.push({ id: `e-elec-${dayKey(day)}`, date: iso, category: 'electricite', label: 'Facture électricité', amount: 22_000 + Math.round(rand() * 8_000) })
    }
    if (weekday === 2 || weekday === 5) {
      expenses.push({ id: `e-tr-${dayKey(day)}`, date: iso, category: 'transport', label: 'Transport marchandises', amount: 3_000 + Math.round(rand() * 4) * 1_000 })
    }
    if (rand() < 0.08) {
      expenses.push({ id: `e-div-${dayKey(day)}`, date: iso, category: 'autres', label: 'Petites fournitures', amount: 1_500 + Math.round(rand() * 5) * 500 })
    }
  }

  historyCache = { key, sales, expenses }
  return historyCache
}

export const EXPENSE_LABELS: Record<Expense['category'], string> = {
  loyer: 'Loyer',
  transport: 'Transport',
  electricite: 'Électricité',
  salaires: 'Salaires',
  autres: 'Autres',
}

export const MOBILE_MONEY_OPERATORS = [
  'MTN MoMo',
  'Airtel Money',
  'Orange Money',
  'M-Pesa',
  'Wave',
  'Moov Money',
]
