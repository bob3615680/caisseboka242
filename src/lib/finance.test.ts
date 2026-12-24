import { describe, expect, it } from 'vitest'

import { EXPENSE_LABELS } from './fixtures'
import { expenseTotals, filterExpenses } from './finance'
import type { Expense } from './types'

const expenses: Expense[] = [
  {
    id: 'rent',
    date: '2026-12-01T09:00:00.000Z',
    category: 'loyer',
    label: 'Loyer de la boutique',
    amount: 150_000,
  },
  {
    id: 'transport',
    date: '2026-12-22T09:00:00.000Z',
    category: 'transport',
    label: 'Transport marchandises',
    amount: 5_000,
  },
  {
    id: 'electricity',
    date: '2026-12-10T09:00:00.000Z',
    category: 'electricite',
    label: 'Facture électricité',
    amount: 25_000,
  },
  {
    id: 'old',
    date: '2026-11-10T09:00:00.000Z',
    category: 'loyer',
    label: 'Loyer ancien',
    amount: 100_000,
  },
]

describe('expense reporting', () => {
  it('filters expenses by date, category, and accent-insensitive search', () => {
    expect(
      filterExpenses(expenses, 'electricite', 'all', new Date('2026-12-01T00:00:00.000Z')).map((expense) => expense.id),
    ).toEqual(['electricity'])
    expect(
      filterExpenses(expenses, 'transport', 'transport', new Date('2026-12-01T00:00:00.000Z')).map(
        (expense) => expense.id,
      ),
    ).toEqual(['transport'])
    expect(
      filterExpenses(expenses, '', 'loyer', new Date('2026-12-01T00:00:00.000Z')).map((expense) => expense.id),
    ).toEqual(['rent'])
    expect(EXPENSE_LABELS.loyer).toBe('Loyer')
  })

  it('sums categories and sorts them from largest to smallest', () => {
    expect(expenseTotals(expenses)).toEqual([
      { category: 'loyer', label: 'Loyer', amount: 250_000 },
      { category: 'electricite', label: 'Électricité', amount: 25_000 },
      { category: 'transport', label: 'Transport', amount: 5_000 },
    ])
  })
})
