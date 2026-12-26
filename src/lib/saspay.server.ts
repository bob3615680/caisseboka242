import { randomUUID } from 'node:crypto'

import { MONTHLY_SUBSCRIPTION_XOF, SUBSCRIPTION_CURRENCY } from './subscriptions'

export const SASPAY_BASE_URL = 'https://api.saspay.me/api/v1'
const REQUEST_TIMEOUT_MS = 15_000

export type SasPayEnvironment = 'sandbox' | 'live'
export type FeeChargeMode = 'ADD_ON' | 'DEDUCTED'

export interface SasPayConfig {
  apiKey: string
  env: SasPayEnvironment
  baseUrl: string
}

export interface SasPayNetwork {
  code: string
  name: string
  otpRequired: boolean
  otpInstructions: string
}

export interface SasPayCountry {
  code: string
  name: string
  currency: string
  dialCode: string
  networks: SasPayNetwork[]
}

export interface SasPayCheckoutSession {
  id: string
  slug: string | null
  checkoutUrl: string
  status: string
  amount: string
  currency: string
  transactionId: string | null
  metadata: Record<string, unknown>
}

export interface SasPayCheckoutStatus {
  id: string
  status: string
  transactionId: string | null
  amount: unknown
  charged: unknown
  netAmount: unknown
  currency: unknown
  metadata: Record<string, unknown>
}

export interface SasPaySoftpayResponse {
  id: string
  status: string
  checkoutUrl: string
  instructions: string
  message: string
}

export interface SasPayPaymentVerification {
  status: string
  amount: unknown
  charged: unknown
  netAmount: unknown
  currency: unknown
}

export interface CreateCheckoutInput {
  amount?: string
  currency?: string
  description: string
  customerEmail: string
  customerName: string
  customerPhone: string
  returnUrl: string
  metadata: Record<string, string>
  feeChargeMode?: FeeChargeMode
  idempotencyKey?: string
}

export interface SoftpayInput {
  amount?: string
  currency?: string
  country: string
  network: string
  description: string
  customer: {
    email: string
    first_name: string
    last_name: string
    phone: string
  }
  otp?: string
  metadata?: Record<string, string>
  feeChargeMode?: FeeChargeMode
  idempotencyKey: string
}

export type SasPayError = {
  ok: false
  error: string
  httpStatus?: number
  code?: string
  retryAfterSeconds?: number
}

// Tracks server-side cooldown after a 429 response to avoid looping against SasPay rate limits.
let rateLimitUntilMs = 0

function checkRateLimitCooldown(): SasPayError | null {
  const remainingMs = rateLimitUntilMs - Date.now()
  if (remainingMs <= 0) return null
  const retryAfterSeconds = Math.ceil(remainingMs / 1000)
  return {
    ok: false,
    httpStatus: 429,
    code: 'rate_limited',
    retryAfterSeconds,
    error: `Limite de requêtes SasPay atteinte. Patientez ${retryAfterSeconds} s avant de réessayer.`,
  }
}

function recordRateLimit(response: Response): number {
  const raw = response.headers.get('retry-after')
  const parsed = raw ? Number(raw) : NaN
  const seconds = Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.ceil(parsed), 120) : 15
  rateLimitUntilMs = Date.now() + seconds * 1000
  return seconds
}

export function getSasPayConfig(): SasPayConfig | null {
  const apiKey = (process.env.SASPAY_API_KEY ?? process.env.SASPAY_SECRET_KEY)?.trim()
  if (!apiKey) return null

  const env: SasPayEnvironment = apiKey.startsWith('sk_live_') ? 'live' : 'sandbox'
  return {
    apiKey,
    env,
    baseUrl: SASPAY_BASE_URL,
  }
}

export function isSasPayConfigured() {
  return getSasPayConfig() !== null
}

export function formatAmountDecimal(amount: number) {
  return amount.toFixed(2)
}

export const COUNTRY_DIAL_CODES: Record<string, string> = {
  BF: '+226',
  BJ: '+229',
  CD: '+243',
  CG: '+242',
  CI: '+225',
  CM: '+237',
  GA: '+241',
  GH: '+233',
  GN: '+224',
  KE: '+254',
  ML: '+223',
  MZ: '+258',
  NE: '+227',
  NG: '+234',
  RW: '+250',
  SL: '+232',
  SN: '+221',
  TG: '+228',
  TZ: '+255',
  UG: '+256',
  XC: '+243',
  ZM: '+260',
}

