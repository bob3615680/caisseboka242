import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CATEGORIES } from '@/lib/fixtures'
import { saveProduct, type ProductInput } from '@/lib/store'
import type { CategoryId, Product } from '@/lib/types'

export function ProductEditor({ product, onClose }: { product?: Product; onClose: () => void }) {
  const [name, setName] = useState(product?.name ?? '')
  const [reference, setReference] = useState(product?.reference ?? '')
  const [barcode, setBarcode] = useState(product?.barcode ?? '')
  const [category, setCategory] = useState<CategoryId>(product?.category ?? 'epicerie')
  const [purchasePrice, setPurchasePrice] = useState(String(product?.purchasePrice ?? ''))
  const [salePrice, setSalePrice] = useState(String(product?.salePrice ?? ''))
  const [stock, setStock] = useState(String(product?.stock ?? 0))
  const [minStock, setMinStock] = useState(String(product?.minStock ?? 0))
  const [unit, setUnit] = useState(product?.unit ?? 'pièce')
  const [active, setActive] = useState(product?.active ?? true)
  const [error, setError] = useState('')

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input: ProductInput = {
      name, reference, barcode, category, unit, active,
      purchasePrice: Number(purchasePrice), salePrice: Number(salePrice),
      stock: Number(stock), minStock: Number(minStock),
    }
    const result = saveProduct(input, product?.id)
    if (result) setError(result)
    else onClose()
  }

  return (
    <section aria-label={product ? 'Modifier le produit' : 'Ajouter un produit'} className="rounded-xl border bg-card p-4 sm:p-6">
      <h2 className="text-xl font-bold text-navy">{product ? 'Modifier le produit' : 'Nouveau produit'}</h2>
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-1 text-sm font-medium">Nom
          <Input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Référence
          <Input required value={reference} onChange={(e) => setReference(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Code-barres (facultatif)
          <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Catégorie
          <select className="h-10 w-full rounded-md border bg-background px-3" value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium">Prix d’achat
          <Input required type="number" min="0" step="any" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Prix de vente
          <Input required type="number" min="0" step="any" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Unité
          <Input required value={unit} onChange={(e) => setUnit(e.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Stock initial
          <Input required type="number" min="0" step="1" disabled={!!product} value={stock} onChange={(e) => setStock(e.target.value)} />
          {product && <span className="block text-xs text-muted-foreground">Modifiez la quantité dans Stocks.</span>}
        </label>
        <label className="space-y-1 text-sm font-medium">Seuil de stock faible
          <Input required type="number" min="0" step="1" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Produit actif dans la caisse
        </label>
        {error && <p role="alert" className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{error}</p>}
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <Button type="submit">Enregistrer</Button>
          <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
        </div>
      </form>
    </section>
  )
}
