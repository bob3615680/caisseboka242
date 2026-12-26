import type { Subscription } from './subscriptions'

export type UserRole = 'owner' | 'manager' | 'cashier'

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Propriétaire',
  manager: 'Gérant',
  cashier: 'Caissier',
}

export interface Account {
  id: string
  name?: string
  phone: string
  role?: UserRole
  subscription: Subscription
}

export interface ManagedUser {
  id: string
  name: string
  phone: string
  role: UserRole
  active: boolean
  created_at: string
}

export type AuthResult = { ok: true; account: Account } | { ok: false; error: string }
