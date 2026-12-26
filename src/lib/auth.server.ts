import { createHash, randomBytes, randomUUID } from 'node:crypto'

import { deleteCookie, getCookie, getRequestHeader, getRequestUrl, setCookie } from '@tanstack/react-start/server'
import { and, asc, desc, eq, gt, lte, ne, sql } from 'drizzle-orm'

import { db } from '../db/index.ts'
import { authAttempts, checkouts, processedPayments, sessions, users } from '../db/schema.ts'
import type { Account, AuthResult, ManagedUser, UserRole } from './auth-types.ts'
import { adminAuth } from './firebase-admin.ts'
import { hashPassword, verifyPassword } from './password.server.ts'
import { FREE_TRIAL_DAYS } from './subscriptions.ts'

const SESSION_COOKIE = 'cb242_session'
const SESSION_DAYS = 30
const TOO_MANY_ATTEMPTS = 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'
const DB_UNAVAILABLE = 'Le service de comptes est momentanément indisponible. Réessayez.'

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

type DbUserRow = typeof users.$inferSelect
type DbCheckoutRow = typeof checkouts.$inferSelect

function wrapDbError(context: string, error: unknown): never {
  console.error(`${context}:`, error)
  throw new Error(DB_UNAVAILABLE, { cause: error })
}

function normalizeUserRole(role: string | null | undefined): UserRole {
  return role === 'manager' || role === 'cashier' ? role : 'owner'
}

function normalizeCheckoutStatus(status: string): PendingCheckoutRecord['status'] {
  if (status === 'PAID' || status === 'FAILED' || status === 'CANCELLED') return status
  return 'PENDING'
}

function normalizeCheckoutKind(kind: string): 'checkout' | 'softpay' {
  return kind === 'softpay' ? 'softpay' : 'checkout'
}

function toAccount(user: DbUserRow): Account {
  const role = normalizeUserRole(user.role)
  return {
    id: user.id,
    shopId: user.shopId,
    name: user.name.trim() || (role === 'owner' ? 'Propriétaire' : user.phone),
    phone: user.phone,
    role,
    subscription: {
      trial_ends_at: user.trialEndsAt,
      paid_until: user.paidUntil,
    },
  }
}

function toManagedUser(user: DbUserRow): ManagedUser {
  const role = normalizeUserRole(user.role)
  return {
    id: user.id,
    name: user.name.trim() || (role === 'owner' ? 'Propriétaire' : 'Utilisateur'),
    phone: user.phone,
    role,
    active: user.active,
    created_at: user.createdAt.toISOString(),
  }
}

function toCheckoutRecord(row: DbCheckoutRow): PendingCheckoutRecord {
  return {
    sessionId: row.sessionId,
    userId: row.userId,
    checkoutUrl: row.checkoutUrl,
    amount: row.amount,
    currency: row.currency,
    status: normalizeCheckoutStatus(row.status),
    kind: normalizeCheckoutKind(row.kind),
    paymentId: row.paymentId,
    charged: row.charged,
    netAmount: row.netAmount,
    createdAt: row.createdAt.toISOString(),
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
  // Set by Netlify; x-forwarded-for can be forged to bypass the rate limits.
  const netlifyIp = getRequestHeader('x-nf-client-connection-ip')
  if (netlifyIp) return netlifyIp
  return getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim() || 'inconnue'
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

async function withinLimit(key: string, limit: number, minutes: number) {
  try {
    const now = new Date()
    const nextReset = new Date(now.getTime() + minutes * 60_000)
    const [existing] = await db.select().from(authAttempts).where(eq(authAttempts.key, key)).limit(1)

    if (!existing || existing.resetsAt <= now) {
      await db
        .insert(authAttempts)
        .values({ key, attempts: 1, resetsAt: nextReset })
        .onConflictDoUpdate({
          target: authAttempts.key,
          set: { attempts: 1, resetsAt: nextReset },
        })
      return 1 <= limit
    }

    const [updated] = await db
      .update(authAttempts)
      .set({ attempts: sql`${authAttempts.attempts} + 1` })
      .where(eq(authAttempts.key, key))
      .returning({ attempts: authAttempts.attempts })

    return (updated?.attempts ?? existing.attempts + 1) <= limit
  } catch (error) {
    wrapDbError('Auth rate limit check failed', error)
  }
}

async function pruneExpired(now: Date) {
  try {
    await db.delete(authAttempts).where(lte(authAttempts.resetsAt, now))
    await db.delete(sessions).where(lte(sessions.expiresAt, now))
  } catch (error) {
    console.error('Failed to prune expired auth rows:', error)
  }
}

async function revokeUserSessions(userId: string) {
  try {
    await db.delete(sessions).where(eq(sessions.userId, userId))
  } catch (error) {
    wrapDbError('Failed to revoke user sessions', error)
  }
}

async function countActiveOwners(shopId: string, excludeUserId?: string): Promise<number> {
  try {
    const conditions = [eq(users.shopId, shopId), eq(users.role, 'owner'), eq(users.active, true)]
    if (excludeUserId) conditions.push(ne(users.id, excludeUserId))
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(...conditions))
    return rows[0]?.count ?? 0
  } catch (error) {
    wrapDbError('Failed to count active owners', error)
  }
}

export async function readAccount(): Promise<Account | null> {
  const token = getCookie(SESSION_COOKIE)
  if (!token) return null

  try {
    const rows = await db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
      .limit(1)

    const user = rows[0]?.user
    if (!user || !user.active) {
      deleteCookie(SESSION_COOKIE, cookieOptions())
      return null
    }
    return toAccount(user)
  } catch (error) {
    wrapDbError('Failed to read current account', error)
  }
}

export async function createAccount(phone: string, password: string): Promise<AuthResult> {
  if (!(await withinLimit(`signup:${clientIp()}`, 30, 60))) return { ok: false, error: TOO_MANY_ATTEMPTS }

  try {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1)
    if (existing.length > 0) {
      return { ok: false, error: 'Un compte existe déjà avec ce numéro. Connectez-vous.' }
    }

    const passwordHash = await hashPassword(password)
    const now = Date.now()
    const id = randomUUID()
    const [created] = await db
      .insert(users)
      .values({
        id,
        shopId: id,
        name: 'Propriétaire',
        phone,
        role: 'owner',
        active: true,
        passwordHash,
        trialEndsAt: new Date(now + FREE_TRIAL_DAYS * 86_400_000).toISOString(),
        paidUntil: null,
      })
      .returning()

    if (!created) return { ok: false, error: DB_UNAVAILABLE }

    const session = newSession()
    await db.insert(sessions).values({
      tokenHash: session.tokenHash,
      userId: created.id,
      expiresAt: session.expiresAt,
    })

    writeSessionCookie(session)
    return { ok: true, account: toAccount(created) }
  } catch (error) {
    wrapDbError('Failed to create account', error)
  }
}

