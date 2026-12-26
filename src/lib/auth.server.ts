import { createHash, randomBytes, randomUUID } from 'node:crypto'

import { deleteCookie, getCookie, getRequestHeader, getRequestUrl, setCookie } from '@tanstack/react-start/server'

import type { Account, AuthResult } from './auth-types'
import { hashPassword, verifyPassword } from './password.server'
import { FREE_TRIAL_DAYS } from './subscriptions'

const SESSION_COOKIE = 'cb242_session'
const SESSION_DAYS = 30
const TOO_MANY_ATTEMPTS = 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'

export interface PendingCheckoutRecord {
  sessionId: string
  userId: string
  checkoutUrl: string
  amount: string
  currency: string
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED'
  kind?: 'checkout' | 'softpay'
  paymentId?: string | null
  charged?: string | null
  netAmount?: string | null
  createdAt: string
}

interface StoredUser {
  id: string
  phone: string
  password_hash: string
  trial_ends_at: string
  paid_until: string | null
  created_at: string
}

interface StoredSession {
  token_hash: string
  user_id: string
  expires_at: number
}

interface StoredAttempt {
  attempts: number
  resets_at: number
}

interface InMemoryAuthStore {
  usersByPhone: Map<string, StoredUser>
  usersById: Map<string, StoredUser>
  sessions: Map<string, StoredSession>
  attempts: Map<string, StoredAttempt>
  checkouts: Map<string, PendingCheckoutRecord>
  processedPayments: Set<string>
}

// In-memory replacement for @netlify/database so accounts, sessions, and billing state run without an external DB.
// Stored on globalThis to survive dev module reloads; data resets when the server process restarts.
const globalStoreKey = '__caisseboka242_auth_store__'
const globalForStore = globalThis as typeof globalThis & { [globalStoreKey]?: InMemoryAuthStore }

function getStore(): InMemoryAuthStore {
  if (!globalForStore[globalStoreKey]) {
    globalForStore[globalStoreKey] = {
      usersByPhone: new Map(),
      usersById: new Map(),
      sessions: new Map(),
      attempts: new Map(),
      checkouts: new Map(),
      processedPayments: new Set(),
    }
  } else {
    // Support stores initialized before billing fields were added during dev reload.
    globalForStore[globalStoreKey].checkouts ??= new Map()
    globalForStore[globalStoreKey].processedPayments ??= new Set()
  }
  return globalForStore[globalStoreKey]
}

function toAccount(user: StoredUser): Account {
  return {
    id: user.id,
    phone: user.phone,
    subscription: {
      trial_ends_at: user.trial_ends_at,
      paid_until: user.paid_until,
    },
  }
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function newSession() {
  const token = randomBytes(32).toString('base64url')
  return { token, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000) }
}

function cookieOptions() {
  const url = getRequestUrl()
  const isHttps = url.protocol === 'https:' || getRequestHeader('x-forwarded-proto') === 'https'
  return {
    httpOnly: true,
    sameSite: isHttps ? ('none' as const) : ('lax' as const),
    path: '/',
    secure: isHttps,
    ...(isHttps ? { partitioned: true } : {}),
  }
}

function writeSessionCookie(session: ReturnType<typeof newSession>) {
  setCookie(SESSION_COOKIE, session.token, { ...cookieOptions(), expires: session.expiresAt })
}

