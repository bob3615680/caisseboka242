/**
 * Magasin local de la caisse.
 *
 * Les ventes enregistrées depuis la caisse, les remboursements et les
 * mouvements de stock qu'elles provoquent sont conservés sur l'appareil
 * (localStorage), ce qui permet de vendre sans connexion. La synchronisation
 * vers le cloud viendra consommer `localSales` comme file d'attente.
 */
import { useMemo, useSyncExternalStore } from 'react'

import { CUSTOMERS, PRODUCTS, getHistory } from './fixtures'
import type { Customer, Payment, Product, Sale, SaleLine } from './types'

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
  productOverrides: Record<string, Product>
  deletedProductIds: string[]
  customerOverrides: Record<string, Customer>
  deletedCustomerIds: string[]
}

const EMPTY: PersistedState = {
  localSales: [],
  refunds: {},
  stockDelta: {},
  nextTicket: 1,
  movements: [],
  productOverrides: {},
  deletedProductIds: [],
  customerOverrides: {},
  deletedCustomerIds: [],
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

function catalogBase(current: PersistedState): Product[] {
  const byId = new Map(PRODUCTS.map((p) => [p.id, p]))
  for (const product of Object.values(current.productOverrides)) byId.set(product.id, product)
  return [...byId.values()].filter((p) => !current.deletedProductIds.includes(p.id))
}

export type ProductInput = Omit<Product, 'id'>

function allCustomers(current: PersistedState): Customer[] {
  const byId = new Map(CUSTOMERS.map((customer) => [customer.id, customer]))
  for (const customer of Object.values(current.customerOverrides)) byId.set(customer.id, customer)
  return [...byId.values()]
}

export type CustomerInput = Omit<Customer, 'id'>

export function saveCustomer(input: CustomerInput, id?: string): string | null {
  const current = getSnapshot()
  if (id && (!allCustomers(current).some((customer) => customer.id === id) || current.deletedCustomerIds.includes(id))) {
    return 'Client introuvable.'
  }
  const name = input.name.trim()
  if (!name || !Number.isFinite(input.balance) || input.balance < 0) {
    return 'Le nom et un solde valide sont obligatoires.'
  }
  const customer: Customer = {
    id: id ?? newId(), name, phone: input.phone.trim(), address: input.address.trim(),
    balance: input.balance, notes: input.notes?.trim(),
  }
  setState({ ...current, customerOverrides: { ...current.customerOverrides, [customer.id]: customer } })
  return null
}

/** Archive le client pour conserver les ventes associées. */
export function deleteCustomer(id: string) {
  const current = getSnapshot()
  if (!allCustomers(current).some((customer) => customer.id === id) || current.deletedCustomerIds.includes(id)) return
  setState({ ...current, deletedCustomerIds: [...current.deletedCustomerIds, id] })
}

/** Les quantités existantes se modifient dans Stocks pour conserver leur historique. */
export function saveProduct(input: ProductInput, id?: string): string | null {
  const current = getSnapshot()
  const catalog = catalogBase(current)
  const existing = id ? catalog.find((p) => p.id === id) : undefined
  if (id && !existing) return 'Produit introuvable.'
  const name = input.name.trim()
  const reference = input.reference.trim()
  const barcode = input.barcode.trim()
  const unit = input.unit.trim()
  if (!name || !reference || !unit) return 'Le nom, la référence et l’unité sont obligatoires.'
  if (![input.purchasePrice, input.salePrice, input.stock, input.minStock].every(
    (n) => Number.isFinite(n) && n >= 0,
  ) || !Number.isSafeInteger(input.stock) || !Number.isSafeInteger(input.minStock)) {
    return 'Saisissez des prix et quantités valides.'
  }
  const normalize = (value: string) => value.trim().toLowerCase()
  if (catalog.some((p) => p.id !== id && normalize(p.reference) === normalize(reference))) {
    return 'Cette référence existe déjà.'
  }
  if (barcode && catalog.some((p) => p.id !== id && normalize(p.barcode) === normalize(barcode))) {
    return 'Ce code-barres existe déjà.'
  }
  const product: Product = {
    ...input, name, reference, barcode, unit,
    id: existing?.id ?? newId(),
    stock: existing?.stock ?? input.stock,
  }
  setState({ ...current, productOverrides: { ...current.productOverrides, [product.id]: product } })
  return null
}

/** Retire le produit du catalogue sans effacer les ventes passées. */
export function deleteProduct(id: string) {
  const current = getSnapshot()
  if (!catalogBase(current).some((p) => p.id === id)) return
  setState({ ...current, deletedProductIds: [...current.deletedProductIds, id] })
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
  const product = catalogBase(current).find((p) => p.id === productId)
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
    const customerHistory = allCustomers(snapshot)

    const products: Product[] = catalogBase(snapshot).map((p) => ({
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
      customers: customerHistory.filter((customer) => !snapshot.deletedCustomerIds.includes(customer.id)),
      customerHistory,
      products,
      movements: snapshot.movements,
      sales,
      expenses: history.expenses,
      /** Ventes enregistrées sur cet appareil, en attente d'envoi au cloud. */
      localSalesCount: snapshot.localSales.length,
    }
  }, [snapshot])
}
