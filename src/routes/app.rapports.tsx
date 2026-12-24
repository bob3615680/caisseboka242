import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { RevenueChart } from '@/components/app/revenue-chart'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  PAYMENT_LABELS,
  RANGES,
  computeKpis,
  inPeriod,
  paymentSplit,
  rangeStart,
  salesBuckets,
  topProducts,
  type Granularity,
  type RangeId,
} from '@/lib/analytics'
import { EXPENSE_LABELS, SHOP } from '@/lib/fixtures'
import { formatMoney, formatNumber } from '@/lib/format'
import { expenseTotals } from '@/lib/finance'
import { useCaisse } from '@/lib/store'

export const Route = createFileRoute('/app/rapports')({
  head: () => ({ meta: [{ title: 'Rapports — CAISSEBOKA242' }] }),
  component: ReportsPage,
})

const money = (amount: number) => formatMoney(amount, SHOP.currency)
const paymentMethods = [
  { method: 'especes', label: PAYMENT_LABELS.especes },
  { method: 'mobile_money', label: PAYMENT_LABELS.mobile_money },
  { method: 'carte', label: PAYMENT_LABELS.carte },
] as const

function ReportsPage() {
  const { sales, expenses } = useCaisse()
  const [range, setRange] = useState<RangeId>('30j')
  const [granularity, setGranularity] = useState<Granularity>('semaine')
  const from = useMemo(() => rangeStart(range), [range])

  const report = useMemo(() => {
    const periodSales = inPeriod(sales, from)
    const periodExpenses = inPeriod(expenses, from)
    return {
      kpis: computeKpis(periodSales, periodExpenses),
      products: topProducts(periodSales, 5),
      paymentTotals: paymentSplit(periodSales),
      expensesByCategory: expenseTotals(periodExpenses),
    }
  }, [sales, expenses, from])
  const buckets = useMemo(() => salesBuckets(sales, granularity), [sales, granularity])

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Rapports" subtitle="Indicateurs de ventes, marges et dépenses pour votre commerce." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">Période du rapport</p>
        <Tabs value={range} onValueChange={(value) => setRange(value as RangeId)}>
          <TabsList>
            {RANGES.map((item) => (
              <TabsTrigger key={item.id} value={item.id}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Chiffre d’affaires HT" value={money(report.kpis.revenue)} featured />
        <KpiCard label="Ventes réglées" value={formatNumber(report.kpis.orders)} />
        <KpiCard label="Marge brute estimée" value={money(report.kpis.grossMargin)} />
        <KpiCard label="Bénéfice estimé" value={money(report.kpis.profit)} negative={report.kpis.profit < 0} />
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="font-display text-navy">Évolution des ventes</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Chiffre d’affaires HT et nombre de ventes.</p>
          </div>
          <Tabs value={granularity} onValueChange={(value) => setGranularity(value as Granularity)}>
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

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-navy">Produits les plus vendus</CardTitle>
          </CardHeader>
          <CardContent>
            {report.products.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune vente réglée sur cette période.</p>
            ) : (
              <ol className="space-y-4">
                {report.products.map((product, index) => (
                  <li key={product.id} className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-navy">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{product.name}</span>
                    <span className="text-right text-sm tabular">
                      <span className="block font-semibold">{formatNumber(product.quantity)}</span>
                      <span className="text-xs text-muted-foreground">{money(product.revenue)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-navy">Dépenses par catégorie</CardTitle>
          </CardHeader>
          <CardContent>
            {report.expensesByCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune dépense enregistrée sur cette période.</p>
            ) : (
              <ul className="space-y-4">
                {report.expensesByCategory.map(({ category, amount }) => (
                  <li key={category} className="flex items-center justify-between gap-3 text-sm">
                    <span>{EXPENSE_LABELS[category]}</span>
                    <span className="font-semibold tabular">{money(amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-navy">Répartition des paiements</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {paymentMethods.map(({ method, label }) => (
            <div key={method} className="rounded-lg bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 font-semibold text-navy tabular">{money(report.paymentTotals[method])}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function KpiCard({
  label,
  value,
  featured = false,
  negative = false,
}: {
  label: string
  value: string
  featured?: boolean
  negative?: boolean
}) {
  return (
    <Card className={featured ? 'border-orange/30 bg-orange/5' : undefined}>
      <CardContent>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className={`mt-2 text-xl font-extrabold tabular sm:text-2xl ${negative ? 'text-destructive' : 'text-navy'}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  )
}
