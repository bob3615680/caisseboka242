import { randomUUID } from 'node:crypto'

import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader, getRequestUrl } from '@tanstack/react-start/server'
import { z } from 'zod'

import type { Account } from './auth-types'
import {
  extendSubscriptionById,
  getCheckoutRecord,
  listCheckoutRecordsByUser,
  markCheckoutStatus,
  readAccount,
  saveCheckoutRecord,
  verifySameOrigin,
} from './auth.server'
import {
  cancelSasPayCheckoutSession,
  checkSasPayRates,
  confirmSasPayPaymentOtp,
  createSasPayCheckoutSession,
  formatAmountDecimal,
  getSasPayCheckoutStatus,
  getSasPayConfig,
  initiateSasPaySoftpay,
  isExpectedAmountAndCurrency,
  isPaymentSuccessStatus,
  isTerminalFailureStatus,
  listSasPayCountries,
  normalizeBaseUrl,
  retrySasPayPayment,
  toDecimalString,
  validateSasPayPhone,
  verifySasPayPayment,
  type SasPayCountry,
  type SasPayEnvironment,
} from './saspay.server'
import { MONTHLY_SUBSCRIPTION_XOF, SUBSCRIPTION_CURRENCY, SUBSCRIPTION_PERIOD_DAYS } from './subscriptions'

export interface BillingStatus {
  configured: boolean
  env: SasPayEnvironment | null
  amount: number
  currency: typeof SUBSCRIPTION_CURRENCY
  periodDays: number
}

export type CheckoutStartResult =
  | { ok: true; kind: 'checkout' | 'softpay'; checkoutUrl: string; sessionId: string; instructions?: string }
  | { ok: false; error: string; notConfigured?: boolean; retryAfterSeconds?: number }

export type PaymentVerifyResult =
  | { ok: true; status: 'paid' | 'pending' | 'failed' | 'cancelled'; account: Account }
  | { ok: false; error: string; retryAfterSeconds?: number }

export type CheckoutCancelResult = { ok: true } | { ok: false; error: string }

export interface SubscriptionPaymentItem {
  id: string
  kind: 'checkout' | 'softpay'
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED'
  amount: string
  charged: string | null
  netAmount: string | null
  currency: string
  paymentId: string | null
  createdAt: string
}

const startCheckoutSchema = z.object({
  customerEmail: z.string().trim().email('Saisissez une adresse e-mail valide.').max(160),
  customerName: z.string().trim().min(2, 'Saisissez votre nom complet ou celui de la boutique.').max(120),
  returnPath: z.enum(['/app', '/app/abonnement', '/app/parametres']).optional(),
  idempotencyKey: z.string().uuid().optional(),
})

const startSoftpaySchema = z.object({
  customerEmail: z.string().trim().email('Saisissez une adresse e-mail valide.').max(160),
  customerName: z.string().trim().min(2, 'Saisissez votre nom complet.').max(120),
  customerPhone: z.string().trim().min(7, 'Saisissez un numéro Mobile Money valide.').max(30),
  country: z.string().trim().regex(/^[A-Z]{2}$/),
  network: z.string().trim().regex(/^[a-z0-9_]{2,40}$/),
  otp: z.string().trim().max(12).optional(),
  idempotencyKey: z.string().uuid().optional(),
})

const sessionIdSchema = z.object({
  sessionId: z.string().trim().regex(/^[A-Za-z0-9_-]{8,120}$/),
})

const confirmOtpSchema = z.object({
  sessionId: z.string().trim().regex(/^[A-Za-z0-9_-]{8,120}$/),
  otp: z.string().trim().min(3).max(12),
})

const retryPaymentSchema = z.object({
  sessionId: z.string().trim().regex(/^[A-Za-z0-9_-]{8,120}$/),
  idempotencyKey: z.string().uuid().optional(),
})

function buildReturnUrl(returnPath: '/app' | '/app/abonnement' | '/app/parametres'): string {
  const configuredBase = process.env.APP_URL?.trim()
  if (configuredBase) {
    const normalized = normalizeBaseUrl(configuredBase)
    if (normalized) return `${normalized}${returnPath}`
  }
  const reqUrl = getRequestUrl()
  const proto = getRequestHeader('x-forwarded-proto')?.split(',')[0]?.trim() || reqUrl.protocol.replace(':', '')
  const host = getRequestHeader('x-forwarded-host')?.split(',')[0]?.trim() || getRequestHeader('host') || reqUrl.host
  return `${proto}://${host}${returnPath}`
}

