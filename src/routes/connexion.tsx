import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, KeyRound, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Logo } from '@/components/app/logo'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { isValidPassword, isValidPhone, normalizePhone } from '@/lib/auth-validation'
import { supabase } from '@/lib/supabase'

export const Route = createFileRoute('/connexion')({
  head: () => ({ meta: [{ title: 'Connexion — CAISSEBOKA242' }] }),
  component: AuthPage,
})

type AuthMode = 'signin' | 'signup'

function AuthPage() {
  const navigate = useNavigate()
  const { session, error: sessionError } = useAuth()
  const [mode, setMode] = useState<AuthMode>('signin')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (session) void navigate({ to: '/app', replace: true })
  }, [session, navigate])

  async function submitCredentials(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const normalizedPhone = normalizePhone(phone)
    if (!isValidPhone(normalizedPhone)) {
      setError('Saisissez un numéro au format international, par exemple +242061234567.')
      return
    }
    if (mode === 'signup' && !isValidPassword(password)) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    if (!supabase) {
      setError('Le service de comptes n’est pas configuré.')
      return
    }

    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          phone: normalizedPhone,
          password,
        })
        if (signUpError) throw signUpError
        if (!data.session) {
          setError(
            'La confirmation par SMS est encore activée dans Supabase. Désactivez la confirmation du téléphone dans les paramètres Auth pour créer un compte sans code SMS.',
          )
          return
        }
        await navigate({ to: '/app', replace: true })
        return
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        phone: normalizedPhone,
        password,
      })
      if (signInError) throw signInError
      await navigate({ to: '/app', replace: true })
    } catch (authError) {
      setError(
        authError instanceof Error ? authError.message : 'La demande a échoué. Vérifiez votre numéro et réessayez.',
      )
    } finally {
      setBusy(false)
    }
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setPassword('')
    setError(null)
  }

  const displayedError = error ?? sessionError

  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-content items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" aria-label="Retour à l’accueil">
          <Logo />
        </Link>
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <ArrowLeft /> Accueil
          </Link>
        </Button>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <Card className="w-full max-w-md gap-5">
          <CardHeader className="space-y-2">
            <CardTitle className="font-display text-2xl text-navy">
              {mode === 'signin' ? 'Connexion' : 'Créer un compte'}
            </CardTitle>
            <CardDescription>Connectez-vous à votre caisse avec votre numéro de téléphone.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {!supabase ? (
              <Alert>
                <KeyRound />
                <AlertTitle>Configuration requise</AlertTitle>
                <AlertDescription>
                  Ajoutez <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_ANON_KEY</code> dans les variables
                  d’environnement du site Netlify, puis activez la connexion par téléphone dans Supabase Auth et
                  désactivez la confirmation du téléphone pour ne pas demander de code SMS.
                </AlertDescription>
              </Alert>
            ) : (
              <>
                {displayedError && (
                  <Alert variant="destructive">
                    <AlertTitle>Impossible de continuer</AlertTitle>
                    <AlertDescription>{displayedError}</AlertDescription>
                  </Alert>
                )}
                <div className="grid grid-cols-2 rounded-lg bg-muted p-1">
                  <ModeButton active={mode === 'signin'} onClick={() => switchMode('signin')}>
                    Se connecter
                  </ModeButton>
                  <ModeButton active={mode === 'signup'} onClick={() => switchMode('signup')}>
                    Créer un compte
                  </ModeButton>
                </div>

                <form onSubmit={submitCredentials} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone-number">Numéro de téléphone</Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="phone-number"
                        type="tel"
                        autoComplete="tel"
                        placeholder="+242 06 123 45 67"
                        className="pl-9"
                        required
                        value={phone}
                        onChange={(event) => setPhone(event.currentTarget.value)}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Utilisez le format international avec l’indicatif du pays.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Mot de passe</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      minLength={mode === 'signup' ? 8 : undefined}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.currentTarget.value)}
                    />
                    {mode === 'signup' && <p className="text-xs text-muted-foreground">8 caractères minimum.</p>}
                  </div>
                  <Button type="submit" className="w-full bg-orange text-white hover:bg-orange/90" disabled={busy}>
                    {busy ? 'Veuillez patienter…' : mode === 'signup' ? 'Créer mon compte' : 'Se connecter'}
                  </Button>
                </form>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-md px-2 py-2 text-sm font-medium transition-colors ${
        active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {children}
    </button>
  )
}
