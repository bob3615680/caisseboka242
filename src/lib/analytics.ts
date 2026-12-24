/**
 * Calculs financiers du tableau de bord.
 *
 * Règle de base : le chiffre d'affaires n'est pas le bénéfice.
 *   Chiffre d'affaires HT − coût des marchandises vendues = marge brute
 *   Marge brute − dépenses = bénéfice estimé
 */
import type { Expense, PaymentMethod, Product, Sale } from './types'

export type RangeId = 'jour' | '7j' | '30j'

export const RANGES: { id: RangeId; label: string; days: number }[] = [
  { id: 'jour', label: "Aujourd'hui", days: 1 },
  { id: '7j', label: '7 jours', days: 7 },
  { id: '30j', label: '30 jours', days: 30 },
]

export function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function rangeStart(range: RangeId, now = new Date()) {
  const days = RANGES.find((r) => r.id === range)?.days ?? 1
  const start = startOfDay(now)
  start.setDate(start.getDate() - (days - 1))
  return start
}

export function inPeriod<T extends { createdAt?: string; date?: string }>(
  items: T[],
  from: Date,
  to = new Date(8640000000000000),
) {
  const f = from.toISOString()
  const t = to.toISOString()
  return items.filter((i) => {
    const d = i.createdAt ?? i.date ?? ''
    return d >= f && d < t
  })
}

export function saleCost(s: Sale) {
  return s.lines.reduce((a, l) => a + l.unitCost * l.quantity, 0)
}

export function computeKpis(sales: Sale[], expenses: Expense[]) {
  const paid = sales.filter((s) => s.status === 'payee')
  const revenue = paid.reduce((a, s) => a + s.total - s.tax, 0)
  const cogs = paid.reduce((a, s) => a + saleCost(s), 0)
  const spent = expenses.reduce((a, e) => a + e.amount, 0)
  const grossMargin = revenue - cogs
  const refunded = sales.filter((s) => s.status === 'remboursee')
  return {
    revenue,
    orders: paid.length,
    averageBasket: paid.length ? revenue / paid.length : 0,
    cogs,
    grossMargin,
    expenses: spent,
    profit: grossMargin - spent,
    refundedCount: refunded.length,
    refundedAmount: refunded.reduce((a, s) => a + s.total, 0),
    itemsSold: paid.reduce(
      (a, s) => a + s.lines.reduce((b, l) => b + l.quantity, 0),
      0,
    ),
  }
}

export function stockValue(products: Product[]) {
  return products.reduce((a, p) => a + p.stock * p.purchasePrice, 0)
}

export function topProducts(sales: Sale[], limit = 5) {
  const map = new Map<string, { name: string; quantity: number; revenue: number }>()
  for (const s of sales) {
    if (s.status !== 'payee') continue
    for (const l of s.lines) {
      const cur = map.get(l.productId) ?? { name: l.name, quantity: 0, revenue: 0 }
      cur.quantity += l.quantity
      cur.revenue += l.quantity * l.unitPrice
      map.set(l.productId, cur)
    }
  }
  return [...map.entries()]
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit)
}

export function paymentSplit(sales: Sale[]) {
  const totals: Record<PaymentMethod, number> = {
    especes: 0,
    mobile_money: 0,
    carte: 0,
  }
  for (const s of sales) {
    if (s.status !== 'payee') continue
    for (const p of s.payments) totals[p.method] += p.amount
  }
  // La monnaie rendue est sortie de la caisse : on la retire des espèces.
  totals.especes -= sales
    .filter((s) => s.status === 'payee')
    .reduce((a, s) => a + s.change, 0)
  return totals
}

export type Granularity = 'jour' | 'semaine' | 'mois'

export interface Bucket {
  label: string
  detail: string
  revenue: number
  orders: number
  current: boolean
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
const longDayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
const longMonthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

/** Regroupe les ventes payées par jour (14), semaine (12) ou mois (6). */
export function salesBuckets(sales: Sale[], g: Granularity, now = new Date()): Bucket[] {
  const edges: { from: Date; to: Date; label: string; detail: string }[] = []
  const today = startOfDay(now)

  if (g === 'jour') {
    for (let i = 13; i >= 0; i--) {
      const from = new Date(today)
      from.setDate(from.getDate() - i)
      const to = new Date(from)
      to.setDate(to.getDate() + 1)
      edges.push({ from, to, label: dayFmt.format(from), detail: longDayFmt.format(from) })
    }
  } else if (g === 'semaine') {
    const monday = new Date(today)
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    for (let i = 11; i >= 0; i--) {
      const from = new Date(monday)
      from.setDate(from.getDate() - i * 7)
      const to = new Date(from)
      to.setDate(to.getDate() + 7)
      const end = new Date(to)
      end.setDate(end.getDate() - 1)
      edges.push({
        from,
        to,
        label: shortDate.format(from),
        detail: `Semaine du ${shortDate.format(from)} au ${shortDate.format(end)}`,
      })
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const from = new Date(today.getFullYear(), today.getMonth() - i, 1)
      const to = new Date(today.getFullYear(), today.getMonth() - i + 1, 1)
      edges.push({ from, to, label: monthFmt.format(from), detail: longMonthFmt.format(from) })
    }
  }

  return edges.map((e, i) => {
    const within = inPeriod(sales, e.from, e.to).filter((s) => s.status === 'payee')
    return {
      label: e.label,
      detail: e.detail,
      revenue: within.reduce((a, s) => a + s.total - s.tax, 0),
      orders: within.length,
      current: i === edges.length - 1,
    }
  })
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  especes: 'Espèces',
  mobile_money: 'Mobile Money',
  carte: 'Carte',
}