// Countries where a domestic trunk leading 0 is dropped in E.164 international format.
const DROP_TRUNK_ZERO_COUNTRIES = new Set(['GH', 'KE', 'MZ', 'NG', 'RW', 'SL', 'TZ', 'UG', 'ZM'])

export const COUNTRY_PHONE_EXAMPLES: Record<string, string> = {
  BF: '+22670000000',
  BJ: '+2290197505050',
  CD: '+243810000000',
  CG: '+242061234567',
  CI: '+2250700000000',
  CM: '+237670000000',
  GA: '+24107000000',
  GN: '+224620000000',
  ML: '+22370000000',
  NE: '+22790000000',
  SN: '+221770000000',
  TG: '+22890000000',
  XC: '+243810000000',
}

/**
 * Normalizes a phone number to clean E.164 format for SasPay (no spaces, dashes, dots, or parens).
 * Converts leading `00` to `+`, and prepends the selected country's dial code when given a local number.
 */
export function normalizeSasPayPhone(rawPhone: string, countryCode?: string): string {
  const cleaned = rawPhone.trim().replace(/[\s\-().\u00A0]/g, '')
  if (!cleaned) return ''

  let normalized = cleaned
  if (normalized.startsWith('00')) {
    normalized = `+${normalized.slice(2)}`
  }

  if (normalized.startsWith('+')) {
    return normalized
  }

  if (!/^\d+$/.test(normalized)) {
    return normalized
  }

  const code = countryCode?.trim().toUpperCase() ?? ''
  const dialCode = COUNTRY_DIAL_CODES[code]
  if (!dialCode) {
    return normalized
  }

  const dialDigits = dialCode.slice(1)
  if (normalized.startsWith(dialDigits) && normalized.length >= dialDigits.length + 7) {
    return `+${normalized}`
  }

  const localDigits = DROP_TRUNK_ZERO_COUNTRIES.has(code) ? normalized.replace(/^0+/, '') : normalized
  return `${dialCode}${localDigits}`
}

/**
 * Checks whether a normalized phone number is structurally valid for SasPay and consistent
 * with the selected country's calling code.
 */
export function validateSasPayPhone(
  rawPhone: string,
  countryCode?: string,
): { ok: true; phone: string } | { ok: false; error: string } {
  const code = countryCode?.trim().toUpperCase() ?? ''
  const dialCode = COUNTRY_DIAL_CODES[code]
  const example = COUNTRY_PHONE_EXAMPLES[code] ?? (dialCode ? `${dialCode}061234567` : '+242061234567')
  const phone = normalizeSasPayPhone(rawPhone, code)

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return {
      ok: false,
      error: `Numéro de téléphone invalide. Saisissez-le au format international sans espaces (ex. ${example}).`,
    }
  }

  if (dialCode && !phone.startsWith(dialCode)) {
    return {
      ok: false,
      error: `Le numéro ne correspond pas au pays sélectionné (indicatif attendu : ${dialCode}, ex. ${example}).`,
    }
  }

  if (code === 'CG') {
    const national = phone.slice(dialCode.length)
    if (national.length !== 9) {
      return {
        ok: false,
        error: `Numéro Congo invalide : 9 chiffres sont attendus après +242 (ex. ${example}).`,
      }
    }
  }

  return { ok: true, phone }
}

export function normalizeBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim())
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.origin.replace(/\/+$/, '')
  } catch {
    return null
  }
}

export function isAllowedCheckoutUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return host === 'saspay.me' || host.endsWith('.saspay.me')
  } catch {
    return false
  }
}

/** Per SasPay spec, ONLY SUCCESS authorizes delivery of a payment. */
export function isPaymentSuccessStatus(status: unknown): boolean {
  return typeof status === 'string' && status.trim().toUpperCase() === 'SUCCESS'
}

