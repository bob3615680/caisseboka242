import { createServerFn } from '@tanstack/react-start'
import { desc, eq, inArray, sql } from 'drizzle-orm'

import { db } from '../db/index.ts'
import { checkouts, processedPayments, sessions, users } from '../db/schema.ts'
import { readAccount } from './auth.server.ts'

const MAX_ROWS = 200

export interface AdminUserRow {
  id: string
  name: string
  email: string | null
  phone: string
  role: string
  active: boolean
  trialEndsAt: string
  paidUntil: string | null
  createdAt: string
}

export interface AdminSessionRow {
  tokenPreview: string
  userId: string
  userName: string
  userPhone: string
  userRole: string
  expiresAt: string
  createdAt: string
  expired: boolean
}

export interface AdminCheckoutRow {
  sessionId: string
  userId: string
  userPhone: string
  amount: string
  currency: string
  status: string
  kind: string
  paymentId: string | null
  charged: string | null
  netAmount: string | null
  createdAt: string
}

export interface AdminProcessedPaymentRow {
  paymentRef: string
  createdAt: string
}

export interface AdminOverviewData {
  counts: {
    users: number
    sessions: number
    checkouts: number
    processedPayments: number
  }
  users: AdminUserRow[]
  sessions: AdminSessionRow[]
  checkouts: AdminCheckoutRow[]
  processedPayments: AdminProcessedPaymentRow[]
}

export type AdminOverviewResult =
  | { ok: true; data: AdminOverviewData }
  | { ok: false; error: string; forbidden?: boolean }

export const getAdminOverview = createServerFn({ method: 'GET' }).handler(async (): Promise<AdminOverviewResult> => {
  const account = await readAccount()
  if (!account) {
    return { ok: false, forbidden: true, error: 'Connectez-vous avec un compte propriétaire.' }
  }
  if ((account.role ?? 'owner') !== 'owner') {
    return { ok: false, forbidden: true, error: 'Accès réservé au propriétaire de la boutique.' }
  }

  // Any visitor can create an owner account, so owners only ever see their own shop.
  const inShop = eq(users.shopId, account.shopId)
  const shopPaymentRefs = db
    .select({ paymentRef: sql<string>`${checkouts.paymentId}` })
    .from(checkouts)
    .innerJoin(users, eq(checkouts.userId, users.id))
    .where(inShop)
  const paidByShop = inArray(processedPayments.paymentRef, shopPaymentRefs)

  try {
    const [
      userCountRows,
      sessionCountRows,
      checkoutCountRows,
      paymentCountRows,
      userRows,
      sessionRows,
      checkoutRows,
      paymentRows,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users).where(inShop),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(inShop),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(checkouts)
        .innerJoin(users, eq(checkouts.userId, users.id))
        .where(inShop),
      db.select({ count: sql<number>`count(*)::int` }).from(processedPayments).where(paidByShop),
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          phone: users.phone,
          role: users.role,
          active: users.active,
          trialEndsAt: users.trialEndsAt,
          paidUntil: users.paidUntil,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(inShop)
        .orderBy(desc(users.createdAt))
        .limit(MAX_ROWS),
      db
        .select({
          tokenHash: sessions.tokenHash,
          userId: sessions.userId,
          userName: users.name,
          userPhone: users.phone,
          userRole: users.role,
          expiresAt: sessions.expiresAt,
          createdAt: sessions.createdAt,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(inShop)
        .orderBy(desc(sessions.createdAt))
        .limit(MAX_ROWS),
      db
        .select({
          sessionId: checkouts.sessionId,
          userId: checkouts.userId,
          userPhone: users.phone,
          amount: checkouts.amount,
          currency: checkouts.currency,
          status: checkouts.status,
          kind: checkouts.kind,
          paymentId: checkouts.paymentId,
          charged: checkouts.charged,
          netAmount: checkouts.netAmount,
          createdAt: checkouts.createdAt,
        })
        .from(checkouts)
        .innerJoin(users, eq(checkouts.userId, users.id))
        .where(inShop)
        .orderBy(desc(checkouts.createdAt))
        .limit(MAX_ROWS),
      db
        .select({
          paymentRef: processedPayments.paymentRef,
          createdAt: processedPayments.createdAt,
        })
        .from(processedPayments)
        .where(paidByShop)
        .orderBy(desc(processedPayments.createdAt))
        .limit(MAX_ROWS),
    ])

    const nowMs = Date.now()

    return {
      ok: true,
      data: {
        counts: {
          users: userCountRows[0]?.count ?? 0,
          sessions: sessionCountRows[0]?.count ?? 0,
          checkouts: checkoutCountRows[0]?.count ?? 0,
          processedPayments: paymentCountRows[0]?.count ?? 0,
        },
        users: userRows.map((row) => ({
          id: row.id,
          name: row.name,
          email: row.email,
          phone: row.phone,
          role: row.role,
          active: row.active,
          trialEndsAt: row.trialEndsAt,
          paidUntil: row.paidUntil,
          createdAt: row.createdAt.toISOString(),
        })),
        sessions: sessionRows.map((row) => ({
          tokenPreview: `${row.tokenHash.slice(0, 8)}…`,
          userId: row.userId,
          userName: row.userName,
          userPhone: row.userPhone,
          userRole: row.userRole,
          expiresAt: row.expiresAt.toISOString(),
          createdAt: row.createdAt.toISOString(),
          expired: row.expiresAt.getTime() <= nowMs,
        })),
        checkouts: checkoutRows.map((row) => ({
          sessionId: row.sessionId,
          userId: row.userId,
          userPhone: row.userPhone,
          amount: row.amount,
          currency: row.currency,
          status: row.status,
          kind: row.kind,
          paymentId: row.paymentId,
          charged: row.charged,
          netAmount: row.netAmount,
          createdAt: row.createdAt.toISOString(),
        })),
        processedPayments: paymentRows.map((row) => ({
          paymentRef: row.paymentRef,
          createdAt: row.createdAt.toISOString(),
        })),
      },
    }
  } catch (error) {
    console.error('Admin overview query failed:', error)
    return { ok: false, error: 'Impossible de charger les données pour le moment.' }
  }
})
