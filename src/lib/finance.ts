import { EXPENSE_LABELS } from './fixtures'
import type { Expense, ExpenseCategory } from './types'

export type ExpenseCategoryFilter = ExpenseCategory | 'all'

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr-FR')
}

export function filterExpenses(expenses: Expense[], query: string, category: ExpenseCategoryFilter, from: Date) {
  const normalizedQuery = normalize(query.trim())
  const fromDate = from.toISOString()

  return expenses.filter((expense) => {
    if (expense.date < fromDate) return false
    if (category !== 'all' && expense.category !== category) return false
    if (!normalizedQuery) return true
    return [expense.label, EXPENSE_LABELS[expense.category]].some((value) => normalize(value).includes(normalizedQuery))
  })
}

export function expenseTotals(expenses: Expense[]) {
  const totals = new Map<ExpenseCategory, number>()
  for (const expense of expenses) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount)
  }
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, label: EXPENSE_LABELS[category], amount }))
    .sort((a, b) => b.amount - a.amount)
}
