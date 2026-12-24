import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CATEGORIES, SHOP } from '@/lib/fixtures'
import { formatMoney, formatNumber } from '@/lib/format'
import { recordStockMovement, useCaisse } from '@/lib/store'

export const Route = createFileRoute('/app/stocks')({
  head: () => ({ meta: [{ title: 'Stocks — CAISSEBOKA242' }] }),
  component: StocksPage,
})

function StocksPage() {
  const { products, movements, sales } = useCaisse()
  const [productId, setProductId] = useState('')
  const [kind, setKind] = useState('entree')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const selected = products.find((p) => p.id === productId)
  const low = products.filter((p) => p.stock > 0 && p.stock <= p.minStock)
  const out = products.filter((p) => p.stock === 0)
  const visible = products.filter((p) => {
    const matches = (p.name + ' ' + p.reference + ' ' + p.barcode).toLowerCase().includes(query.toLowerCase().trim())
    return matches && (filter === 'all' || (filter === 'low' && p.stock > 0 && p.stock <= p.minStock) || (filter === 'out' && p.stock === 0))
  })
  const history = [
    ...movements.map((m) => ({ id: m.id, productId: m.productId, delta: m.delta, reason: m.reason, date: m.createdAt })),
    ...sales.filter((s) => s.origin === 'local').flatMap((s) => [
      ...s.lines.map((l, i) => ({ id: s.id + '-sale-' + i, productId: l.productId, delta: -l.quantity, reason: 'Vente ' + s.number, date: s.createdAt })),
      ...(s.refund ? s.lines.map((l, i) => ({ id: s.id + '-refund-' + i, productId: l.productId, delta: l.quantity, reason: 'Remboursement ' + s.number, date: s.refund!.at })) : []),
    ]),
  ].sort((a, b) => b.date.localeCompare(a.date))

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const n = Number(quantity)
    if (!selected || !Number.isSafeInteger(n) || n < 0 || (kind !== 'inventaire' && n === 0) || !reason.trim()) {
      setMessage('Renseignez un produit, une quantité valide et un motif.')
      return
    }
    const delta = kind === 'inventaire' ? n - selected.stock : kind === 'entree' ? n : -n
    if (!recordStockMovement(selected.id, delta, reason)) {
      setMessage('Mouvement impossible. Vérifiez la quantité et le stock disponible.')
      return
    }
    setMessage('Mouvement enregistré sur cet appareil.')
    setQuantity('')
    setReason('')
  }

  const selectClass = 'h-10 w-full rounded-md border bg-background px-3 text-sm'
  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Stocks" subtitle="Suivez les quantités et enregistrez les mouvements de marchandises." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Références', formatNumber(products.length)],
          ['Stock faible', formatNumber(low.length)],
          ['En rupture', formatNumber(out.length)],
          ['Valeur d’achat', formatMoney(products.reduce((sum, p) => sum + p.stock * p.purchasePrice, 0), SHOP.currency)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-bold text-navy">{value}</p>
          </div>
        ))}
      </div>
      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-bold text-navy">Mouvement de stock</h2>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium">Produit
            <select className={selectClass} required value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">Choisir un produit</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.stock} {p.unit}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">Type
            <select className={selectClass} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="entree">Entrée</option>
              <option value="sortie">Sortie / perte</option>
              <option value="inventaire">Inventaire (quantité réelle)</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">Quantité
            <Input type="number" min={kind === 'inventaire' ? 0 : 1} step="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium">Motif
            <Input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Livraison, perte…" />
          </label>
          <div className="sm:col-span-2"><Button type="submit">Enregistrer le mouvement</Button></div>
          <p role="status" className="text-sm text-muted-foreground sm:col-span-2">{message}</p>
        </form>
      </section>
      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-bold text-navy">État du stock</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input aria-label="Rechercher un produit" placeholder="Nom, référence ou code-barres" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Filtrer le stock" className={selectClass} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Tous les stocks</option><option value="low">Stock faible</option><option value="out">En rupture</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b text-muted-foreground"><th className="p-2">Produit</th><th className="p-2">Catégorie</th><th className="p-2">Quantité</th><th className="p-2">État</th></tr></thead>
            <tbody>{visible.map((p) => <tr key={p.id} className="border-b">
              <td className="p-2 font-medium">{p.name}</td>
              <td className="p-2">{CATEGORIES.find((c) => c.id === p.category)?.name}</td>
              <td className="p-2">{p.stock} {p.unit}</td>
              <td className={p.stock === 0 ? 'p-2 text-destructive' : p.stock <= p.minStock ? 'p-2 text-orange' : 'p-2 text-success'}>
                {p.stock === 0 ? 'En rupture' : p.stock <= p.minStock ? 'Stock faible' : 'Disponible'}
              </td>
            </tr>)}</tbody>
          </table>
          {visible.length === 0 && <p className="py-4 text-sm text-muted-foreground">Aucun produit trouvé.</p>}
        </div>
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-bold text-navy">Historique sur cet appareil</h2>
        {history.length === 0 ? <p className="text-sm text-muted-foreground">Aucun mouvement enregistré.</p> :
          <ul className="divide-y">{history.map((m) => <li key={m.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <span>{products.find((p) => p.id === m.productId)?.name ?? m.productId} · {m.reason}</span>
            <span>{m.delta > 0 ? '+' : ''}{m.delta} · {new Date(m.date).toLocaleString('fr-FR')}</span>
          </li>)}</ul>}
      </section>
    </div>
  )
}
