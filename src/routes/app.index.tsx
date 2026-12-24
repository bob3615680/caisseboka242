import { Link, createFileRoute } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  HardDrive,
  Receipt,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  Wallet,
  Warehouse,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { ProductVisual } from '@/components/app/product-visual'
import { ReceiptDialog } from '@/components/app/receipt'
import { RevenueChart } from '@/components/app/revenue-chart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  PAYMENT_LABELS,
  RANGES,
  computeKpis,
  inPeriod,
  paymentSplit,
  rangeStart,
  salesBuckets,
  stockValue,
  topProducts,
  type Granularity,
  type RangeId,
} from '@/lib/analytics'
import { SHOP } from '@/lib/fixtures'
import { formatMoney, formatNumber, formatTime } from '@/lib/format'
import { useCaisse } from '@/lib/store'
import type { PaymentMethod, Sale } from '@/lib/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/')({
  head: () => ({ meta: [{ title: 'Tableau de bord — CAISSEBOKA242' }] }),
  component: Dashboard,
})

const money = (n: number) => formatMoney(n, SHOP.currency)

const PAYMENT_ICONS: Record<PaymentMethod, typeof Banknote> = {
  especes: Banknote,
  mobile_money: Smartphone,
  carte: CreditCard,
}

const PAYMENT_TONES: Record<PaymentMethod, string> = {
  especes: 'bg-navy',
  mobile_money: 'bg-orange',
  carte: 'bg-chart-4',
}

type TxFilter = 'toutes' | 'appareil' | 'remboursees'

