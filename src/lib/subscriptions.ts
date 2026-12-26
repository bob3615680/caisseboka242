export const FREE_TRIAL_DAYS = 7
export const MONTHLY_SUBSCRIPTION_XOF = 5000
export const SUBSCRIPTION_PERIOD_DAYS = 30
export const SUBSCRIPTION_CURRENCY = 'XOF' as const

export interface Subscription {
  trial_ends_at: string
  paid_until: string | null
}

function isFutureDate(value: string | null, now: number) {
  if (!value) return false
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) && timestamp > now
}

export function subscriptionHasAccess(subscription: Subscription, now = Date.now()) {
  return isFutureDate(subscription.trial_ends_at, now) || isFutureDate(subscription.paid_until, now)
}

export function subscriptionIsInTrial(subscription: Subscription, now = Date.now()) {
  return isFutureDate(subscription.trial_ends_at, now) && !isFutureDate(subscription.paid_until, now)
}

export function subscriptionIsPaidActive(subscription: Subscription, now = Date.now()) {
  return isFutureDate(subscription.paid_until, now)
}

export function formatSubscriptionDate(value: string | null) {
  if (!value) return null
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return null
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(timestamp),
  )
}