function splitName(fullName: string): { first_name: string; last_name: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  const first_name = parts[0] ?? fullName.trim()
  const last_name = parts.length > 1 ? parts.slice(1).join(' ') : first_name
  return { first_name, last_name }
}

export const getBillingStatus = createServerFn({ method: 'GET' }).handler((): BillingStatus => {
  const config = getSasPayConfig()
  return {
    configured: config !== null,
    env: config?.env ?? null,
    amount: MONTHLY_SUBSCRIPTION_XOF,
    currency: SUBSCRIPTION_CURRENCY,
    periodDays: SUBSCRIPTION_PERIOD_DAYS,
  }
})

/** Loads available Mobile Money countries and networks from GET /pricing/my-rates/. */
export const listPaymentCountries = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ ok: true; countries: SasPayCountry[] } | { ok: false; error: string }> => {
    try {
      const result = await listSasPayCountries()
      if (!result.ok) return { ok: false, error: result.error }
      return { ok: true, countries: result.countries }
    } catch {
      return { ok: false, error: 'Impossible de charger la liste des réseaux Mobile Money.' }
    }
  },
)

/** Returns only the authenticated merchant's SasPay payment and renewal attempts. */
export const listSubscriptionPayments = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ ok: true; payments: SubscriptionPaymentItem[] } | { ok: false; error: string }> => {
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour consulter vos paiements.' }
    const records = await listCheckoutRecordsByUser(account.id)
    const payments: SubscriptionPaymentItem[] = records.map((record) => ({
      id: record.sessionId,
      kind: record.kind ?? 'checkout',
      status: record.status,
      amount: record.amount,
      charged: record.charged ?? null,
      netAmount: record.netAmount ?? null,
      currency: record.currency,
      paymentId: record.paymentId ?? null,
      createdAt: record.createdAt,
    }))
    return { ok: true, payments }
  },
)

/** Authenticated diagnostic check against GET /pricing/my-rates/ per SasPay skill. */
export const checkBillingConnection = createServerFn({ method: 'GET' }).handler(async () => {
  const account = await readAccount()
  if (!account) return { ok: false as const, error: 'Connectez-vous pour vérifier la connexion SasPay.' }
  return checkSasPayRates()
})

export const startSubscriptionCheckout = createServerFn({ method: 'POST' })
  .validator(startCheckoutSchema)
  .handler(async ({ data }): Promise<CheckoutStartResult> => {
    if (!verifySameOrigin()) {
      return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    }

    const account = await readAccount()
    if (!account) {
      return { ok: false, error: 'Connectez-vous pour régler votre abonnement.' }
    }

    if (!getSasPayConfig()) {
      return {
        ok: false,
        notConfigured: true,
        error: 'Le paiement en ligne SasPay n’est pas encore configuré sur ce serveur.',
      }
    }

    const amount = formatAmountDecimal(MONTHLY_SUBSCRIPTION_XOF)
    const returnUrl = buildReturnUrl(data.returnPath ?? '/app/parametres')

    try {
      const result = await createSasPayCheckoutSession({
        amount,
        currency: SUBSCRIPTION_CURRENCY,
        description: `Abonnement mensuel CAISSEBOKA242 (${SUBSCRIPTION_PERIOD_DAYS} jours)`,
        customerPhone: account.phone,
        customerEmail: data.customerEmail,
        customerName: data.customerName,
        returnUrl,
        idempotencyKey: data.idempotencyKey,
        metadata: {
          user_id: account.id,
          plan: 'monthly_5000_xof',
          period_days: String(SUBSCRIPTION_PERIOD_DAYS),
        },
      })

      if (!result.ok) {
        return { ok: false, error: result.error, retryAfterSeconds: result.retryAfterSeconds }
      }

      await saveCheckoutRecord({
        sessionId: result.session.id,
        userId: account.id,
        checkoutUrl: result.session.checkoutUrl,
        amount,
        currency: SUBSCRIPTION_CURRENCY,
        status: 'PENDING',
        kind: 'checkout',
        paymentId: result.session.transactionId,
        createdAt: new Date().toISOString(),
      })

      return {
        ok: true,
        kind: 'checkout',
        checkoutUrl: result.session.checkoutUrl,
        sessionId: result.session.id,
      }
    } catch (error) {
      console.error('Échec création checkout SasPay', error)
      return { ok: false, error: 'Impossible de joindre SasPay pour le moment. Réessayez.' }
    }
  })

