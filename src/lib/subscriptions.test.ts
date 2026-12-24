import { describe, expect, it } from 'vitest'

import { subscriptionHasAccess, subscriptionIsInTrial } from './subscriptions'

const now = Date.parse('2026-12-24T00:00:00.000Z')

describe('subscription access', () => {
  it('allows access during the free trial', () => {
    const subscription = {
      trial_ends_at: '2026-12-31T00:00:00.000Z',
      paid_until: null,
    }

    expect(subscriptionHasAccess(subscription, now)).toBe(true)
    expect(subscriptionIsInTrial(subscription, now)).toBe(true)
  })

  it('keeps paid accounts active after the trial ends', () => {
    const subscription = {
      trial_ends_at: '2026-12-01T00:00:00.000Z',
      paid_until: '2027-01-24T00:00:00.000Z',
    }

    expect(subscriptionHasAccess(subscription, now)).toBe(true)
    expect(subscriptionIsInTrial(subscription, now)).toBe(false)
  })

  it('denies access when both trial and subscription have expired', () => {
    const subscription = {
      trial_ends_at: '2026-12-01T00:00:00.000Z',
      paid_until: '2026-12-23T23:59:59.000Z',
    }

    expect(subscriptionHasAccess(subscription, now)).toBe(false)
    expect(subscriptionIsInTrial(subscription, now)).toBe(false)
  })
})
