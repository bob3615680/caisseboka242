// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('../db/index.ts', () => ({
  db: {},
}))
vi.mock('./firebase-admin.ts', () => ({
  adminAuth: { verifyIdToken: vi.fn() },
}))

import { createManagedUser, deleteManagedUser, updateManagedUser } from './auth.server.ts'
import type { Account } from './auth-types.ts'

const cashierActor: Account = {
  id: '00000000-0000-4000-8000-000000000002',
  shopId: '00000000-0000-4000-8000-000000000001',
  name: 'Caisse 2',
  phone: '+242061112233',
  role: 'cashier',
  subscription: {
    trial_ends_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    paid_until: null,
  },
}

const managerActor: Account = {
  ...cashierActor,
  id: '00000000-0000-4000-8000-000000000003',
  role: 'manager',
}

describe('managed registers role guards', () => {
  it('blocks cashiers from creating, editing, or deleting registers', async () => {
    expect(
      (
        await createManagedUser(cashierActor, {
          name: 'Caisse 3',
          phone: '+242069998877',
          password: 'password123',
          role: 'cashier',
        })
      ).ok,
    ).toBe(false)
    expect((await updateManagedUser(cashierActor, 'some-id', { name: 'X' })).ok).toBe(false)
    expect((await deleteManagedUser(cashierActor, 'some-id')).ok).toBe(false)
  })

  it('blocks managers from creating owner registers and blocks self-deletion', async () => {
    expect(
      (
        await createManagedUser(managerActor, {
          name: 'Principale 2',
          phone: '+242069998800',
          password: 'password123',
          role: 'owner',
        })
      ).ok,
    ).toBe(false)
    expect((await deleteManagedUser(managerActor, managerActor.id)).ok).toBe(false)
  })
})
