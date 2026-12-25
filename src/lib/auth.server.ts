import { createHash, randomBytes } from 'node:crypto'

import { getDatabase } from '@netlify/database'
import { deleteCookie, getCookie, getRequestHeader, getRequestUrl, setCookie } from '@tanstack/react-start/server'

import type { Account, AuthResult } from './auth-types'
import { hashPassword, verifyPassword } from './password.server'

const SESSION_COOKIE = 'cb242_session'
const SESSION_DAYS = 30
const TOO_MANY_ATTEMPTS = 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'

interface AccountRow {
  id: string
  phone: string
  trial_ends_at: Date | string
  paid_until: Date | string | null
}

function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    phone: row.phone,
    subscription: {
      trial_ends_at: new Date(row.trial_ends_at).toISOString(),
      paid_until: row.paid_until ? new Date(row.paid_until).toISOString() : null,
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
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: getRequestUrl().hostname !== 'localhost',
  }
}

function writeSessionCookie(session: ReturnType<typeof newSession>) {
  setCookie(SESSION_COOKIE, session.token, { ...cookieOptions(), expires: session.expiresAt })
}

function clientIp() {
  return getRequestHeader('x-nf-client-connection-ip') ?? 'inconnue'
}

/** Compte la tentative et indique si la limite de la période est respectée. */
async function withinLimit(key: string, limit: number, minutes: number) {
  const { sql } = getDatabase()
  const resetsAt = new Date(Date.now() + minutes * 60_000).toISOString()
  const [row] = (await sql`
    INSERT INTO auth_attempts AS a (key, attempts, resets_at)
    VALUES (${key}, 1, ${resetsAt}::timestamptz)
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE WHEN a.resets_at <= now() THEN 1 ELSE a.attempts + 1 END,
      resets_at = CASE WHEN a.resets_at <= now() THEN excluded.resets_at ELSE a.resets_at END
    RETURNING attempts
  `) as unknown as { attempts: number }[]
  return row.attempts <= limit
}

export async function readAccount(): Promise<Account | null> {
  const token = getCookie(SESSION_COOKIE)
  if (!token) return null

  const { sql } = getDatabase()
  const [row] = (await sql`
    SELECT u.id, u.phone, s.trial_ends_at, s.paid_until
    FROM sessions
    JOIN users u ON u.id = sessions.user_id
    JOIN subscriptions s ON s.user_id = u.id
    WHERE sessions.token_hash = ${hashToken(token)} AND sessions.expires_at > now()
  `) as unknown as AccountRow[]
  if (!row) {
    deleteCookie(SESSION_COOKIE, cookieOptions())
    return null
  }
  return toAccount(row)
}

export async function createAccount(phone: string, password: string): Promise<AuthResult> {
  // Limite large : beaucoup de clients mobiles partagent la même adresse IP.
  if (!(await withinLimit(`signup:${clientIp()}`, 30, 60))) return { ok: false, error: TOO_MANY_ATTEMPTS }

  const { sql } = getDatabase()
  const passwordHash = await hashPassword(password)
  const session = newSession()
  // Une seule instruction : compte, essai et session sont créés ensemble ou pas du tout.
  const [row] = (await sql`
    WITH new_user AS (
      INSERT INTO users (phone, password_hash) VALUES (${phone}, ${passwordHash})
      ON CONFLICT (phone) DO NOTHING
      RETURNING id, phone
    ), new_subscription AS (
      INSERT INTO subscriptions (user_id) SELECT id FROM new_user
      RETURNING user_id, trial_ends_at, paid_until
    ), new_session AS (
      INSERT INTO sessions (token_hash, user_id, expires_at)
      SELECT ${session.tokenHash}, id, ${session.expiresAt.toISOString()}::timestamptz FROM new_user
    )
    SELECT u.id, u.phone, s.trial_ends_at, s.paid_until
    FROM new_user u JOIN new_subscription s ON s.user_id = u.id
  `) as unknown as AccountRow[]
  if (!row) return { ok: false, error: 'Un compte existe déjà avec ce numéro. Connectez-vous.' }

  writeSessionCookie(session)
  return { ok: true, account: toAccount(row) }
}

export async function openSession(phone: string, password: string): Promise<AuthResult> {
  const deviceKey = `signin:${phone}:${clientIp()}`
  if (!(await withinLimit(deviceKey, 8, 15)) || !(await withinLimit(`signin:${phone}`, 40, 15))) {
    return { ok: false, error: TOO_MANY_ATTEMPTS }
  }

  const { sql } = getDatabase()
  const [row] = (await sql`
    SELECT u.id, u.phone, u.password_hash, s.trial_ends_at, s.paid_until
    FROM users u JOIN subscriptions s ON s.user_id = u.id
    WHERE u.phone = ${phone}
  `) as unknown as (AccountRow & { password_hash: string })[]
  if (!(await verifyPassword(password, row?.password_hash ?? null))) {
    return { ok: false, error: 'Numéro ou mot de passe incorrect.' }
  }

  const session = newSession()
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${session.tokenHash}, ${row.id}, ${session.expiresAt.toISOString()}::timestamptz)
  `
  writeSessionCookie(session)
  await sql`DELETE FROM auth_attempts WHERE key = ${deviceKey} OR resets_at <= now()`
  await sql`DELETE FROM sessions WHERE expires_at <= now()`
  return { ok: true, account: toAccount(row) }
}

export async function closeSession() {
  const token = getCookie(SESSION_COOKIE)
  if (token) {
    const { sql } = getDatabase()
    await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`
  }
  deleteCookie(SESSION_COOKIE, cookieOptions())
}