export function isTerminalFailureStatus(status: unknown): 'FAILED' | 'CANCELLED' | null {
  if (typeof status !== 'string') return null
  const normalized = status.trim().toUpperCase()
  if (normalized === 'CANCELLED' || normalized === 'CANCELED') return 'CANCELLED'
  if (normalized === 'FAILED' || normalized === 'EXPIRED') return 'FAILED'
  return null
}

export function toDecimalString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) {
    const num = Number(value)
    return Number.isFinite(num) ? num.toFixed(2) : null
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value.toFixed(2)
  }
  return null
}

/**
 * Validates currency and amount. When fee_charge_mode is DEDUCTED, `charged`/`amount`
 * reflects what the payer was billed while `net_amount` is after SasPay fees.
 */
export function isExpectedAmountAndCurrency(
  amount: unknown,
  currency: unknown,
  charged?: unknown,
): boolean {
  if (typeof currency !== 'string' || currency.trim().toUpperCase() !== SUBSCRIPTION_CURRENCY) return false
  const candidate = charged !== undefined && charged !== null && charged !== '' ? charged : amount
  const numericAmount =
    typeof candidate === 'number' ? candidate : typeof candidate === 'string' ? Number(candidate) : NaN
  return Number.isFinite(numericAmount) && numericAmount >= MONTHLY_SUBSCRIPTION_XOF
}

export function mapSasPayHttpError(status: number, errorCode?: string, retryAfterSeconds?: number): string {
  switch (status) {
    case 400:
      return 'Données de paiement invalides. Vérifiez les champs saisis.'
    case 401:
      return 'Clé API SasPay absente, invalide ou expirée. Vérifiez SASPAY_API_KEY côté serveur.'
    case 403:
      if (errorCode === 'ip_not_whitelisted') {
        return 'L’adresse IP du serveur n’est pas autorisée dans votre tableau de bord SasPay.'
      }
      return 'Accès refusé par SasPay pour ce compte ou cette opération.'
    case 404:
      return 'Session ou transaction SasPay introuvable.'
    case 409:
      return 'Conflit d’idempotence ou opération déjà en cours. Vérifiez le statut avant de réessayer.'
    case 410:
      return 'Cette session de paiement a expiré. Créez une nouvelle session.'
    case 422:
      if (errorCode === 'invalid_phone_number') {
        return 'Numéro de téléphone invalide pour le pays ou l’opérateur sélectionné. Utilisez le format international sans espaces (ex. +242061234567).'
      }
      if (errorCode === 'prepayment_otp_missing') {
        return 'Ce réseau exige un code OTP généré avant le paiement.'
      }
      if (errorCode === 'currency_country_mismatch') {
        return 'La devise ne correspond pas au pays sélectionné.'
      }
      return 'Paiement impossible en l’état avec ces paramètres.'
    case 429:
      return retryAfterSeconds
        ? `Trop de requêtes envoyées à SasPay. Patientez ${retryAfterSeconds} s avant de réessayer.`
        : 'Trop de requêtes envoyées à SasPay. Patientez une minute avant de réessayer.'
    default:
      return 'SasPay est momentanément indisponible. Réessayez plus tard.'
  }
}

async function parseErrorResponse(response: Response): Promise<SasPayError> {
  let code: string | undefined
  let retryAfterSeconds: number | undefined
  if (response.status === 429) {
    retryAfterSeconds = recordRateLimit(response)
  }
  try {
    const body = (await response.json()) as Record<string, unknown>
    if (body.error && typeof body.error === 'object') {
      const errObj = body.error as Record<string, unknown>
      if (typeof errObj.code === 'string') code = errObj.code
    }
  } catch {
    /* ignore non-JSON error body */
  }
  return {
    ok: false,
    httpStatus: response.status,
    code,
    retryAfterSeconds,
    error: mapSasPayHttpError(response.status, code, retryAfterSeconds),
  }
}

function unwrapData(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
    return record.data as Record<string, unknown>
  }
  return record
}

function extractTransactionId(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  if (raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).id === 'string') {
    return (raw as Record<string, unknown>).id as string
  }
  return null
}

function safeId(value: string): string | null {
  const trimmed = value.trim()
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(trimmed)) return null
  return trimmed
}

