import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import type { Account, AuthResult } from './auth-types'
import * as authApi from './auth.functions'

interface Credentials {
  phone: string
  password: string
}

interface AuthContextValue {
  account: Account | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  signIn: (credentials: Credentials) => Promise<AuthResult>
  signUp: (credentials: Credentials) => Promise<AuthResult>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const UNREACHABLE = 'Impossible de joindre le service de comptes. Vérifiez votre connexion et réessayez.'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const nextAccount = await authApi.getAccount()
      setAccount(nextAccount)
      setError(null)
    } catch {
      setError(UNREACHABLE)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // L'état n'est modifié qu'après la réponse du serveur.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  async function authenticate(request: Promise<AuthResult>) {
    const result = await request
    if (result.ok) {
      setAccount(result.account)
      setError(null)
    }
    return result
  }

  async function signOut() {
    await authApi.signOut()
    setAccount(null)
  }

  return (
    <AuthContext.Provider
      value={{
        account,
        loading,
        error,
        refresh,
        signIn: (data) => authenticate(authApi.signIn({ data })),
        signUp: (data) => authenticate(authApi.signUp({ data })),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return context
}