export async function openSession(phone: string, password: string): Promise<AuthResult> {
  const deviceKey = `signin:${phone}:${clientIp()}`
  if (!(await withinLimit(deviceKey, 8, 15)) || !(await withinLimit(`signin:${phone}`, 40, 15))) {
    return { ok: false, error: TOO_MANY_ATTEMPTS }
  }

  try {
    const [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1)
    if (!(await verifyPassword(password, user?.passwordHash ?? null)) || !user) {
      return { ok: false, error: 'Numéro ou mot de passe incorrect.' }
    }
    if (!user.active) {
      return { ok: false, error: 'Ce compte est désactivé. Contactez un propriétaire.' }
    }

    const session = newSession()
    await db.insert(sessions).values({
      tokenHash: session.tokenHash,
      userId: user.id,
      expiresAt: session.expiresAt,
    })

    writeSessionCookie(session)
    await db.delete(authAttempts).where(eq(authAttempts.key, deviceKey))
    await pruneExpired(new Date())
    return { ok: true, account: toAccount(user) }
  } catch (error) {
    wrapDbError('Failed to open session', error)
  }
}

/**
 * Verifies a Firebase Google ID token server-side and links/upserts the user atomically in PostgreSQL.
 */
export async function openSessionFromFirebaseToken(idToken: string): Promise<AuthResult> {
  const trimmed = idToken.trim()
  if (!trimmed) {
    return { ok: false, error: 'Jeton de connexion Google manquant.' }
  }

  let decoded: { uid: string; email?: string; name?: string }
  try {
    decoded = await adminAuth.verifyIdToken(trimmed)
  } catch (error) {
    console.error('Firebase ID token verification failed:', error)
    return { ok: false, error: 'La connexion Google a échoué ou a expiré. Réessayez.' }
  }

  try {
    const now = Date.now()
    const email = decoded.email?.trim() || null
    const displayName = decoded.name?.trim() || email?.split('@')[0] || 'Propriétaire'
    const id = randomUUID()
    const fallbackPhone = email ? `google:${email.toLowerCase()}` : `google:${decoded.uid}`

    const [user] = await db
      .insert(users)
      .values({
        id,
        shopId: id,
        uid: decoded.uid,
        email,
        name: displayName,
        phone: fallbackPhone,
        role: 'owner',
        active: true,
        passwordHash: null,
        trialEndsAt: new Date(now + FREE_TRIAL_DAYS * 86_400_000).toISOString(),
        paidUntil: null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning()

    if (!user) return { ok: false, error: DB_UNAVAILABLE }
    if (!user.active) {
      return { ok: false, error: 'Ce compte est désactivé. Contactez un propriétaire.' }
    }

    const session = newSession()
    await db.insert(sessions).values({
      tokenHash: session.tokenHash,
      userId: user.id,
      expiresAt: session.expiresAt,
    })

    writeSessionCookie(session)
    return { ok: true, account: toAccount(user) }
  } catch (error) {
    wrapDbError('Failed to upsert Firebase user in PostgreSQL', error)
  }
}

export async function closeSession() {
  const token = getCookie(SESSION_COOKIE)
  if (token) {
    try {
      await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)))
    } catch (error) {
      console.error('Failed to delete session:', error)
    }
  }
  deleteCookie(SESSION_COOKIE, cookieOptions())
}