function authHeaders(config: SasPayConfig, extra?: Record<string, string>) {
  return {
    Authorization: `Bearer ${config.apiKey}`,
    Accept: 'application/json',
    ...extra,
  }
}

let cachedCountries: { expiresAt: number; countries: SasPayCountry[] } | null = null
const COUNTRIES_CACHE_MS = 10 * 60_000

/**
 * Loads available payin countries, Mobile Money networks, and OTP instructions from
 * GET /pricing/my-rates/ (since GET /countries/ does not include network codes).
 * Cached in memory for 10 minutes to stay well under SasPay's 300 req/min rate limit.
 */
export async function listSasPayCountries(): Promise<{ ok: true; countries: SasPayCountry[] } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }

  if (cachedCountries && cachedCountries.expiresAt > Date.now()) {
    return { ok: true, countries: cachedCountries.countries }
  }

  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const response = await fetch(`${config.baseUrl}/pricing/my-rates/`, {
    method: 'GET',
    headers: authHeaders(config),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay my-rates lookup failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const raw = (await response.json()) as unknown
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).data)
      ? ((raw as Record<string, unknown>).data as unknown[])
      : []

  const byCountry = new Map<string, SasPayCountry>()
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const payin = row.payin && typeof row.payin === 'object' ? (row.payin as Record<string, unknown>) : null
    if (!payin || payin.available !== true) continue

    const code = typeof row.country_code === 'string' ? row.country_code.trim().toUpperCase() : ''
    const networkCode = typeof row.network_code === 'string' ? row.network_code.trim() : ''
    if (!code || !networkCode) continue

    let country = byCountry.get(code)
    if (!country) {
      country = {
        code,
        name: typeof row.country_name === 'string' && row.country_name.trim() ? row.country_name.trim() : code,
        currency: typeof row.currency === 'string' ? row.currency.trim().toUpperCase() : '',
        dialCode: COUNTRY_DIAL_CODES[code] ?? '',
        networks: [],
      }
      byCountry.set(code, country)
    }

    if (!country.networks.some((n) => n.code === networkCode)) {
      country.networks.push({
        code: networkCode,
        name: typeof row.network_name === 'string' && row.network_name.trim() ? row.network_name.trim() : networkCode,
        otpRequired: Boolean(payin.otp_required),
        otpInstructions: typeof payin.otp_instructions === 'string' ? payin.otp_instructions.trim() : '',
      })
    }
  }

  const countries = [...byCountry.values()].sort((a, b) => {
    if (a.code === 'CG') return -1
    if (b.code === 'CG') return 1
    return a.name.localeCompare(b.name, 'fr')
  })

  if (countries.length > 0) {
    cachedCountries = { expiresAt: Date.now() + COUNTRIES_CACHE_MS, countries }
  }
  return { ok: true, countries }
}

export async function checkSasPayRates(): Promise<{ ok: true; env: SasPayEnvironment; baseUrl: string } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const response = await fetch(`${config.baseUrl}/pricing/my-rates/`, {
    method: 'GET',
    headers: authHeaders(config),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay rates check failed with HTTP', response.status, err.code ?? '')
    return err
  }

  return { ok: true, env: config.env, baseUrl: config.baseUrl }
}