export const startSoftpaySubscription = createServerFn({ method: 'POST' })
  .validator(startSoftpaySchema)
  .handler(async ({ data }): Promise<CheckoutStartResult> => {
    if (!verifySameOrigin()) {
      return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    }

    const account = await readAccount()
    if (!account) {
      return { ok: false, error: 'Connectez-vous pour régler votre abonnement.' }
    }

    if (!getSasPayConfig()) {
      return {
        ok: false,
        notConfigured: true,
        error: 'Le paiement en ligne SasPay n’est pas encore configuré sur ce serveur.',
      }
    }

    const phoneCheck = validateSasPayPhone(data.customerPhone, data.country)
    if (!phoneCheck.ok) {
      return { ok: false, error: phoneCheck.error }
    }

    const amount = formatAmountDecimal(MONTHLY_SUBSCRIPTION_XOF)
    const { first_name, last_name } = splitName(data.customerName)
    const idempotencyKey = data.idempotencyKey ?? randomUUID()

    try {
      const result = await initiateSasPaySoftpay({
        amount,
        currency: SUBSCRIPTION_CURRENCY,
        country: data.country,
        network: data.network,
        description: `Abonnement mensuel CAISSEBOKA242 (${SUBSCRIPTION_PERIOD_DAYS} jours)`,
        customer: {
          email: data.customerEmail,
          first_name,
          last_name,
          phone: phoneCheck.phone,
        },
        otp: data.otp || undefined,
        idempotencyKey,
        metadata: {
          user_id: account.id,
          plan: 'monthly_5000_xof',
          period_days: String(SUBSCRIPTION_PERIOD_DAYS),
        },
      })

      if (!result.ok) {
        return { ok: false, error: result.error, retryAfterSeconds: result.retryAfterSeconds }
      }

      await saveCheckoutRecord({
        sessionId: result.payment.id,
        userId: account.id,
        checkoutUrl: result.payment.checkoutUrl,
        amount,
        currency: SUBSCRIPTION_CURRENCY,
        status: 'PENDING',
        kind: 'softpay',
        paymentId: result.payment.id,
        createdAt: new Date().toISOString(),
      })

      return {
        ok: true,
        kind: 'softpay',
        checkoutUrl: result.payment.checkoutUrl,
        sessionId: result.payment.id,
        instructions: result.payment.instructions || undefined,
      }
    } catch (error) {
      console.error('Échec initiation softpay SasPay', error)
      return { ok: false, error: 'Impossible de joindre SasPay pour le moment. Réessayez.' }
    }
  })

/**
 * Authoritative payment verification: ONLY activates the subscription when
 * GET /payments/{payment_id}/verify/ returns status === 'SUCCESS'.
 */
export const verifySubscriptionPayment = createServerFn({ method: 'POST' })
  .validator(sessionIdSchema)
  .handler(async ({ data }): Promise<PaymentVerifyResult> => {
    if (!verifySameOrigin()) {
      return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    }

    const account = await readAccount()
    if (!account) {
      return { ok: false, error: 'Connectez-vous pour vérifier votre paiement.' }
    }

    const localRecord = await getCheckoutRecord(data.sessionId)
    if (localRecord && localRecord.userId !== account.id) {
      return { ok: false, error: 'Ce paiement ne correspond pas à votre compte.' }
    }

    if (localRecord?.status === 'PAID') {
      return { ok: true, status: 'paid', account }
    }

    try {
      let paymentId: string | null =
        localRecord?.kind === 'softpay' ? (localRecord.paymentId ?? localRecord.sessionId) : (localRecord?.paymentId ?? null)
      let terminalFailure: 'FAILED' | 'CANCELLED' | null = null

      if (!paymentId) {
        const lookup = await getSasPayCheckoutStatus(data.sessionId)
        if (!lookup.ok) {
          return { ok: false, error: lookup.error, retryAfterSeconds: lookup.retryAfterSeconds }
        }
        const metaUserId = typeof lookup.session.metadata.user_id === 'string' ? lookup.session.metadata.user_id : null
        if (!localRecord && metaUserId !== account.id) {
          return { ok: false, error: 'Impossible d’associer ce paiement à votre compte.' }
        }
        paymentId = lookup.session.transactionId
        terminalFailure = isTerminalFailureStatus(lookup.session.status)
      }

      if (!paymentId) {
        if (terminalFailure === 'CANCELLED') {
          await markCheckoutStatus(data.sessionId, 'CANCELLED')
          return { ok: true, status: 'cancelled', account }
        }
        if (terminalFailure === 'FAILED') {
          await markCheckoutStatus(data.sessionId, 'FAILED')
          return { ok: true, status: 'failed', account }
        }
        return { ok: true, status: 'pending', account }
      }

      const verified = await verifySasPayPayment(paymentId)
      if (!verified.ok) {
        return { ok: false, error: verified.error, retryAfterSeconds: verified.retryAfterSeconds }
      }

      if (isPaymentSuccessStatus(verified.payment.status)) {
        if (!isExpectedAmountAndCurrency(verified.payment.amount, verified.payment.currency, verified.payment.charged)) {
          return { ok: false, error: 'Le montant ou la devise du paiement ne correspond pas à l’abonnement.' }
        }
        const extended = await extendSubscriptionById(account.id, paymentId, SUBSCRIPTION_PERIOD_DAYS)
        await markCheckoutStatus(data.sessionId, 'PAID', {
          paymentId,
          charged: toDecimalString(verified.payment.charged ?? verified.payment.amount),
          netAmount: toDecimalString(verified.payment.netAmount),
        })
        return { ok: true, status: 'paid', account: extended.account ?? account }
      }

      const verifyFailure = isTerminalFailureStatus(verified.payment.status)
      if (verifyFailure === 'CANCELLED') {
        await markCheckoutStatus(data.sessionId, 'CANCELLED', { paymentId })
        return { ok: true, status: 'cancelled', account }
      }
      if (verifyFailure === 'FAILED') {
        await markCheckoutStatus(data.sessionId, 'FAILED', { paymentId })
        return { ok: true, status: 'failed', account }
      }

      return { ok: true, status: 'pending', account }
    } catch (error) {
      console.error('Échec vérification paiement SasPay', error)
      return { ok: false, error: 'Impossible de vérifier le paiement auprès de SasPay pour le moment.' }
    }
  })