export async function saveCheckoutRecord(record: PendingCheckoutRecord) {
  try {
    await db
      .insert(checkouts)
      .values({
        sessionId: record.sessionId,
        userId: record.userId,
        checkoutUrl: record.checkoutUrl,
        amount: record.amount,
        currency: record.currency,
        status: record.status,
        kind: record.kind ?? 'checkout',
        paymentId: record.paymentId ?? null,
        charged: record.charged ?? null,
        netAmount: record.netAmount ?? null,
        createdAt: new Date(record.createdAt),
      })
      .onConflictDoUpdate({
        target: checkouts.sessionId,
        set: {
          checkoutUrl: record.checkoutUrl,
          status: record.status,
          paymentId: record.paymentId ?? null,
          charged: record.charged ?? null,
          netAmount: record.netAmount ?? null,
        },
      })
  } catch (error) {
    wrapDbError('Failed to save checkout record', error)
  }
}

export async function getCheckoutRecord(sessionId: string): Promise<PendingCheckoutRecord | null> {
  try {
    const [row] = await db.select().from(checkouts).where(eq(checkouts.sessionId, sessionId)).limit(1)
    return row ? toCheckoutRecord(row) : null
  } catch (error) {
    wrapDbError('Failed to get checkout record', error)
  }
}

export async function markCheckoutStatus(
  sessionId: string,
  status: PendingCheckoutRecord['status'],
  details?: { paymentId?: string | null; charged?: string | null; netAmount?: string | null },
) {
  try {
    const updates: Partial<typeof checkouts.$inferInsert> = { status }
    if (details?.paymentId !== undefined) updates.paymentId = details.paymentId
    if (details?.charged !== undefined) updates.charged = details.charged
    if (details?.netAmount !== undefined) updates.netAmount = details.netAmount
    await db.update(checkouts).set(updates).where(eq(checkouts.sessionId, sessionId))
  } catch (error) {
    wrapDbError('Failed to update checkout status', error)
  }
}

export async function listCheckoutRecordsByUser(userId: string): Promise<PendingCheckoutRecord[]> {
  try {
    const rows = await db
      .select()
      .from(checkouts)
      .where(eq(checkouts.userId, userId))
      .orderBy(desc(checkouts.createdAt))
    return rows.map(toCheckoutRecord)
  } catch (error) {
    wrapDbError('Failed to list checkout records', error)
  }
}

/**
 * Extends a user's paid_until date idempotently for a verified payment reference.
 * Uses a PostgreSQL transaction and processed_payments PK lock to prevent double extensions.
 */
export async function extendSubscriptionById(
  userId: string,
  paymentRef: string,
  days: number,
): Promise<{ extended: boolean; account: Account | null }> {
  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId)).limit(1)
      if (!user) return { extended: false, account: null }

      const inserted = await tx
        .insert(processedPayments)
        .values({ paymentRef })
        .onConflictDoNothing()
        .returning({ paymentRef: processedPayments.paymentRef })

      if (inserted.length === 0) {
        return { extended: false, account: toAccount(user) }
      }

      const now = Date.now()
      const paidMs = user.paidUntil ? Date.parse(user.paidUntil) : 0
      const trialMs = Date.parse(user.trialEndsAt)
      const baseMs = Math.max(now, Number.isFinite(paidMs) ? paidMs : 0, Number.isFinite(trialMs) ? trialMs : 0)
      const nextPaidUntil = new Date(baseMs + days * 86_400_000).toISOString()

      const [updated] = await tx
        .update(users)
        .set({ paidUntil: nextPaidUntil })
        .where(eq(users.id, userId))
        .returning()

      return { extended: true, account: updated ? toAccount(updated) : toAccount(user) }
    })
  } catch (error) {
    wrapDbError('Failed to extend subscription', error)
  }
}

export async function listManagedUsers(actor: Account): Promise<ManagedUser[]> {
  try {
    const rows = await db.select().from(users).where(eq(users.shopId, actor.shopId)).orderBy(asc(users.createdAt))
    return rows.map(toManagedUser)
  } catch (error) {
    wrapDbError('Failed to list managed users', error)
  }
}

