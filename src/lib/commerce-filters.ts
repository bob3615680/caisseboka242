import type { Customer, Sale } from './types'

export type SaleStatusFilter = 'all' | 'paid' | 'refunded'

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr-FR')
}

export function filterSales(sales: Sale[], customers: Customer[], query: string, status: SaleStatusFilter) {
  const normalizedQuery = normalize(query.trim())
  const customersById = new Map(customers.map((customer) => [customer.id, customer]))

  return sales.filter((sale) => {
    if (status === 'paid' && sale.status !== 'payee') return false
    if (status === 'refunded' && sale.status !== 'remboursee') return false
    if (!normalizedQuery) return true

    const customer = sale.customerId ? customersById.get(sale.customerId) : undefined
    return [sale.number, customer?.name ?? '', customer?.phone ?? '', ...sale.lines.map((line) => line.name)].some(
      (value) => normalize(value).includes(normalizedQuery),
    )
  })
}

export function filterCustomers(customers: Customer[], query: string) {
  const normalizedQuery = normalize(query.trim())
  if (!normalizedQuery) return customers

  return customers.filter((customer) =>
    [customer.name, customer.phone, customer.address, customer.notes ?? ''].some((value) =>
      normalize(value).includes(normalizedQuery),
    ),
  )
}
