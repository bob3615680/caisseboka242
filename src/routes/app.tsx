import { Link, Outlet, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { AppShell, SignOutButton } from '@/components/app/app-shell'
import { LogoMark } from '@/components/app/logo'
import { SubscriptionCard } from '@/components/app/subscription-card'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import {
  FREE_TRIAL_DAYS,
  MONTHLY_SUBSCRIPTION_XOF,
  subscriptionHasAccess,
  subscriptionIsInTrial,
} from '@/lib/subscriptions'

export const Route = createFileRoute('/app')({
  // L'espace caisse vit sur l'appareil (ventes locales, mode hors ligne) :
  // il est rendu uniquement dans le navigateur.
  ssr: false,
  pendingComponent: AppLoading,
  head: () => ({ meta: [{ title: 'Caisse — CAISSEBOKA242' }] }),
  component: ProtectedApp,
})

function ProtectedApp() {
  const { account, loading, error, refresh } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && !error && !account) void navigate({ to: '/connexion', replace: true })
  }, [loading, error, account, navigate])

  if (!account) {
    if (!error) return <AppLoading />
    return (
      <AccessMessage title="Impossible de vérifier votre compte" description={error}>
        <Button type="button" onClick={() => void refresh()}>
          Réessayer
        </Button>
      </AccessMessage>
    )
  }

  const { subscription } = account
  if (!subscriptionHasAccess(subscription)) {
    return (
      <AccessMessage
        title="Paiement requis"
        description="Votre essai gratuit de 7 jours est terminé. Réglez votre abonnement mensuel de 5 000 XOF via SasPay (Mobile Money ou carte) pour retrouver l’accès à votre caisse."
      >
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <SubscriptionCard returnPath="/app" />
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button type="button" variant="outline" onClick={() => void refresh()}>
            Actualiser mon compte
          </Button>
          <SignOutButton />
        </div>
      </AccessMessage>
    )
  }

  return (
    <AppShell>
      {subscriptionIsInTrial(subscription) && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b bg-orange/10 px-4 py-2.5 text-center text-sm text-navy">
          <span>
            Essai gratuit de {FREE_TRIAL_DAYS} jours — après l’essai, l’abonnement coûte{' '}
            {MONTHLY_SUBSCRIPTION_XOF.toLocaleString('fr-FR')} XOF par mois.
          </span>
          <Link to="/app/abonnement" className="font-semibold text-orange underline-offset-4 hover:underline">
            Gérer / renouveler
          </Link>
        </div>
      )}
      <Outlet />
    </AppShell>
  )
}

function AccessMessage({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-xl space-y-5 rounded-xl border bg-card p-6 text-center shadow-sm">
        <LogoMark className="mx-auto size-14" />
        <h1 className="text-2xl font-extrabold text-navy">{title}</h1>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        <div className="flex flex-col items-center justify-center gap-2">{children}</div>
      </div>
    </main>
  )
}

function AppLoading() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
      <LogoMark className="size-14 animate-pulse motion-reduce:animate-none" />
      <p className="text-sm font-medium text-muted-foreground">Ouverture de la caisse…</p>
    </div>
  )
}
