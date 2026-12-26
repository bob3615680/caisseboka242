import { createFileRoute } from '@tanstack/react-router'
import {
  Barcode,
  Camera,
  Minus,
  Percent,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { ConnectionBadge } from '@/components/app/app-shell'
import { BarcodeScannerDialog, cameraScanSupported } from '@/components/app/barcode-scanner'
import { PaymentDialog } from '@/components/app/payment-dialog'
import { ProductVisual } from '@/components/app/product-visual'
import { ReceiptDialog } from '@/components/app/receipt'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { useOnline } from '@/hooks/use-online'
import { CATEGORIES, SHOP } from '@/lib/fixtures'
import { formatMoney, roundMoney } from '@/lib/format'
import { recordSale, useCaisse } from '@/lib/store'
import type { CategoryId, Payment, Product, Sale } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/caisse')({
  head: () => ({ meta: [{ title: 'Nouvelle vente — CAISSEBOKA242' }] }),
  component: Caisse,
})

const money = (n: number) => formatMoney(n, SHOP.currency)

interface CartItem {
  productId: string
  quantity: number
}

type DiscountType = 'pct' | 'fixed'

function Caisse() {
  const { products, customers } = useCaisse()
  const online = useOnline()
  const searchRef = useRef<HTMLInputElement>(null)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryId | 'tous'>('tous')
  const [cart, setCart] = useState<CartItem[]>([])
  const [discountType, setDiscountType] = useState<DiscountType>('pct')
  const [discountValue, setDiscountValue] = useState('')
  const [taxEnabled, setTaxEnabled] = useState(false)
  const [customerId, setCustomerId] = useState<string>('none')
  const [payOpen, setPayOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [lastSale, setLastSale] = useState<Sale | null>(null)
  // L'espace caisse est rendu uniquement côté navigateur : la détection est sûre ici.
  const canScanCamera = useMemo(() => cameraScanSupported(), [])

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter(
      (p) =>
        p.active &&
        (category === 'tous' || p.category === category) &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.reference.toLowerCase().includes(q) ||
          p.barcode.includes(q)),
    )
  }, [products, query, category])

  const addToCart = useCallback(
    (product: Product, qty = 1) => {
      const existing = cart.find((c) => c.productId === product.id)
      const nextQty = (existing?.quantity ?? 0) + qty
      if (nextQty > product.stock) {
        toast.warning(`Stock insuffisant pour « ${product.name} »`, {
          description: `${product.stock} ${product.unit}${product.stock > 1 ? 's' : ''} disponible${product.stock > 1 ? 's' : ''}.`,
        })
        return false
      }
      setCart(
        existing
          ? cart.map((c) => (c.productId === product.id ? { ...c, quantity: nextQty } : c))
          : [...cart, { productId: product.id, quantity: qty }],
      )
      return true
    },
    [cart],
  )

  const addByCode = useCallback(
    (raw: string) => {
      const code = raw.trim().toLowerCase()
      if (!code) return false
      const product = products.find(
        (p) => p.barcode === code || p.reference.toLowerCase() === code,
      )
      if (!product) {
        toast.error('Code inconnu', { description: `Aucun produit ne correspond à « ${raw} ».` })
        return false
      }
      if (!product.active) {
        toast.error(`« ${product.name} » est désactivé`)
        return false
      }
      if (!addToCart(product)) return false
      toast.success(product.name, { description: 'Ajouté au panier', duration: 1200 })
      return true
    },
    [products, addToCart],
  )

  // Douchette USB/Bluetooth : elle « tape » le code très vite puis Entrée,
  // même lorsque le champ de recherche n'a pas le focus.
  useEffect(() => {
    let buffer = ''
    let last = 0
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, [contenteditable="true"], [role="dialog"]')) return
      const now = Date.now()
      if (now - last > 60) buffer = ''
      last = now
      if (e.key === 'Enter') {
        if (buffer.length >= 6) addByCode(buffer)
        buffer = ''
      } else if (e.key.length === 1) {
        buffer += e.key
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [addByCode])

  function setQuantity(productId: string, quantity: number) {
    const product = byId.get(productId)
    if (!product) return
    if (quantity > product.stock) {
      toast.warning(`Stock insuffisant : ${product.stock} disponible(s)`)
      quantity = product.stock
    }
    setCart((current) =>
      quantity <= 0
        ? current.filter((c) => c.productId !== productId)
        : current.map((c) => (c.productId === productId ? { ...c, quantity } : c)),
    )
  }

  const lines = cart
    .map((c) => {
      const p = byId.get(c.productId)
      return p ? { product: p, quantity: c.quantity } : null
    })
    .filter((l): l is { product: Product; quantity: number } => l !== null)

  const itemCount = lines.reduce((a, l) => a + l.quantity, 0)
  const subtotal = lines.reduce((a, l) => a + l.quantity * l.product.salePrice, 0)
  const rawDiscount = Number(discountValue.replace(',', '.')) || 0
  const discount = roundMoney(
    Math.min(
      subtotal,
      Math.max(0, discountType === 'pct' ? (subtotal * Math.min(rawDiscount, 100)) / 100 : rawDiscount),
    ),
    SHOP.currency,
  )
  const taxable = subtotal - discount
  const tax = taxEnabled ? roundMoney((taxable * SHOP.taxRate) / 100, SHOP.currency) : 0
  const total = taxable + tax

  function resetSale() {
    setCart([])
    setDiscountValue('')
    setTaxEnabled(false)
    setCustomerId('none')
  }

  function confirmPayment(payments: Payment[], change: number) {
    const sale = recordSale({
      lines: lines.map((l) => ({
        productId: l.product.id,
        name: l.product.name,
        quantity: l.quantity,
        unitPrice: l.product.salePrice,
        unitCost: l.product.purchasePrice,
      })),
      subtotal,
      discount,
      discountLabel: discount
        ? discountType === 'pct'
          ? `Remise ${rawDiscount} %`
          : 'Remise'
        : undefined,
      taxRate: taxEnabled ? SHOP.taxRate : 0,
      tax,
      total,
      payments,
      change,
      customerId: customerId === 'none' ? undefined : customerId,
    })
    setPayOpen(false)
    setCartOpen(false)
    resetSale()
    setLastSale(sale)
  }

  const handleDetected = useCallback(
    (code: string) => {
      setScanOpen(false)
      addByCode(code)
    },
    [addByCode],
  )

  function startNewSale() {
    setLastSale(null)
    setQuery('')
    requestAnimationFrame(() => searchRef.current?.focus())
  }

  const cartPanel = (
    <CartPanel
      customers={customers}
      lines={lines}
      itemCount={itemCount}
      subtotal={subtotal}
      discount={discount}
      discountType={discountType}
      discountValue={discountValue}
      onDiscountType={setDiscountType}
      onDiscountValue={setDiscountValue}
      taxEnabled={taxEnabled}
      onTaxEnabled={setTaxEnabled}
      tax={tax}
      total={total}
      customerId={customerId}
      onCustomer={setCustomerId}
      onQuantity={setQuantity}
      onClear={resetSale}
      onPay={() => setPayOpen(true)}
    />
  )

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] lg:h-dvh">
      {/* Catalogue */}
      <section className="flex min-w-0 flex-1 flex-col" aria-label="Produits">
        <div className="space-y-3 border-b bg-card px-4 pt-4 pb-3 sm:px-6">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-xl font-extrabold text-navy sm:text-2xl">Nouvelle vente</h1>
            <span className="ml-auto hidden lg:inline-flex">
              <ConnectionBadge />
            </span>
          </div>
          {!online && (
            <p className="flex items-center gap-2 rounded-lg bg-orange/10 px-3 py-2 text-xs font-medium text-orange">
              <WifiOff className="size-4 shrink-0" />
              Mode hors ligne : continuez à vendre, les ventes sont enregistrées sur cet appareil.
            </p>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const q = query.trim()
              if (!q) return
              const exact = products.some(
                (p) => p.barcode === q || p.reference.toLowerCase() === q.toLowerCase(),
              )
              if (exact) {
                if (addByCode(q)) setQuery('')
              } else if (visible.length === 1) {
                addToCart(visible[0])
                setQuery('')
              }
            }}
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un produit ou scanner un code-barres"
                aria-label="Rechercher un produit ou saisir un code-barres"
                className="h-11 bg-background pr-9 pl-9"
                autoFocus
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Effacer la recherche"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              ) : (
                <Barcode className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
              )}
            </div>
            {canScanCamera && (
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setScanOpen(true)}
                aria-label="Scanner avec la caméra"
              >
                <Camera />
                <span className="hidden sm:inline">Scanner</span>
              </Button>
            )}
          </form>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6">
            {[{ id: 'tous' as const, name: 'Tous' }, ...CATEGORIES].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors motion-reduce:transition-none',
                  category === c.id
                    ? 'border-navy bg-navy text-white'
                    : 'bg-background hover:border-navy/40',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 pb-28 sm:px-6 md:pb-6">
          {visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <Search className="size-8 text-muted-foreground/50" />
              <p className="font-medium">Aucun produit trouvé</p>
              <p className="text-sm text-muted-foreground">
                Essayez un autre nom, une référence ou un code-barres.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {visible.map((p) => {
                const inCart = cart.find((c) => c.productId === p.id)?.quantity ?? 0
                const out = p.stock === 0
                const low = !out && p.stock <= p.minStock
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={out}
                      onClick={() => addToCart(p)}
                      className={cn(
                        'group relative flex w-full flex-col overflow-hidden rounded-xl border bg-card text-left transition-all motion-reduce:transition-none',
                        'hover:-translate-y-0.5 hover:border-orange/50 hover:shadow-md active:translate-y-0 active:scale-[0.98]',
                        'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                        'disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 disabled:hover:shadow-none',
                        inCart > 0 && 'border-orange ring-1 ring-orange',
                      )}
                    >
                      <ProductVisual product={p} className="aspect-[4/3] w-full rounded-none" />
                      {inCart > 0 && (
                        <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-orange text-xs font-bold text-navy shadow">
                          {inCart}
                        </span>
                      )}
                      <span className="flex flex-1 flex-col gap-1 p-3">
                        <span className="line-clamp-2 min-h-[2.5em] text-sm leading-tight font-semibold">
                          {p.name}
                        </span>
                        <span className="flex items-end justify-between gap-2">
                          <span className="font-display font-extrabold text-navy tabular">
                            {money(p.salePrice)}
                          </span>
                          <span
                            className={cn(
                              'text-[11px] font-medium tabular',
                              out ? 'text-destructive' : low ? 'text-orange' : 'text-muted-foreground',
                            )}
                          >
                            {out ? 'Rupture' : `Stock ${p.stock}`}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Panier (tablette et ordinateur) */}
      <aside className="hidden w-[340px] shrink-0 border-l bg-card md:flex lg:w-[380px]" aria-label="Panier">
        {cartPanel}
      </aside>

      {/* Panier (téléphone) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 p-3 backdrop-blur md:hidden">
        <Button
          className="h-12 w-full justify-between bg-orange px-4 text-base text-navy hover:bg-orange/90"
          onClick={() => setCartOpen(true)}
          disabled={itemCount === 0}
        >
          <span className="flex items-center gap-2">
            <ShoppingCart />
            {itemCount === 0 ? 'Panier vide' : `${itemCount} article${itemCount > 1 ? 's' : ''}`}
          </span>
          <span className="font-display font-extrabold tabular">{money(total)}</span>
        </Button>
      </div>
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent side="bottom" className="h-[88dvh] gap-0 rounded-t-2xl p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Panier</SheetTitle>
            <SheetDescription>Articles de la vente en cours</SheetDescription>
          </SheetHeader>
          {cartPanel}
        </SheetContent>
      </Sheet>

      <PaymentDialog open={payOpen} onOpenChange={setPayOpen} total={total} onConfirm={confirmPayment} />

      <ReceiptDialog
        sale={lastSale}
        open={lastSale !== null}
        onOpenChange={(o) => !o && startNewSale()}
        onNewSale={startNewSale}
      />

      <BarcodeScannerDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        onDetected={handleDetected}
      />
    </div>
  )
}

function CartPanel(props: {
  customers: ReturnType<typeof useCaisse>['customers']
  lines: { product: Product; quantity: number }[]
  itemCount: number
  subtotal: number
  discount: number
  discountType: DiscountType
  discountValue: string
  onDiscountType: (t: DiscountType) => void
  onDiscountValue: (v: string) => void
  taxEnabled: boolean
  onTaxEnabled: (v: boolean) => void
  tax: number
  total: number
  customerId: string
  onCustomer: (id: string) => void
  onQuantity: (productId: string, q: number) => void
  onClear: () => void
  onPay: () => void
}) {
  const { lines } = props
  const uid = useId()
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy">
          Panier
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular text-muted-foreground">
            {props.itemCount}
          </span>
        </h2>
        {lines.length > 0 && (
          <Button variant="ghost" size="sm" onClick={props.onClear} className="text-muted-foreground">
            <Trash2 /> Vider
          </Button>
        )}
      </div>

      <div className="border-b px-4 py-3">
        <Select value={props.customerId} onValueChange={props.onCustomer}>
          <SelectTrigger className="w-full" aria-label="Client">
            <SelectValue placeholder="Client" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Client de passage</SelectItem>
            {props.customers.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex-1 overflow-y-auto">
        {lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-muted">
              <ShoppingCart className="size-6 text-muted-foreground" />
            </span>
            <p className="font-medium">Le panier est vide</p>
            <p className="text-sm text-muted-foreground">
              Touchez un produit ou scannez son code-barres pour l’ajouter.
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {lines.map(({ product, quantity }) => (
              <li key={product.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{product.name}</p>
                  <p className="text-xs text-muted-foreground tabular">
                    {money(product.salePrice)} × {quantity} ={' '}
                    <span className="font-semibold text-foreground">{money(product.salePrice * quantity)}</span>
                  </p>
                </div>
                <div className="flex items-center rounded-lg border">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Retirer un ${product.name}`}
                    onClick={() => props.onQuantity(product.id, quantity - 1)}
                  >
                    {quantity === 1 ? <Trash2 className="text-destructive" /> : <Minus />}
                  </Button>
                  <input
                    aria-label={`Quantité de ${product.name}`}
                    inputMode="numeric"
                    value={quantity}
                    onChange={(e) => {
                      const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
                      props.onQuantity(product.id, Number.isFinite(n) ? n : 0)
                    }}
                    className="w-9 bg-transparent text-center text-sm font-semibold tabular outline-none"
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Ajouter un ${product.name}`}
                    onClick={() => props.onQuantity(product.id, quantity + 1)}
                  >
                    <Plus />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t bg-muted/40 px-4 py-4">
        <div className="flex items-center gap-2">
          <Label htmlFor={`${uid}-discount`} className="w-16 shrink-0 text-sm">
            Remise
          </Label>
          <div className="flex rounded-md border bg-card p-0.5" role="radiogroup" aria-label="Type de remise">
            {(['pct', 'fixed'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={props.discountType === t}
                onClick={() => props.onDiscountType(t)}
                className={cn(
                  'flex h-7 items-center rounded px-2 text-xs font-semibold',
                  props.discountType === t ? 'bg-navy text-white' : 'text-muted-foreground',
                )}
              >
                {t === 'pct' ? <Percent className="size-3.5" /> : SHOP.currency === 'USD' ? '$' : 'FCFA'}
              </button>
            ))}
          </div>
          <Input
            id={`${uid}-discount`}
            inputMode="decimal"
            value={props.discountValue}
            onChange={(e) => props.onDiscountValue(e.target.value)}
            placeholder="0"
            className="h-8 bg-card text-right tabular"
            disabled={lines.length === 0}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor={`${uid}-tax`} className="text-sm">
            {SHOP.taxLabel} {SHOP.taxRate} %
          </Label>
          <Switch
            id={`${uid}-tax`}
            checked={props.taxEnabled}
            onCheckedChange={props.onTaxEnabled}
            disabled={lines.length === 0}
          />
        </div>

        <dl className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Sous-total</dt>
            <dd className="tabular">{money(props.subtotal)}</dd>
          </div>
          {props.discount > 0 && (
            <div className="flex justify-between text-success">
              <dt>Remise</dt>
              <dd className="tabular">−{money(props.discount)}</dd>
            </div>
          )}
          {props.tax > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">
                {SHOP.taxLabel} {SHOP.taxRate} %
              </dt>
              <dd className="tabular">{money(props.tax)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="font-semibold">Total</dt>
            <dd className="font-display text-2xl font-extrabold text-navy tabular">{money(props.total)}</dd>
          </div>
        </dl>

        <Button
          className="h-12 w-full bg-orange text-base text-navy hover:bg-orange/90"
          disabled={lines.length === 0}
          onClick={props.onPay}
        >
          Encaisser {lines.length > 0 && money(props.total)}
        </Button>
      </div>
    </div>
  )
}