export const confirmSubscriptionOtp = createServerFn({ method: 'POST' })
  .validator(confirmOtpSchema)
  .handler(async ({ data }): Promise<{ ok: true; status: string } | { ok: false; error: string }> => {
    if (!verifySameOrigin()) return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour confirmer ce paiement.' }

    const localRecord = await getCheckoutRecord(data.sessionId)
    if (!localRecord || localRecord.userId !== account.id) {
      return { ok: false, error: 'Ce paiement ne correspond pas à votre compte.' }
    }
    const paymentId = localRecord.paymentId ?? localRecord.sessionId
    const result = await confirmSasPayPaymentOtp(paymentId, data.otp)
    if (!result.ok) return { ok: false, error: result.error }
    return { ok: true, status: result.status }
  })

export const retrySubscriptionPayment = createServerFn({ method: 'POST' })
  .validator(retryPaymentSchema)
  .handler(async ({ data }): Promise<CheckoutStartResult> => {
    if (!verifySameOrigin()) return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour relancer ce paiement.' }

    const localRecord = await getCheckoutRecord(data.sessionId)
    if (!localRecord || localRecord.userId !== account.id) {
      return { ok: false, error: 'Ce paiement ne correspond pas à votre compte.' }
    }
    const paymentId = localRecord.paymentId ?? localRecord.sessionId
    const result = await retrySasPayPayment(paymentId, data.idempotencyKey ?? randomUUID())
    if (!result.ok) {
      return { ok: false, error: result.error, retryAfterSeconds: result.retryAfterSeconds }
    }

    await markCheckoutStatus(data.sessionId, 'PENDING', { paymentId: result.payment.id })
    return {
      ok: true,
      kind: 'softpay',
      checkoutUrl: result.payment.checkoutUrl,
      sessionId: data.sessionId,
      instructions: result.payment.instructions || undefined,
    }
  })

export const cancelSubscriptionCheckout = createServerFn({ method: 'POST' })
  .validator(sessionIdSchema)
  .handler(async ({ data }): Promise<CheckoutCancelResult> => {
    if (!verifySameOrigin()) {
      return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    }

    const account = await readAccount()
    if (!account) {
      return { ok: false, error: 'Connectez-vous pour annuler cette session.' }
    }

    const localRecord = await getCheckoutRecord(data.sessionId)
    if (localRecord && localRecord.userId !== account.id) {
      return { ok: false, error: 'Cette session de paiement ne correspond pas à votre compte.' }
    }
    if (localRecord?.kind === 'softpay') {
      return { ok: false, error: 'Un paiement direct Softpay ne s’annule pas via checkout-sessions.' }
    }
    if (localRecord?.status === 'PAID') {
      return { ok: false, error: 'Ce paiement a déjà été validé et ne peut pas être annulé.' }
    }

    try {
      const result = await cancelSasPayCheckoutSession(data.sessionId)
      if (!result.ok) return { ok: false, error: result.error }
      await markCheckoutStatus(data.sessionId, 'CANCELLED')
      return { ok: true }
    } catch (error) {
      console.error('Échec annulation checkout SasPay', error)
      return { ok: false, error: 'Impossible d’annuler la session auprès de SasPay.' }
    }
  })