export async function createManagedUser(
  actor: Account,
  input: { name: string; phone: string; password: string; role: UserRole },
): Promise<{ ok: true; user: ManagedUser } | { ok: false; error: string }> {
  const actorRole: UserRole = actor.role ?? 'owner'
  if (actorRole !== 'owner' && actorRole !== 'manager') {
    return { ok: false, error: 'Seuls les propriétaires et gérants peuvent ajouter des caisses.' }
  }
  if (input.role === 'owner' && actorRole !== 'owner') {
    return { ok: false, error: 'Seul un propriétaire peut ajouter une caisse principale.' }
  }

  try {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.phone, input.phone)).limit(1)
    if (existing.length > 0) {
      return { ok: false, error: 'Un compte ou une caisse existe déjà avec ce numéro.' }
    }

    const passwordHash = await hashPassword(input.password)
    const [created] = await db
      .insert(users)
      .values({
        id: randomUUID(),
        shopId: actor.shopId,
        name: input.name.trim(),
        phone: input.phone,
        role: input.role,
        active: true,
        passwordHash,
        trialEndsAt: actor.subscription.trial_ends_at,
        paidUntil: actor.subscription.paid_until,
      })
      .returning()

    if (!created) return { ok: false, error: DB_UNAVAILABLE }
    return { ok: true, user: toManagedUser(created) }
  } catch (error) {
    wrapDbError('Failed to create managed user', error)
  }
}

export async function updateManagedUser(
  actor: Account,
  userId: string,
  input: { name?: string; role?: UserRole; active?: boolean; password?: string },
): Promise<{ ok: true; user: ManagedUser } | { ok: false; error: string }> {
  const actorRole: UserRole = actor.role ?? 'owner'
  if (actorRole !== 'owner' && actorRole !== 'manager') {
    return { ok: false, error: 'Vous n’avez pas les droits pour modifier cette caisse.' }
  }

  try {
    const [target] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.shopId, actor.shopId)))
      .limit(1)
    if (!target) {
      return { ok: false, error: 'Caisse introuvable.' }
    }

    const targetRole = normalizeUserRole(target.role)
    if (actorRole !== 'owner' && (targetRole === 'owner' || input.role === 'owner')) {
      return { ok: false, error: 'Seul un propriétaire peut gérer une caisse principale.' }
    }

    if (target.id === actor.id && input.active === false) {
      return { ok: false, error: 'Vous ne pouvez pas fermer votre propre session.' }
    }

    const nextRole = input.role ?? targetRole
    const nextActive = input.active ?? target.active
    if (targetRole === 'owner' && (nextRole !== 'owner' || !nextActive) && (await countActiveOwners(actor.shopId, target.id)) === 0) {
      return { ok: false, error: 'Au moins une caisse principale active doit rester.' }
    }

    const updates: Partial<typeof users.$inferInsert> = {}
    if (input.name !== undefined) updates.name = input.name.trim()
    if (input.role !== undefined) updates.role = input.role
    if (input.active !== undefined) updates.active = input.active
    if (input.password) {
      updates.passwordHash = await hashPassword(input.password)
    }

    const [updated] =
      Object.keys(updates).length > 0
        ? await db.update(users).set(updates).where(eq(users.id, userId)).returning()
        : [target]

    if (input.password || !nextActive) {
      await revokeUserSessions(target.id)
    }

    if (!updated) return { ok: false, error: DB_UNAVAILABLE }
    return { ok: true, user: toManagedUser(updated) }
  } catch (error) {
    wrapDbError('Failed to update managed user', error)
  }
}

export async function deleteManagedUser(
  actor: Account,
  userId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const actorRole: UserRole = actor.role ?? 'owner'
  if (actorRole !== 'owner' && actorRole !== 'manager') {
    return { ok: false, error: 'Vous n’avez pas les droits pour supprimer cette caisse.' }
  }
  if (userId === actor.id) {
    return { ok: false, error: 'Vous ne pouvez pas supprimer votre propre session.' }
  }

  try {
    const [target] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.shopId, actor.shopId)))
      .limit(1)
    if (!target) {
      return { ok: false, error: 'Caisse introuvable.' }
    }

    const targetRole = normalizeUserRole(target.role)
    if (targetRole === 'owner' && actorRole !== 'owner') {
      return { ok: false, error: 'Seul un propriétaire peut supprimer une caisse principale.' }
    }
    if (targetRole === 'owner' && (await countActiveOwners(actor.shopId, target.id)) === 0) {
      return { ok: false, error: 'Au moins une caisse principale active doit rester.' }
    }

    await revokeUserSessions(target.id)
    await db.delete(users).where(eq(users.id, target.id))
    return { ok: true }
  } catch (error) {
    wrapDbError('Failed to delete managed user', error)
  }
}