function Dashboard() {
  const { products, sales, expenses, localSalesCount } = useCaisse()
  const [range, setRange] = useState<RangeId>('jour')
  const [granularity, setGranularity] = useState<Granularity>('jour')
  const [txFilter, setTxFilter] = useState<TxFilter>('toutes')
  const [txLimit, setTxLimit] = useState(8)
  const [openSale, setOpenSale] = useState<Sale | null>(null)

  const data = useMemo(() => {
    const now = new Date()
    const from = rangeStart(range, now)
    const days = RANGES.find((r) => r.id === range)!.days
    const prevFrom = new Date(from)
    prevFrom.setDate(prevFrom.getDate() - days)
    const prevTo = new Date(now)
    prevTo.setDate(prevTo.getDate() - days)

    const periodSales = inPeriod(sales, from)
    const periodExpenses = inPeriod(expenses, from)
    const kpis = computeKpis(periodSales, periodExpenses)
    const prev = computeKpis(inPeriod(sales, prevFrom, prevTo), [])

    return {
      periodSales,
      kpis,
      revenueDelta: prev.revenue ? (kpis.revenue - prev.revenue) / prev.revenue : null,
      ordersDelta: prev.orders ? (kpis.orders - prev.orders) / prev.orders : null,
      top: topProducts(periodSales, 5),
      split: paymentSplit(periodSales),
    }
  }, [sales, expenses, range])

  const buckets = useMemo(() => salesBuckets(sales, granularity), [sales, granularity])
  const lowStock = products
    .filter((p) => p.active && p.stock <= p.minStock)
    .sort((a, b) => a.stock - b.stock)
  const inventoryValue = stockValue(products)

  const transactions = data.periodSales.filter((s) =>
    txFilter === 'appareil'
      ? s.origin === 'local'
      : txFilter === 'remboursees'
        ? s.status === 'remboursee'
        : true,
  )

  const { kpis } = data
  const rangeLabel = RANGES.find((r) => r.id === range)!.label.toLowerCase()
  const today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Tableau de bord"
        subtitle={`${SHOP.name} · ${today}`}
        actions={
          <Button asChild className="bg-orange text-white hover:bg-orange/90">
            <Link to="/app/caisse">
              <ShoppingCart /> Nouvelle vente
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={range} onValueChange={(v) => setRange(v as RangeId)}>
          <TabsList>
            {RANGES.map((r) => (
              <TabsTrigger key={r.id} value={r.id}>
                {r.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {localSalesCount > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <HardDrive className="size-3.5" />
            {localSalesCount} vente{localSalesCount > 1 ? 's' : ''} enregistrée
            {localSalesCount > 1 ? 's' : ''} sur cet appareil
          </p>
        )}
      </div>

      {/* Indicateurs clés */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi
          className="rise"
          icon={Wallet}
          label="Chiffre d'affaires HT"
          value={money(kpis.revenue)}
          delta={data.revenueDelta}
          hint={`vs période précédente`}
          featured
        />
        <Kpi
          className="rise [animation-delay:60ms]"
          icon={Receipt}
          label="Ventes (commandes)"
          value={formatNumber(kpis.orders)}
          delta={data.ordersDelta}
          hint={`Panier moyen ${money(Math.round(kpis.averageBasket))}`}
        />
        <Kpi
          className="rise [animation-delay:120ms]"
          icon={TrendingUp}
          label="Bénéfice estimé"
          value={money(kpis.profit)}
          hint={`Après ${money(kpis.expenses)} de dépenses`}
          tone={kpis.profit < 0 ? 'negative' : 'positive'}
        />
        <Kpi
          className="rise [animation-delay:180ms]"
          icon={Warehouse}
          label="Valeur du stock"
          value={money(inventoryValue)}
          hint={
            lowStock.length
              ? `${lowStock.length} produit${lowStock.length > 1 ? 's' : ''} en stock faible`
              : 'Stock au prix d’achat'
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="gap-4 lg:col-span-2">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="font-display text-navy">Évolution des ventes</CardTitle>
            <Tabs value={granularity} onValueChange={(v) => setGranularity(v as Granularity)}>
              <TabsList>
                <TabsTrigger value="jour">Jour</TabsTrigger>
                <TabsTrigger value="semaine">Semaine</TabsTrigger>
                <TabsTrigger value="mois">Mois</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            <RevenueChart buckets={buckets} />
          </CardContent>
        </Card>

        <ProfitBreakdown kpis={kpis} rangeLabel={rangeLabel} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="font-display text-navy">Produits les plus vendus</CardTitle>
          </CardHeader>
          <CardContent>
            {data.top.length === 0 ? (
              <Empty text="Aucune vente sur la période." />
            ) : (
              <ol className="space-y-3">
                {data.top.map((p, i) => {
                  const product = products.find((x) => x.id === p.id)
                  return (
                    <li key={p.id} className="flex items-center gap-3">
                      {product && <ProductVisual product={product} className="size-10 shrink-0 [&_span]:text-sm" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2 text-sm">
                          <span className="truncate font-medium">{p.name}</span>
                          <span className="shrink-0 font-semibold tabular">{formatNumber(p.quantity)}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                          <div
                            className={cn('h-full rounded-full', i === 0 ? 'bg-orange' : 'bg-navy/70')}
                            style={{ width: `${(p.quantity / data.top[0].quantity) * 100}%` }}
                          />
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="font-display text-navy">Encaissements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <PaymentSplit split={data.split} />
          </CardContent>
        </Card>

        <Card className="gap-4 md:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-navy">
              Alertes de stock
              {lowStock.length > 0 && (
                <Badge className="bg-orange/15 text-orange">{lowStock.length}</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <Empty text="Tous les produits sont au-dessus du stock minimum." />
            ) : (
              <ul className="divide-y">
                {lowStock.slice(0, 5).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                    <AlertTriangle
                      className={cn('size-4 shrink-0', p.stock === 0 ? 'text-destructive' : 'text-orange')}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                    <span
                      className={cn(
                        'shrink-0 text-xs font-semibold tabular',
                        p.stock === 0 ? 'text-destructive' : 'text-orange',
                      )}
                    >
                      {p.stock === 0 ? 'Rupture' : `${p.stock} / min ${p.minStock}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Historique des transactions */}
      <Card className="gap-4">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="font-display text-navy">
            Historique des transactions{' '}
            <span className="text-sm font-normal text-muted-foreground">({rangeLabel})</span>
          </CardTitle>
          <Tabs
            value={txFilter}
            onValueChange={(v) => {
              setTxFilter(v as TxFilter)
              setTxLimit(8)
            }}
          >
            <TabsList>
              <TabsTrigger value="toutes">Toutes</TabsTrigger>
              <TabsTrigger value="appareil">Cet appareil</TabsTrigger>
              <TabsTrigger value="remboursees">Remboursées</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <Empty
              text={
                txFilter === 'appareil'
                  ? 'Aucune vente enregistrée sur cet appareil pour cette période.'
                  : 'Aucune transaction sur la période.'
              }
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/app/caisse">Ouvrir la caisse</Link>
                </Button>
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reçu</TableHead>
                    <TableHead className="hidden sm:table-cell">Heure</TableHead>
                    <TableHead className="hidden md:table-cell">Articles</TableHead>
                    <TableHead>Paiement</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.slice(0, txLimit).map((s) => (
                    <TableRow key={s.id} className={cn(s.status === 'remboursee' && 'text-muted-foreground')}>
                      <TableCell>
                        <div className="flex items-center gap-2 font-medium">
                          {s.number}
                          {s.origin === 'local' && (
                            <HardDrive className="size-3.5 text-orange" aria-label="Enregistrée sur cet appareil" />
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground sm:hidden">
                          {formatTime(s.createdAt)}
                        </span>
                      </TableCell>
                      <TableCell className="hidden tabular sm:table-cell">
                        {range === 'jour'
                          ? formatTime(s.createdAt)
                          : new Date(s.createdAt).toLocaleString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                      </TableCell>
                      <TableCell className="hidden max-w-64 truncate md:table-cell">
                        {s.lines.map((l) => `${l.quantity}× ${l.name}`).join(', ')}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs">
                          {s.payments.map((p) => PAYMENT_LABELS[p.method]).join(' + ')}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={cn('font-semibold tabular', s.status === 'remboursee' && 'line-through')}>
                          {money(s.total)}
                        </span>
                        {s.status === 'remboursee' && (
                          <span className="block text-[11px] font-medium text-destructive">Remboursée</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="ghost" onClick={() => setOpenSale(s)}>
                          Reçu
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {transactions.length > txLimit && (
                <div className="mt-4 text-center">
                  <Button variant="outline" size="sm" onClick={() => setTxLimit((n) => n + 20)}>
                    Afficher plus ({transactions.length - txLimit} restantes)
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <ReceiptDialog
        sale={openSale}
        open={openSale !== null}
        onOpenChange={(o) => !o && setOpenSale(null)}
        allowRefund
      />
    </div>
  )
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  delta,
  featured,
  tone,
  className,
}: {
  icon: typeof Wallet
  label: string
  value: string
  hint?: string
  delta?: number | null
  featured?: boolean
  tone?: 'positive' | 'negative'
  className?: string
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border p-4 sm:p-5',
        featured ? 'grain border-navy bg-navy text-white' : 'bg-card',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <p className={cn('text-xs font-medium sm:text-sm', featured ? 'text-white/70' : 'text-muted-foreground')}>
          {label}
        </p>
        <Icon className={cn('size-4', featured ? 'text-orange' : 'text-muted-foreground')} />
      </div>
      <p
        className={cn(
          'mt-2 font-display text-lg font-extrabold tabular sm:text-2xl',
          !featured && 'text-navy',
          tone === 'negative' && 'text-destructive',
        )}
      >
        {value}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] sm:text-xs">
        {delta !== undefined && delta !== null && (
          <span
            className={cn(
              'inline-flex items-center font-semibold',
              delta >= 0 ? (featured ? 'text-[oklch(0.82_0.14_155)]' : 'text-success') : 'text-destructive',
              featured && delta < 0 && 'text-[oklch(0.8_0.12_27)]',
            )}
          >
            {delta >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(Math.round(delta * 100))} %
          </span>
        )}
        {hint && <span className={featured ? 'text-white/60' : 'text-muted-foreground'}>{hint}</span>}
      </div>
    </div>
  )
}

function ProfitBreakdown({
  kpis,
  rangeLabel,
}: {
  kpis: ReturnType<typeof computeKpis>
  rangeLabel: string
}) {
  const marginRate = kpis.revenue ? Math.round((kpis.grossMargin / kpis.revenue) * 100) : 0
  const rows = [
    { label: "Chiffre d'affaires HT", value: kpis.revenue, kind: 'base' as const },
    { label: 'Coût des marchandises vendues', value: -kpis.cogs, kind: 'minus' as const },
    { label: `Marge brute (${marginRate} %)`, value: kpis.grossMargin, kind: 'sub' as const },
    { label: 'Dépenses', value: -kpis.expenses, kind: 'minus' as const },
    { label: 'Bénéfice estimé', value: kpis.profit, kind: 'total' as const },
  ]
  const base = Math.max(1, kpis.revenue)
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle className="font-display text-navy">Du chiffre d’affaires au bénéfice</CardTitle>
        <p className="text-xs text-muted-foreground">
          Sur {rangeLabel}. Le chiffre d’affaires n’est pas le bénéfice : on retire le coût des produits vendus, puis les dépenses.
        </p>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.label}>
              <div
                className={cn(
                  'flex items-baseline justify-between gap-3 text-sm',
                  r.kind === 'total' && 'border-t pt-3 font-bold text-navy',
                  r.kind === 'sub' && 'font-semibold',
                )}
              >
                <span>
                  {r.kind === 'minus' && <span className="mr-1 text-muted-foreground">−</span>}
                  {r.label}
                </span>
                <span
                  className={cn(
                    'tabular',
                    r.kind === 'minus' && 'text-muted-foreground',
                    r.kind === 'total' && r.value < 0 && 'text-destructive',
                  )}
                >
                  {money(Math.abs(r.value))}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full',
                    r.kind === 'base' && 'bg-navy',
                    r.kind === 'minus' && 'bg-muted-foreground/40',
                    r.kind === 'sub' && 'bg-navy/60',
                    r.kind === 'total' && (r.value < 0 ? 'bg-destructive' : 'bg-orange'),
                  )}
                  style={{ width: `${Math.min(100, (Math.abs(r.value) / base) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function PaymentSplit({ split }: { split: Record<PaymentMethod, number> }) {
  const entries = (Object.keys(split) as PaymentMethod[]).map((m) => ({
    method: m,
    amount: Math.max(0, split[m]),
  }))
  const total = entries.reduce((a, e) => a + e.amount, 0)
  if (total === 0) return <Empty text="Aucun encaissement sur la période." />
  return (
    <>
      <div className="flex h-3 overflow-hidden rounded-full">
        {entries.map((e) => (
          <div
            key={e.method}
            className={PAYMENT_TONES[e.method]}
            style={{ width: `${(e.amount / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="space-y-3">
        {entries.map((e) => {
          const Icon = PAYMENT_ICONS[e.method]
          return (
            <li key={e.method} className="flex items-center gap-3 text-sm">
              <span className={cn('flex size-8 items-center justify-center rounded-lg text-white', PAYMENT_TONES[e.method])}>
                <Icon className="size-4" />
              </span>
              <span className="flex-1 font-medium">{PAYMENT_LABELS[e.method]}</span>
              <span className="text-xs text-muted-foreground tabular">
                {Math.round((e.amount / total) * 100)} %
              </span>
              <span className="w-28 text-right font-semibold tabular">{money(e.amount)}</span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Empty({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-8 text-center">
      <p className="max-w-64 text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  )
}