export async function createSasPayCheckoutSession(
  input: CreateCheckoutInput,
): Promise<{ ok: true; session: SasPayCheckoutSession } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) {
    return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const amount = input.amount ?? formatAmountDecimal(MONTHLY_SUBSCRIPTION_XOF)
  const currency = input.currency ?? SUBSCRIPTION_CURRENCY
  const body: Record<string, unknown> = {
    amount,
    currency,
    description: input.description,
    customer_email: input.customerEmail,
    customer_name: input.customerName,
    customer_phone: normalizeSasPayPhone(input.customerPhone),
    return_url: input.returnUrl,
    metadata: input.metadata,
  }
  if (input.feeChargeMode) body.fee_charge_mode = input.feeChargeMode

  const response = await fetch(`${config.baseUrl}/checkout-sessions/`, {
    method: 'POST',
    headers: authHeaders(config, {
      'Content-Type': 'application/json',
      'Idempotency-Key': input.idempotencyKey?.trim() || randomUUID(),
    }),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay checkout creation failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const data = unwrapData(await response.json())
  const id = data && typeof data.id === 'string' ? data.id : null
  const checkoutUrl = data && typeof data.checkout_url === 'string' ? data.checkout_url : ''
  if (!data || !id || !checkoutUrl || !isAllowedCheckoutUrl(checkoutUrl)) {
    console.error('SasPay checkout response missing valid checkout_url')
    return { ok: false, error: 'La réponse de SasPay est incomplète. Réessayez plus tard.' }
  }

  return {
    ok: true,
    session: {
      id,
      slug: typeof data.slug === 'string' ? data.slug : null,
      checkoutUrl,
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      amount: toDecimalString(data.amount) ?? amount,
      currency: typeof data.currency === 'string' ? data.currency : currency,
      transactionId:
        extractTransactionId(data.transaction) ?? (typeof data.payment_id === 'string' ? data.payment_id : null),
      metadata:
        data.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
          ? (data.metadata as Record<string, unknown>)
          : {},
    },
  }
}

/** Direct push payment via POST /payments/softpay/ with mandatory Idempotency-Key. */
export async function initiateSasPaySoftpay(
  input: SoftpayInput,
): Promise<{ ok: true; payment: SasPaySoftpayResponse } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) {
    return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const amount = input.amount ?? formatAmountDecimal(MONTHLY_SUBSCRIPTION_XOF)
  const currency = input.currency ?? SUBSCRIPTION_CURRENCY
  const normalizedPhone = normalizeSasPayPhone(input.customer.phone, input.country)
  const body: Record<string, unknown> = {
    amount,
    currency,
    country: input.country,
    network: input.network,
    description: input.description,
    customer: {
      ...input.customer,
      phone: normalizedPhone,
    },
  }
  if (input.otp) body.otp = input.otp
  if (input.metadata) body.metadata = input.metadata
  if (input.feeChargeMode) body.fee_charge_mode = input.feeChargeMode

  const response = await fetch(`${config.baseUrl}/payments/softpay/`, {
    method: 'POST',
    headers: authHeaders(config, {
      'Content-Type': 'application/json',
      'Idempotency-Key': input.idempotencyKey,
    }),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay softpay failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const data = unwrapData(await response.json())
  const id = data && typeof data.id === 'string' ? data.id : null
  if (!data || !id) {
    return { ok: false, error: 'La réponse Softpay de SasPay est incomplète.' }
  }

  const rawCheckoutUrl = typeof data.checkout_url === 'string' ? data.checkout_url.trim() : ''
  if (rawCheckoutUrl && !isAllowedCheckoutUrl(rawCheckoutUrl)) {
    return { ok: false, error: 'URL de redirection SasPay invalide.' }
  }

  return {
    ok: true,
    payment: {
      id,
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      checkoutUrl: rawCheckoutUrl,
      instructions: typeof data.instructions === 'string' ? data.instructions : '',
      message: typeof data.message === 'string' ? data.message : '',
    },
  }
}

/** Confirms post-push OTP for networks that require it via POST /payments/{payment_id}/confirm-otp/. */
export async function confirmSasPayPaymentOtp(
  paymentId: string,
  otp: string,
): Promise<{ ok: true; status: string } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const cleanId = safeId(paymentId)
  if (!cleanId) return { ok: false, error: 'Identifiant de paiement invalide.' }

  const response = await fetch(`${config.baseUrl}/payments/${encodeURIComponent(cleanId)}/confirm-otp/`, {
    method: 'POST',
    headers: authHeaders(config, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ otp: otp.trim() }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay confirm-otp failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const data = unwrapData(await response.json())
  return { ok: true, status: typeof data?.status === 'string' ? data.status : 'PENDING' }
}

/** Retries a failed payment via POST /payments/{payment_id}/retry/ with mandatory Idempotency-Key. */
export async function retrySasPayPayment(
  paymentId: string,
  idempotencyKey: string,
): Promise<{ ok: true; payment: SasPaySoftpayResponse } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const cleanId = safeId(paymentId)
  if (!cleanId) return { ok: false, error: 'Identifiant de paiement invalide.' }

  const response = await fetch(`${config.baseUrl}/payments/${encodeURIComponent(cleanId)}/retry/`, {
    method: 'POST',
    headers: authHeaders(config, {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay retry failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const data = unwrapData(await response.json())
  const id = data && typeof data.id === 'string' ? data.id : cleanId
  const rawCheckoutUrl = data && typeof data.checkout_url === 'string' ? data.checkout_url.trim() : ''
  if (rawCheckoutUrl && !isAllowedCheckoutUrl(rawCheckoutUrl)) {
    return { ok: false, error: 'URL de redirection SasPay invalide.' }
  }

  return {
    ok: true,
    payment: {
      id,
      status: data && typeof data.status === 'string' ? data.status : 'PENDING',
      checkoutUrl: rawCheckoutUrl,
      instructions: data && typeof data.instructions === 'string' ? data.instructions : '',
      message: data && typeof data.message === 'string' ? data.message : '',
    },
  }
}

/** Queries GET /checkout-sessions/{id}/status/ per official SasPay API spec. */
export async function getSasPayCheckoutStatus(
  sessionId: string,
): Promise<{ ok: true; session: SasPayCheckoutStatus } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) {
    return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const cleanId = safeId(sessionId)
  if (!cleanId) {
    return { ok: false, error: 'Identifiant de session invalide.' }
  }

  const response = await fetch(`${config.baseUrl}/checkout-sessions/${encodeURIComponent(cleanId)}/status/`, {
    method: 'GET',
    headers: authHeaders(config),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay checkout status failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const data = unwrapData(await response.json())
  if (!data) {
    return { ok: false, error: 'Réponse de statut SasPay invalide.' }
  }

  return {
    ok: true,
    session: {
      id: typeof data.id === 'string' ? data.id : cleanId,
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      transactionId:
        extractTransactionId(data.transaction) ??
        (typeof data.payment_id === 'string' ? data.payment_id : null) ??
        (typeof data.transaction_id === 'string' ? data.transaction_id : null),
      amount: data.amount,
      charged: data.charged,
      netAmount: data.net_amount,
      currency: data.currency,
      metadata:
        data.metadata && typeof data.metadata === 'object' && !Array.isArray(data.metadata)
          ? (data.metadata as Record<string, unknown>)
          : {},
    },
  }
}

/** Cancels a pending checkout session via POST /checkout-sessions/{id}/cancel/. */
export async function cancelSasPayCheckoutSession(sessionId: string): Promise<{ ok: true } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) {
    return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const cleanId = safeId(sessionId)
  if (!cleanId) {
    return { ok: false, error: 'Identifiant de session invalide.' }
  }

  const response = await fetch(`${config.baseUrl}/checkout-sessions/${encodeURIComponent(cleanId)}/cancel/`, {
    method: 'POST',
    headers: authHeaders(config),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay checkout cancel failed with HTTP', response.status, err.code ?? '')
    return err
  }

  return { ok: true }
}

/** Authoritative payment verification via GET /payments/{payment_id}/verify/. */
export async function verifySasPayPayment(
  paymentId: string,
): Promise<{ ok: true; payment: SasPayPaymentVerification } | SasPayError> {
  const config = getSasPayConfig()
  if (!config) {
    return { ok: false, error: 'SasPay n’est pas encore configuré sur ce serveur.' }
  }
  const cooldown = checkRateLimitCooldown()
  if (cooldown) return cooldown

  const cleanId = safeId(paymentId)
  if (!cleanId) {
    return { ok: false, error: 'Identifiant de paiement invalide.' }
  }

  const response = await fetch(`${config.baseUrl}/payments/${encodeURIComponent(cleanId)}/verify/`, {
    method: 'GET',
    headers: authHeaders(config),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const err = await parseErrorResponse(response)
    console.error('SasPay payment verify failed with HTTP', response.status, err.code ?? '')
    return err
  }

  const data = unwrapData(await response.json())
  if (!data) {
    return { ok: false, error: 'Réponse de vérification de transaction invalide.' }
  }

  return {
    ok: true,
    payment: {
      status: typeof data.status === 'string' ? data.status : 'PENDING',
      amount: data.amount,
      charged: data.charged,
      netAmount: data.net_amount,
      currency: data.currency,
    },
  }
}
