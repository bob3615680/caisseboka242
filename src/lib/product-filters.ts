import { CATEGORIES } from './fixtures'
import type { CategoryId, Product } from './types'

export type ProductCategoryFilter = CategoryId | 'all'
export type ProductStockFilter = 'all' | 'low' | 'out' | 'available'

interface ProductFilters {
  query: string
  category: ProductCategoryFilter
  stock: ProductStockFilter
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr-FR')
}

export function filterProducts(products: Product[], filters: ProductFilters) {
  const query = normalize(filters.query.trim())

  return products.filter((product) => {
    if (filters.category !== 'all' && product.category !== filters.category) return false

    if (filters.stock === 'low' && (product.stock === 0 || product.stock > product.minStock)) return false
    if (filters.stock === 'out' && product.stock !== 0) return false
    if (filters.stock === 'available' && product.stock <= product.minStock) return false

    if (!query) return true

    const category = CATEGORIES.find((item) => item.id === product.category)?.name ?? ''
    return [product.name, product.reference, product.barcode, category].some((value) =>
      normalize(value).includes(query),
    )
  })
}
