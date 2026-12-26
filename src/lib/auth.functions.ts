import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { isValidPassword, isValidPhone, normalizePhone } from './auth-validation.ts'
import {
  closeSession,
  createAccount,
  openSession,
  openSessionFromFirebaseToken,
  readAccount,
} from './auth.server.ts'

const phone = z.string().max(40).refine(isValidPhone).transform(normalizePhone)

const signInSchema = z.object({ phone, password: z.string().min(1).max(200) })
const signUpSchema = z.object({ phone, password: z.string().max(200).refine(isValidPassword) })
const googleSignInSchema = z.object({ idToken: z.string().min(20).max(4096) })

/** Journalise la cause côté serveur sans transmettre les détails de la base au navigateur. */
async function guarded<T>(action: () => Promise<T>) {
  try {
    return await action()
  } catch (error) {
    console.error('Échec du service de comptes', error)
    // eslint-disable-next-line preserve-caught-error -- la cause ne doit pas atteindre le navigateur
    throw new Error('Le service de comptes est momentanément indisponible. Réessayez.')
  }
}

export const getAccount = createServerFn({ method: 'GET' }).handler(() => guarded(readAccount))

export const signUp = createServerFn({ method: 'POST' })
  .validator(signUpSchema)
  .handler(({ data }) => guarded(() => createAccount(data.phone, data.password)))

export const signIn = createServerFn({ method: 'POST' })
  .validator(signInSchema)
  .handler(({ data }) => guarded(() => openSession(data.phone, data.password)))

export const signInWithGoogle = createServerFn({ method: 'POST' })
  .validator(googleSignInSchema)
  .handler(({ data }) => guarded(() => openSessionFromFirebaseToken(data.idToken)))

export const signOut = createServerFn({ method: 'POST' }).handler(() => guarded(closeSession))
