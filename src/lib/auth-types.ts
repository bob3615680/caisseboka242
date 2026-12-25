import type { Subscription } from './subscriptions'

export interface Account {
  id: string
  phone: string
  subscription: Subscription
}

export type AuthResult = { ok: true; account: Account } | { ok: false; error: string }
