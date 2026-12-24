import { useEffect, useState } from 'react'

import { supabase } from './supabase'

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

interface SubscriptionResult {
  userId: string
  revision: number
  subscription: Subscription | null
  error: string | null
}

export function useSubscription(userId: string | null) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<SubscriptionResult | null>(null)
  const currentResult = result?.userId === userId && result.revision === revision ? result : null

  useEffect(() => {
    if (!userId || !supabase) return

    let active = true
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('subscriptions')
          .select('trial_ends_at,paid_until')
          .eq('user_id', userId)
          .maybeSingle()
        if (!active) return
        if (error) {
          setResult({ userId, revision, subscription: null, error: error.message })
          return
        }
        if (!data) {
          setResult({
            userId,
            revision,
            subscription: null,
            error: 'Aucun abonnement trouvé. La configuration de la base de données est incomplète.',
          })
          return
        }
        setResult({
          userId,
          revision,
          subscription: data,
          error: null,
        })
      } catch (error: unknown) {
        if (!active) return
        setResult({
          userId,
          revision,
          subscription: null,
          error: error instanceof Error ? error.message : 'Impossible de vérifier votre abonnement.',
        })
      }
    })()

    return () => {
      active = false
    }
  }, [userId, revision])

  return {
    loading: Boolean(userId && !currentResult),
    subscription: currentResult?.subscription ?? null,
    error: currentResult?.error ?? null,
    refresh: () => setRevision((current) => current + 1),
  }
}
