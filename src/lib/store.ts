/**
 * Magasin local de la caisse.
 *
 * Les ventes enregistrées depuis la caisse, les remboursements et les
 * mouvements de stock qu'elles provoquent sont conservés sur l'appareil
 * (localStorage), ce qui permet de vendre sans connexion. La synchronisation
 * vers le cloud viendra consommer `localSales` comme file d'attente.
 */
import { useMemo, useSyncExternalStore } from 'react'

import { PRODUCTS, getHistory } from './fixtures'
import type { Payment, Product, Sale, SaleLine } from './types'

const STORAGE_KEY = 'caisseboka242:v1'

export interface StockMovement {
  id: string
  productId: string
  delta: number
  reason: string
  createdAt: string
}

interface PersistedState {
  localSales: Sale[]
  refunds: Record<string, { at: string; reason: string }>
  stockDelta: Record<string, number>
  nextTicket: number
  movements: StockMovement[]
}

const EMPTY: PersistedState = {
  localSales: [],
  refunds: {},
  stockDelta: {},
  nextTicket: 1,
  movements: [],
}

let state: PersistedState = EMPTY
let loaded = false
const listeners = new Set<() => void>()

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) state = { ...EMPTY, ...(JSON.parse(raw) as PersistedState) }
  } catch {
    state = EMPTY
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return
    try {
      state = { ...EMPTY, ...(JSON.parse(e.newValue) as PersistedState) }
      listeners.forEach((l) => l())
    } catch {
      /* ignore une valeur corrompue venant d'un autre onglet */
    }
  })
}

function setState(next: PersistedState) {
  state = next
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* stockage plein ou indisponible : l'état reste en mémoire */
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  load()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  load()
  return state
}

function getServerSnapshot() {
  return EMPTY
}

function newId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
    return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export interface NewSaleInput {
  lines: SaleLine[]
  subtotal: number
  discount: number
  discountLabel?: string
  taxRate: number
  tax: number
  total: number
  payments: Payment[]
  change: number
  customerId?: string
}

export function recordSale(input: NewSaleInput): Sale {
  const current = getSnapshot()
  const sale: Sale = {
    ...input,
    id: newId(),
    number: `T-${String(current.nextTicket).padStart(5, '0')}`,
    createdAt: new Date().toISOString(),
    status: 'payee',
    origin: 'local',
  }
  const stockDelta = { ...current.stockDelta }
  for (const line of sale.lines) {
    stockDelta[line.productId] = (stockDelta[line.productId] ?? 0) - line.quantity
  }
  setState({
    ...current,
    localSales: [...current.localSales, sale],
    stockDelta,
    nextTicket: current.nextTicket + 1,
  })
  return sale
}

/** Enregistre une entrée, une sortie ou un ajustement sur cet appareil. */
export function recordStockMovement(productId: string, delta: number, reason: string): boolean {
  const current = getSnapshot()
  const product = PRODUCTS.find((p) => p.id === productId)
  if (!product || !Number.isSafeInteger(delta) || delta === 0 || !reason.trim()) return false
  const stock = Math.max(0, product.stock + (current.stockDelta[productId] ?? 0))
  if (stock + delta < 0) return false
  const movement: StockMovement = {
    id: newId(), productId, delta, reason: reason.trim(), createdAt: new Date().toISOString(),
  }
  setState({
    ...current,
    stockDelta: { ...current.stockDelta, [productId]: stock + delta - product.stock },
    movements: [movement, ...current.movements],
  })
  return true
}

/** Annule une vente : elle reste dans l'historique et le stock est réintégré. */
export function refundSale(sale: Sale, reason: string) {
  const current = getSnapshot()
  if (current.refunds[sale.id] || sale.status === 'remboursee') return
  const stockDelta = { ...current.stockDelta }
  for (const line of sale.lines) {
    stockDelta[line.productId] = (stockDelta[line.productId] ?? 0) + line.quantity
  }
  setState({
    ...current,
    refunds: {
      ...current.refunds,
      [sale.id]: { at: new Date().toISOString(), reason },
    },
    stockDelta,
  })
}

export function useCaisse() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  return useMemo(() => {
    const history = getHistory()

    const products: Product[] = PRODUCTS.map((p) => ({
      ...p,
      stock: Math.max(0, p.stock + (snapshot.stockDelta[p.id] ?? 0)),
    }))

    const applyRefund = (s: Sale): Sale => {
      const r = snapshot.refunds[s.id]
      return r ? { ...s, status: 'remboursee', refund: r } : s
    }

    const sales = [...history.sales, ...snapshot.localSales]
      .map(applyRefund)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

    return {
      products,
      movements: snapshot.movements,
      sales,
      expenses: history.expenses,
      /** Ventes enregistrées sur cet appareil, en attente d'envoi au cloud. */
      localSalesCount: snapshot.localSales.length,
    }
  }, [snapshot])
}
