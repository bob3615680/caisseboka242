import { createFileRoute } from '@tanstack/react-router'
import { ReceiptText, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RANGES, rangeStart, type RangeId } from '@/lib/analytics'
import { EXPENSE_LABELS, SHOP } from '@/lib/fixtures'
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import { expenseTotals, filterExpenses, type ExpenseCategoryFilter } from '@/lib/finance'
import { useCaisse } from '@/lib/store'
import type { ExpenseCategory } from '@/lib/types'

export const Route = createFileRoute('/app/depenses')({
  head: () => ({ meta: [{ title: 'Dépenses — CAISSEBOKA242' }] }),
  component: ExpensesPage,
})

const money = (amount: number) => formatMoney(amount, SHOP.currency)
const categories = Object.entries(EXPENSE_LABELS) as [ExpenseCategory, string][]

function isExpenseCategory(value: string): value is ExpenseCategoryFilter {
  return value === 'all' || categories.some(([category]) => category === value)
}

function ExpensesPage() {
  const { expenses } = useCaisse()
  const [range, setRange] = useState<RangeId>('30j')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ExpenseCategoryFilter>('all')
  const from = useMemo(() => rangeStart(range), [range])
  const periodExpenses = useMemo(
    () => expenses.filter((expense) => expense.date >= from.toISOString()),
    [expenses, from],
  )
  const visibleExpenses = useMemo(
    () => filterExpenses(expenses, query, category, from),
    [expenses, query, category, from],
  )
  const total = periodExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const totalsByCategory = expenseTotals(periodExpenses)

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Dépenses" subtitle="Suivez les frais de fonctionnement enregistrés pour votre commerce." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-navy">Période</p>
          <p className="text-xs text-muted-foreground">
            Depuis le {from.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={range === item.id}
              onClick={() => setRange(item.id)}
              className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                range === item.id
                  ? 'border-navy bg-navy text-white'
                  : 'bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryCard label="Total des dépenses" value={money(total)} featured />
        <SummaryCard label="Dépenses enregistrées" value={formatNumber(periodExpenses.length)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-5 lg:col-span-1">
          <h2 className="font-display text-lg font-bold text-navy">Par catégorie</h2>
          {totalsByCategory.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune dépense sur cette période.</p>
          ) : (
            <ul className="space-y-3">
              {totalsByCategory.map((item) => {
                const share = total ? (item.amount / total) * 100 : 0
                return (
                  <li key={item.category}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{item.label}</span>
                      <span className="font-semibold tabular">{money(item.amount)}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-orange" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-navy">Historique des dépenses</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                aria-label="Rechercher une dépense"
                className="pl-9"
                placeholder="Libellé ou catégorie"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
              />
            </div>
            <Select
              value={category}
              onValueChange={(value) => {
                if (isExpenseCategory(value)) setCategory(value)
              }}
            >
              <SelectTrigger aria-label="Filtrer par catégorie de dépense" className="w-full">
                <SelectValue placeholder="Toutes les catégories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les catégories</SelectItem>
                {categories.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {formatNumber(visibleExpenses.length)} dépense
            {visibleExpenses.length === 1 ? '' : 's'}
          </p>
          {visibleExpenses.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed px-4 py-10 text-center">
              <ReceiptText className="size-8 text-muted-foreground/60" />
              <h3 className="mt-3 font-semibold text-navy">Aucune dépense trouvée</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Modifiez la période, la recherche ou le filtre de catégorie.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Dépense</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleExpenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell>{formatDateTime(expense.date)}</TableCell>
                    <TableCell className="font-medium">{expense.label}</TableCell>
                    <TableCell>{EXPENSE_LABELS[expense.category]}</TableCell>
                    <TableCell className="text-right font-semibold tabular">{money(expense.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      </div>
    </div>
  )
}

function SummaryCard({ label, value, featured = false }: { label: string; value: string; featured?: boolean }) {
  return (
    <Card className={featured ? 'border-orange/30 bg-orange/5' : undefined}>
      <CardContent>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-extrabold text-navy tabular">{value}</p>
      </CardContent>
    </Card>
  )
}
