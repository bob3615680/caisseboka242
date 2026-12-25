export const FREE_TRIAL_DAYS = 7
export const MONTHLY_SUBSCRIPTION_XOF = 5000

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
