import { relations } from 'drizzle-orm'
import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  shopId: text('shop_id').notNull(), // id of the account that created the shop; isolates merchants
  uid: text('uid').unique(),
  email: text('email'),
  name: text('name').notNull().default('Propriétaire'),
  phone: text('phone').notNull().unique(),
  role: text('role').notNull().default('owner'), // 'owner' | 'manager' | 'cashier'
  active: boolean('active').notNull().default(true),
  passwordHash: text('password_hash'),
  trialEndsAt: text('trial_ends_at').notNull(),
  paidUntil: text('paid_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const authAttempts = pgTable('auth_attempts', {
  key: text('key').primaryKey(),
  attempts: integer('attempts').notNull(),
  resetsAt: timestamp('resets_at').notNull(),
})

export const checkouts = pgTable('checkouts', {
  sessionId: text('session_id').primaryKey(),
  userId: text('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  checkoutUrl: text('checkout_url').notNull(),
  amount: text('amount').notNull(),
  currency: text('currency').notNull(),
  status: text('status').notNull().default('PENDING'), // 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED'
  kind: text('kind').notNull().default('checkout'), // 'checkout' | 'softpay'
  paymentId: text('payment_id'),
  charged: text('charged'),
  netAmount: text('net_amount'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const processedPayments = pgTable('processed_payments', {
  paymentRef: text('payment_ref').primaryKey(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  checkouts: many(checkouts),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}))

export const checkoutsRelations = relations(checkouts, ({ one }) => ({
  user: one(users, {
    fields: [checkouts.userId],
    references: [users.id],
  }),
}))
