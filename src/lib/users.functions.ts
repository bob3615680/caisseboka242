import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import type { ManagedUser } from './auth-types'
import { isValidPassword, isValidPhone, normalizePhone } from './auth-validation'
import {
  createManagedUser,
  deleteManagedUser,
  listManagedUsers,
  readAccount,
  updateManagedUser,
  verifySameOrigin,
} from './auth.server'

const roleSchema = z.enum(['owner', 'manager', 'cashier'])
const phoneSchema = z
  .string()
  .trim()
  .max(40)
  .refine(isValidPhone, 'Numéro invalide. Utilisez le format international (ex. +242061234567).')
  .transform(normalizePhone)

const addUserSchema = z.object({
  name: z.string().trim().min(2, 'Saisissez un nom (2 caractères minimum).').max(80),
  phone: phoneSchema,
  password: z.string().max(200).refine(isValidPassword, 'Le mot de passe doit contenir au moins 8 caractères.'),
  role: roleSchema,
})

const editUserSchema = z.object({
  userId: z.string().uuid('Identifiant utilisateur invalide.'),
  name: z.string().trim().min(2, 'Saisissez un nom (2 caractères minimum).').max(80).optional(),
  role: roleSchema.optional(),
  active: z.boolean().optional(),
  password: z
    .string()
    .max(200)
    .optional()
    .refine((val) => !val || isValidPassword(val), 'Le nouveau mot de passe doit contenir au moins 8 caractères.'),
})

const removeUserSchema = z.object({
  userId: z.string().uuid('Identifiant utilisateur invalide.'),
})

export const listTeamUsers = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ ok: true; users: ManagedUser[] } | { ok: false; error: string }> => {
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour consulter les caisses.' }
    return { ok: true, users: await listManagedUsers(account) }
  },
)

export const addTeamUser = createServerFn({ method: 'POST' })
  .validator(addUserSchema)
  .handler(async ({ data }): Promise<{ ok: true; user: ManagedUser } | { ok: false; error: string }> => {
    if (!verifySameOrigin()) return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour ajouter une caisse.' }
    return createManagedUser(account, data)
  })

export const editTeamUser = createServerFn({ method: 'POST' })
  .validator(editUserSchema)
  .handler(async ({ data }): Promise<{ ok: true; user: ManagedUser } | { ok: false; error: string }> => {
    if (!verifySameOrigin()) return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour modifier cette caisse.' }
    return updateManagedUser(account, data.userId, {
      name: data.name,
      role: data.role,
      active: data.active,
      password: data.password || undefined,
    })
  })

export const removeTeamUser = createServerFn({ method: 'POST' })
  .validator(removeUserSchema)
  .handler(async ({ data }): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!verifySameOrigin()) return { ok: false, error: 'Requête refusée (origine non autorisée).' }
    const account = await readAccount()
    if (!account) return { ok: false, error: 'Connectez-vous pour supprimer cette caisse.' }
    return await deleteManagedUser(account, data.userId)
  })
