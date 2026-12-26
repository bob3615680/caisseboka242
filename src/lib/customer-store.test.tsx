import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { deleteCustomer, saveCustomer, useCaisse } from './store'

describe('customer management', () => {
  it('adds, edits and removes a customer while retaining the historical record', () => {
    const { result } = renderHook(() => useCaisse())
    const input = { name: ' Test client ', phone: '123', address: 'Brazzaville', balance: 0, notes: '' }
    act(() => { expect(saveCustomer(input)).toBeNull() })
    const customer = result.current.customers.find((item) => item.name === 'Test client')!
    expect(customer).toBeDefined()
    act(() => { expect(saveCustomer({ ...input, name: 'Updated client' }, customer.id)).toBeNull() })
    expect(result.current.customers.find((item) => item.id === customer.id)?.name).toBe('Updated client')
    act(() => { deleteCustomer(customer.id) })
    expect(result.current.customers.some((item) => item.id === customer.id)).toBe(false)
    expect(result.current.customerHistory.find((item) => item.id === customer.id)?.name).toBe('Updated client')
  })

  it('rejects an empty name and a negative balance', () => {
    const input = { name: '', phone: '', address: '', balance: 0 }
    expect(saveCustomer(input)).toBeTruthy()
    expect(saveCustomer({ ...input, name: 'Client', balance: -1 })).toBeTruthy()
  })
})
