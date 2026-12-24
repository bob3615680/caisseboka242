import { describe, expect, it } from 'vitest'

import { PRODUCTS } from './fixtures'
import { filterProducts } from './product-filters'

const allFilters = {
  query: '',
  category: 'all' as const,
  stock: 'all' as const,
}

describe('filterProducts', () => {
  it('searches names without requiring French accents', () => {
    expect(filterProducts(PRODUCTS, { ...allFilters, query: 'huile vegetale' }).map((p) => p.id)).toEqual(['p002'])
  })

  it('searches product references and barcodes', () => {
    expect(filterProducts(PRODUCTS, { ...allFilters, query: 'CB-EPI-001' }).map((p) => p.id)).toEqual(['p001'])
    expect(
      filterProducts(PRODUCTS, {
        ...allFilters,
        query: PRODUCTS[1].barcode,
      }).map((p) => p.id),
    ).toEqual(['p002'])
  })

  it('combines category and stock filters and separates depleted stock', () => {
    expect(
      filterProducts(PRODUCTS, {
        ...allFilters,
        category: 'boissons',
        stock: 'low',
      }).map((p) => p.id),
    ).toEqual(['p015'])
    expect(filterProducts(PRODUCTS, { ...allFilters, stock: 'out' }).map((p) => p.id)).toEqual(['p024'])
    expect(filterProducts(PRODUCTS, { ...allFilters, stock: 'available' }).every((p) => p.stock > p.minStock)).toBe(
      true,
    )
  })
})
