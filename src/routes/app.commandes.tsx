import { Link, createFileRoute } from '@tanstack/react-router'
import { ClipboardList, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SHOP } from '@/lib/fixtures'
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import { filterSales, type SaleStatusFilter } from '@/lib/commerce-filters'
import { useCaisse } from '@/lib/store'

export const Route = createFileRoute('/app/commandes')({
  head: () => ({ meta: [{ title: 'Commandes — CAISSEBOKA242' }] }),
  component: OrdersPage,
})

const money = (amount: number) => formatMoney(amount, SHOP.currency)
const paymentLabels = {
  especes: 'Espèces',
  mobile_money: 'Mobile Money',
  carte: 'Carte',
} as const

const STATUS_FILTERS: { value: SaleStatusFilter; label: string }[] = [
  { value: 'all', label: 'Tous les statuts' },
  { value: 'paid', label: 'Payées' },
  { value: 'refunded', label: 'Remboursées' },
]

function isSaleStatusFilter(value: string): value is SaleStatusFilter {
  return STATUS_FILTERS.some((item) => item.value === value)
}

function OrdersPage() {
  const { sales, customerHistory } = useCaisse()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<SaleStatusFilter>('all')
  const orders = useMemo(() => filterSales(sales, customerHistory, query, status), [sales, customerHistory, query, status])
  const paidSales = sales.filter((sale) => sale.status === 'payee')
  const refundedCount = sales.length - paidSales.length
  const collected = paidSales.reduce((total, sale) => total + sale.total, 0)

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Commandes" subtitle="Historique des ventes enregistrées à la caisse et de leurs paiements." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <SummaryCard label="Ventes enregistrées" value={formatNumber(sales.length)} />
        <SummaryCard label="Montant encaissé" value={money(collected)} />
        <SummaryCard label="Remboursements" value={formatNumber(refundedCount)} tone="warning" />
      </div>

      <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(16rem,1fr)_minmax(12rem,0.55fr)]">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Rechercher une vente"
              className="pl-9"
              placeholder="N° de ticket, client ou produit"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </div>
          <Select
            value={status}
            onValueChange={(value) => {
              if (isSaleStatusFilter(value)) setStatus(value)
            }}
          >
            <SelectTrigger aria-label="Filtrer par statut" className="w-full">
              <SelectValue placeholder="Tous les statuts" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <p aria-live="polite" className="text-sm text-muted-foreground">
          {formatNumber(orders.length)} vente{orders.length === 1 ? '' : 's'}
        </p>

        {orders.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed px-4 py-12 text-center">
            <ClipboardList className="size-8 text-muted-foreground/60" />
            <h2 className="mt-3 font-semibold text-navy">Aucune vente trouvée</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Modifiez votre recherche ou vos filtres pour afficher les ventes.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket / date</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Articles</TableHead>
                <TableHead>Paiement</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((sale) => {
                const customer = customerHistory.find((item) => item.id === sale.customerId)
                return (
                  <TableRow key={sale.id}>
                    <TableCell>
                      <p className="font-semibold text-foreground">{sale.number}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(sale.createdAt)}</p>
                    </TableCell>
                    <TableCell>{customer?.name ?? 'Client comptoir'}</TableCell>
                    <TableCell className="max-w-64 whitespace-normal">
                      {sale.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}
                    </TableCell>
                    <TableCell>
                      {sale.payments
                        .map((payment) =>
                          payment.detail
                            ? `${paymentLabels[payment.method]} (${payment.detail})`
                            : paymentLabels[payment.method],
                        )
                        .join(', ')}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular">{money(sale.total)}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={sale.status === 'remboursee' ? 'text-destructive' : 'border-success/30 text-success'}
                      >
                        {sale.status === 'remboursee' ? 'Remboursée' : 'Payée'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </section>

      <div className="flex justify-end">
        <Button asChild className="bg-orange text-navy hover:bg-orange/90">
          <Link to="/app/caisse">Nouvelle vente</Link>
        </Button>
      </div>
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
  tone?: 'default' | 'warning'
}) {
  return (
    <Card className="gap-2 py-4">
      <CardContent>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className={`mt-1 text-2xl font-extrabold tabular ${tone === 'warning' ? 'text-orange' : 'text-navy'}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  )
}
