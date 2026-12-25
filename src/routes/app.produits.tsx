import { createFileRoute } from '@tanstack/react-router'
import { Package, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { ProductEditor } from '@/components/app/product-editor'
import { ProductVisual } from '@/components/app/product-visual'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CATEGORIES, SHOP } from '@/lib/fixtures'
import { formatMoney, formatNumber } from '@/lib/format'
import { filterProducts, type ProductCategoryFilter, type ProductStockFilter } from '@/lib/product-filters'
import { deleteProduct, useCaisse } from '@/lib/store'
import type { Product } from '@/lib/types'

export const Route = createFileRoute('/app/produits')({
  head: () => ({ meta: [{ title: 'Produits — CAISSEBOKA242' }] }),
  component: ProductsPage,
})

const money = (amount: number) => formatMoney(amount, SHOP.currency)

const STOCK_FILTERS: { value: ProductStockFilter; label: string }[] = [
  { value: 'all', label: 'Tous les stocks' },
  { value: 'available', label: 'En stock' },
  { value: 'low', label: 'Stock faible' },
  { value: 'out', label: 'En rupture' },
]

function isProductCategoryFilter(value: string): value is ProductCategoryFilter {
  return value === 'all' || CATEGORIES.some((item) => item.id === value)
}

function isProductStockFilter(value: string): value is ProductStockFilter {
  return STOCK_FILTERS.some((item) => item.value === value)
}

function ProductsPage() {
  const { products } = useCaisse()
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ProductCategoryFilter>('all')
  const [stock, setStock] = useState<ProductStockFilter>('all')

  const filteredProducts = useMemo(
    () => filterProducts(products, { query, category, stock }),
    [products, query, category, stock],
  )
  const lowStockCount = products.filter((product) => product.stock > 0 && product.stock <= product.minStock).length
  const outOfStockCount = products.filter((product) => product.stock === 0).length

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Produits"
        subtitle="Gérez votre catalogue et surveillez les niveaux de stock."
        actions={<Button onClick={() => { setDeleting(null); setEditing('new') }}><Plus /> Ajouter un produit</Button>}
      />
      {editing && <ProductEditor key={editing === 'new' ? 'new' : editing.id} product={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <section className="space-y-3 rounded-xl border border-destructive/40 bg-card p-4" aria-label="Confirmer la suppression">
          <h2 className="font-bold">Supprimer « {deleting.name} » ?</h2>
          <p className="text-sm text-muted-foreground">Le produit sera retiré du catalogue. Les ventes passées seront conservées.</p>
          <div className="flex gap-2">
            <Button variant="destructive" onClick={() => { deleteProduct(deleting.id); setDeleting(null) }}>Supprimer</Button>
            <Button variant="outline" onClick={() => setDeleting(null)}>Annuler</Button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Références" value={formatNumber(products.length)} />
        <SummaryCard label="Catégories" value={formatNumber(CATEGORIES.length)} />
        <SummaryCard label="Stock faible" value={formatNumber(lowStockCount)} tone="warning" />
        <SummaryCard label="En rupture" value={formatNumber(outOfStockCount)} tone="danger" />
      </div>

      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1fr)_minmax(12rem,0.65fr)_minmax(12rem,0.65fr)]">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Rechercher un produit"
              className="pl-9"
              placeholder="Nom, référence ou code-barres"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </div>

          <Select
            value={category}
            onValueChange={(value) => {
              if (isProductCategoryFilter(value)) setCategory(value)
            }}
          >
            <SelectTrigger aria-label="Filtrer par catégorie" className="w-full">
              <SelectValue placeholder="Toutes les catégories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les catégories</SelectItem>
              {CATEGORIES.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={stock}
            onValueChange={(value) => {
              if (isProductStockFilter(value)) setStock(value)
            }}
          >
            <SelectTrigger aria-label="Filtrer par niveau de stock" className="w-full">
              <SelectValue placeholder="Tous les stocks" />
            </SelectTrigger>
            <SelectContent>
              {STOCK_FILTERS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <p aria-live="polite" className="text-sm text-muted-foreground">
          {formatNumber(filteredProducts.length)} produit
          {filteredProducts.length > 1 ? 's' : ''}
        </p>

        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed px-4 py-12 text-center">
            <Package className="size-8 text-muted-foreground/60" />
            <h2 className="mt-3 font-semibold text-navy">Aucun produit trouvé</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Modifiez votre recherche ou vos filtres pour afficher des produits.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produit</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Prix d’achat</TableHead>
                <TableHead className="text-right">Prix de vente</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => {
                const categoryName = CATEGORIES.find((item) => item.id === product.category)?.name ?? product.category
                const stockStatus =
                  product.stock === 0
                    ? { label: 'En rupture', className: 'text-destructive' }
                    : product.stock <= product.minStock
                      ? {
                          label: 'Stock faible',
                          className: 'border-orange/40 text-orange',
                        }
                      : {
                          label: 'Disponible',
                          className: 'border-success/30 text-success',
                        }

                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="flex min-w-52 items-center gap-3">
                        <ProductVisual product={product} className="size-11 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{product.name}</p>
                          <p className="text-xs text-muted-foreground">{product.reference}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{categoryName}</TableCell>
                    <TableCell className="text-right tabular">{money(product.purchasePrice)}</TableCell>
                    <TableCell className="text-right font-semibold tabular">{money(product.salePrice)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex min-w-28 flex-col items-end gap-1">
                        <span className="tabular">
                          {formatNumber(product.stock)} {product.unit}
                        </span>
                        <Badge variant="outline" className={stockStatus.className}>
                          {stockStatus.label}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => { setDeleting(null); setEditing(product) }}>Modifier</Button>
                        <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { setEditing(null); setDeleting(product) }}>Supprimer</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: string
  tone?: 'default' | 'warning' | 'danger'
}) {
  const color = tone === 'warning' ? 'text-orange' : tone === 'danger' ? 'text-destructive' : 'text-navy'

  return (
    <Card className="gap-2 py-4">
      <CardContent>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className={`mt-1 text-2xl font-extrabold tabular ${color}`}>{value}</p>
      </CardContent>
    </Card>
  )
}