function clientIp() {
  const forwarded = getRequestHeader('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'inconnue'
  return getRequestHeader('x-nf-client-connection-ip') ?? 'inconnue'
}

/** Verifies Origin matches the request Host for cookie-authenticated mutations. */
export function verifySameOrigin() {
  const origin = getRequestHeader('origin')
  if (!origin) return true
  try {
    const originHost = new URL(origin).host.toLowerCase()
    const forwardedHost = getRequestHeader('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase()
    const host = getRequestHeader('host')?.split(',')[0]?.trim().toLowerCase()
    return originHost === forwardedHost || originHost === host
  } catch {
    return false
  }
}

/** Compte la tentative et indique si la limite de la période est respectée. */
async function withinLimit(key: string, limit: number, minutes: number) {
  const store = getStore()
  const now = Date.now()
  const existing = store.attempts.get(key)
  if (!existing || existing.resets_at <= now) {
    store.attempts.set(key, { attempts: 1, resets_at: now + minutes * 60_000 })
    return 1 <= limit
  }
  existing.attempts += 1
  return existing.attempts <= limit
}

function pruneExpired(now: number) {
  const store = getStore()
  for (const [key, entry] of store.attempts) {
    if (entry.resets_at <= now) store.attempts.delete(key)
  }
  for (const [tokenHash, session] of store.sessions) {
    if (session.expires_at <= now) store.sessions.delete(tokenHash)
  }
}

export async function readAccount(): Promise<Account | null> {
  const token = getCookie(SESSION_COOKIE)
  if (!token) return null

  const store = getStore()
  const session = store.sessions.get(hashToken(token))
  const user = session && session.expires_at > Date.now() ? store.usersById.get(session.user_id) : undefined
  if (!user) {
    deleteCookie(SESSION_COOKIE, cookieOptions())
    return null
  }
  return toAccount(user)
}

export async function createAccount(phone: string, password: string): Promise<AuthResult> {
  // Limite large : beaucoup de clients mobiles partagent la même adresse IP.
  if (!(await withinLimit(`signup:${clientIp()}`, 30, 60))) return { ok: false, error: TOO_MANY_ATTEMPTS }

  const store = getStore()
  if (store.usersByPhone.has(phone)) {
    return { ok: false, error: 'Un compte existe déjà avec ce numéro. Connectez-vous.' }
  }

  const passwordHash = await hashPassword(password)
  const now = Date.now()
  const user: StoredUser = {
    id: randomUUID(),
    phone,
    password_hash: passwordHash,
    trial_ends_at: new Date(now + FREE_TRIAL_DAYS * 86_400_000).toISOString(),
    paid_until: null,
    created_at: new Date(now).toISOString(),
  }
  const session = newSession()

  store.usersByPhone.set(user.phone, user)
  store.usersById.set(user.id, user)
  store.sessions.set(session.tokenHash, {
    token_hash: session.tokenHash,
    user_id: user.id,
    expires_at: session.expiresAt.getTime(),
  })

  writeSessionCookie(session)
  return { ok: true, account: toAccount(user) }
}

export async function openSession(phone: string, password: string): Promise<AuthResult> {
  const deviceKey = `signin:${phone}:${clientIp()}`
  if (!(await withinLimit(deviceKey, 8, 15)) || !(await withinLimit(`signin:${phone}`, 40, 15))) {
    return { ok: false, error: TOO_MANY_ATTEMPTS }
  }

  const store = getStore()
  const user = store.usersByPhone.get(phone)
  if (!(await verifyPassword(password, user?.password_hash ?? null)) || !user) {
    return { ok: false, error: 'Numéro ou mot de passe incorrect.' }
  }

  const session = newSession()
  store.sessions.set(session.tokenHash, {
    token_hash: session.tokenHash,
    user_id: user.id,
    expires_at: session.expiresAt.getTime(),
  })
  writeSessionCookie(session)
  store.attempts.delete(deviceKey)
  pruneExpired(Date.now())
  return { ok: true, account: toAccount(user) }
}

export async function closeSession() {
  const token = getCookie(SESSION_COOKIE)
  if (token) {
    getStore().sessions.delete(hashToken(token))
  }
  deleteCookie(SESSION_COOKIE, cookieOptions())
}

export function saveCheckoutRecord(record: PendingCheckoutRecord) {
  getStore().checkouts.set(record.sessionId, record)
}

export function getCheckoutRecord(sessionId: string): PendingCheckoutRecord | null {
  return getStore().checkouts.get(sessionId) ?? null
}

export function markCheckoutStatus(
  sessionId: string,
  status: PendingCheckoutRecord['status'],
  details?: { paymentId?: string | null; charged?: string | null; netAmount?: string | null },
) {
  const record = getStore().checkouts.get(sessionId)
  if (!record) return
  record.status = status
  if (details?.paymentId !== undefined) record.paymentId = details.paymentId
  if (details?.charged !== undefined) record.charged = details.charged
  if (details?.netAmount !== undefined) record.netAmount = details.netAmount
}

export function listCheckoutRecordsByUser(userId: string): PendingCheckoutRecord[] {
  return [...getStore().checkouts.values()]
    .filter((record) => record.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}

/**
 * Extends a user's paid_until date idempotently for a verified payment reference.
 * Stacks on top of the current paid_until or trial_ends_at if still in the future.
 */
export function extendSubscriptionById(
  userId: string,
  paymentRef: string,
  days: number,
): { extended: boolean; account: Account | null } {
  const store = getStore()
  const user = store.usersById.get(userId)
  if (!user) return { extended: false, account: null }
  if (store.processedPayments.has(paymentRef)) {
    return { extended: false, account: toAccount(user) }
  }

  const now = Date.now()
  const paidMs = user.paid_until ? Date.parse(user.paid_until) : 0
  const trialMs = Date.parse(user.trial_ends_at)
  const baseMs = Math.max(now, Number.isFinite(paidMs) ? paidMs : 0, Number.isFinite(trialMs) ? trialMs : 0)

  user.paid_until = new Date(baseMs + days * 86_400_000).toISOString()
  store.processedPayments.add(paymentRef)
  return { extended: true, account: toAccount(user) }
}
