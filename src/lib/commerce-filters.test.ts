import { describe, expect, it } from 'vitest'

import { CUSTOMERS, PRODUCTS } from './fixtures'
import { filterCustomers, filterSales } from './commerce-filters'
import type { Sale } from './types'

const paidSale: Sale = {
  id: 'sale-1',
  number: 'T-00001',
  createdAt: '2026-12-24T09:00:00.000Z',
  lines: [
    {
      productId: PRODUCTS[1].id,
      name: PRODUCTS[1].name,
      quantity: 2,
      unitPrice: PRODUCTS[1].salePrice,
      unitCost: PRODUCTS[1].purchasePrice,
    },
  ],
  subtotal: 2600,
  discount: 0,
  taxRate: 0,
  tax: 0,
  total: 2600,
  payments: [{ method: 'especes', amount: 2600 }],
  change: 0,
  customerId: CUSTOMERS[0].id,
  status: 'payee',
  origin: 'local',
}

const sales: Sale[] = [
  paidSale,
  {
    ...paidSale,
    id: 'sale-2',
    number: 'V-00002',
    createdAt: '2026-12-23T09:00:00.000Z',
    lines: [],
    customerId: CUSTOMERS[1].id,
    status: 'remboursee',
    origin: 'historique',
  },
]

describe('commerce filters', () => {
  it('searches sales by ticket, customer, and product without accents', () => {
    expect(filterSales(sales, CUSTOMERS, 'huile vegetale', 'all').map((sale) => sale.id)).toEqual(['sale-1'])
    expect(filterSales(sales, CUSTOMERS, 'mireille', 'all').map((sale) => sale.id)).toEqual(['sale-1'])
    expect(filterSales(sales, CUSTOMERS, 'v-00002', 'all').map((sale) => sale.id)).toEqual(['sale-2'])
  })

  it('filters refunded and paid sales separately', () => {
    expect(filterSales(sales, CUSTOMERS, '', 'paid').map((sale) => sale.id)).toEqual(['sale-1'])
    expect(filterSales(sales, CUSTOMERS, '', 'refunded').map((sale) => sale.id)).toEqual(['sale-2'])
  })

  it('searches customer contact details and notes', () => {
    expect(filterCustomers(CUSTOMERS, 'moungali').map((customer) => customer.id)).toEqual([CUSTOMERS[1].id])
    expect(filterCustomers(CUSTOMERS, 'fidèle').map((customer) => customer.id)).toEqual([CUSTOMERS[0].id])
  })
})
