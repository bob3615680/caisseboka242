import { createFileRoute } from '@tanstack/react-router'
import { MapPin, Plus, Search, Users } from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { CustomerEditor } from '@/components/app/customer-editor'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { SHOP } from '@/lib/fixtures'
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import { filterCustomers } from '@/lib/commerce-filters'
import { deleteCustomer, useCaisse } from '@/lib/store'
import type { Customer } from '@/lib/types'

export const Route = createFileRoute('/app/clients')({
  head: () => ({ meta: [{ title: 'Clients — CAISSEBOKA242' }] }),
  component: ClientsPage,
})

const money = (amount: number) => formatMoney(amount, SHOP.currency)

function ClientsPage() {
  const { sales, customers } = useCaisse()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Customer | null>(null)
  const clients = useMemo(() => filterCustomers(customers, query), [customers, query])

  const summaries = useMemo(() => {
    const salesByCustomer = new Map<string, { orderCount: number; total: number; latestSale: string | null }>()
    for (const sale of sales) {
      if (!sale.customerId || sale.status !== 'payee') continue
      const summary = salesByCustomer.get(sale.customerId) ?? {
        orderCount: 0,
        total: 0,
        latestSale: null,
      }
      summary.orderCount += 1
      summary.total += sale.total
      if (!summary.latestSale || sale.createdAt > summary.latestSale) summary.latestSale = sale.createdAt
      salesByCustomer.set(sale.customerId, summary)
    }
    return salesByCustomer
  }, [sales])

  const customersWithBalance = customers.filter((customer) => customer.balance > 0).length
  const outstandingBalance = customers.reduce((total, customer) => total + customer.balance, 0)

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Clients" subtitle="Coordonnées, achats et soldes de vos clients."
        actions={<Button onClick={() => { setDeleting(null); setEditing('new') }}><Plus /> Ajouter un client</Button>} />
      {editing && <CustomerEditor key={editing === 'new' ? 'new' : editing.id} customer={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <section aria-label="Confirmer la suppression" className="space-y-3 rounded-xl border border-destructive/40 bg-card p-4">
          <h2 className="font-bold">Supprimer « {deleting.name} » ?</h2>
          <p className="text-sm text-muted-foreground">Le client sera retiré de la liste. Les ventes passées seront conservées.</p>
          <div className="flex gap-2">
            <Button variant="destructive" onClick={() => { deleteCustomer(deleting.id); setDeleting(null) }}>Supprimer</Button>
            <Button variant="outline" onClick={() => setDeleting(null)}>Annuler</Button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <SummaryCard label="Clients enregistrés" value={formatNumber(customers.length)} />
        <SummaryCard label="Avec un solde" value={formatNumber(customersWithBalance)} tone="warning" />
        <SummaryCard label="Total des soldes" value={money(outstandingBalance)} />
      </div>

      <section className="space-y-4">
        <div className="relative max-w-xl">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Rechercher un client"
            className="bg-card pl-9"
            placeholder="Nom, téléphone, adresse ou note"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </div>

        <p aria-live="polite" className="text-sm text-muted-foreground">
          {formatNumber(clients.length)} client{clients.length === 1 ? '' : 's'}
        </p>

        {clients.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-4 py-12 text-center">
            <Users className="size-8 text-muted-foreground/60" />
            <h2 className="mt-3 font-semibold text-navy">Aucun client trouvé</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Essayez un autre nom, numéro de téléphone ou terme de recherche.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {clients.map((customer) => {
              const summary = summaries.get(customer.id)
              return (
                <Card key={customer.id} className="gap-4">
                  <CardHeader className="flex-row items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="truncate font-display text-navy">{customer.name}</CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">{customer.phone}</p>
                    </div>
                    {customer.balance > 0 && (
                      <Badge variant="outline" className="shrink-0 border-orange/40 text-orange">
                        Solde
                      </Badge>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0" />
                      {customer.address || 'Adresse non renseignée'}
                    </p>
                    {customer.notes && <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm">{customer.notes}</p>}
                    <div className="grid grid-cols-2 gap-3 border-t pt-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Achats réglés</p>
                        <p className="mt-1 font-semibold tabular">{money(summary?.total ?? 0)}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatNumber(summary?.orderCount ?? 0)} vente
                          {summary?.orderCount === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Solde client</p>
                        <p className="mt-1 font-semibold tabular">{money(customer.balance)}</p>
                        {summary?.latestSale && (
                          <p className="text-xs text-muted-foreground">
                            Dernier achat {formatDateTime(summary.latestSale)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => { setDeleting(null); setEditing(customer) }}>Modifier</Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { setEditing(null); setDeleting(customer) }}>Supprimer</Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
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
