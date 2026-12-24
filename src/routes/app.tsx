import { Outlet, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { AppShell, SignOutButton } from '@/components/app/app-shell'
import { LogoMark } from '@/components/app/logo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import {
  FREE_TRIAL_DAYS,
  MONTHLY_SUBSCRIPTION_XOF,
  subscriptionHasAccess,
  subscriptionIsInTrial,
  useSubscription,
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
  const { session, loading } = useAuth()
  const {
    subscription,
    loading: subscriptionLoading,
    error: subscriptionError,
    refresh: refreshSubscription,
  } = useSubscription(session?.user.id ?? null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading && !session) void navigate({ to: '/connexion', replace: true })
  }, [loading, session, navigate])

  if (loading || !session) return <AppLoading />
  if (subscriptionLoading) return <AppLoading />
  if (subscriptionError) {
    return (
      <SubscriptionMessage
        title="Impossible de vérifier l’abonnement"
        description={subscriptionError}
        onRefresh={refreshSubscription}
      />
    )
  }
  if (!subscription || !subscriptionHasAccess(subscription)) {
    return (
      <SubscriptionMessage
        title="Paiement requis"
        description="Votre essai gratuit de 7 jours est terminé. L’abonnement coûte 5 000 XOF par mois. Après le paiement, contactez l’administrateur pour activer votre accès."
        onRefresh={refreshSubscription}
      />
    )
  }

  return (
    <AppShell>
      {subscriptionIsInTrial(subscription) && (
        <div className="border-b bg-orange/10 px-4 py-3 text-center text-sm text-navy">
          Essai gratuit de {FREE_TRIAL_DAYS} jours — après l’essai, l’abonnement coûte{' '}
          {MONTHLY_SUBSCRIPTION_XOF.toLocaleString('fr-FR')} XOF par mois.
        </div>
      )}
      <Outlet />
    </AppShell>
  )
}

function SubscriptionMessage({
  title,
  description,
  onRefresh,
}: {
  title: string
  description: string
  onRefresh: () => void
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-lg space-y-5 rounded-xl border bg-card p-6 text-center shadow-sm">
        <LogoMark className="mx-auto size-14" />
        <h1 className="text-2xl font-extrabold text-navy">{title}</h1>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        <p className="text-sm text-muted-foreground">
          Vérifiez de nouveau après confirmation du paiement par l’administrateur.
        </p>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <Button type="button" onClick={onRefresh}>
            Vérifier mon abonnement
          </Button>
          <SignOutButton />
        </div>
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
