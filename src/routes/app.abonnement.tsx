import { createFileRoute } from '@tanstack/react-router'
import { CalendarClock, CheckCircle2, CreditCard, Loader2, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/app/app-shell'
import { SubscriptionCard } from '@/components/app/subscription-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth-context'
import {
  listSubscriptionPayments,
  retrySubscriptionPayment,
  verifySubscriptionPayment,
  type SubscriptionPaymentItem,
} from '@/lib/billing.functions'
import {
  FREE_TRIAL_DAYS,
  MONTHLY_SUBSCRIPTION_XOF,
  SUBSCRIPTION_PERIOD_DAYS,
  formatSubscriptionDate,
  subscriptionHasAccess,
  subscriptionIsInTrial,
  subscriptionIsPaidActive,
} from '@/lib/subscriptions'

export const Route = createFileRoute('/app/abonnement')({
  head: () => ({ meta: [{ title: 'Abonnement — CAISSEBOKA242' }] }),
  component: SubscriptionPage,
})

function formatDateTime(iso: string) {
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts))
}

function daysRemaining(targetIso: string | null) {
  if (!targetIso) return 0
  const diff = Date.parse(targetIso) - Date.now()
  if (!Number.isFinite(diff) || diff <= 0) return 0
  return Math.ceil(diff / 86_400_000)
}

function StatusBadge({ status }: { status: SubscriptionPaymentItem['status'] }) {
  if (status === 'PAID') {
    return (
      <Badge variant="outline" className="border-success/30 text-success">
        SUCCESS
      </Badge>
    )
  }
  if (status === 'PENDING') {
    return (
      <Badge variant="outline" className="border-orange/40 text-orange">
        PENDING
      </Badge>
    )
  }
  if (status === 'CANCELLED') {
    return <Badge variant="secondary">CANCELLED</Badge>
  }
  return <Badge variant="destructive">FAILED</Badge>
}

function SubscriptionPage() {
  const { account, refresh } = useAuth()
  const [payments, setPayments] = useState<SubscriptionPaymentItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const loadPayments = useCallback(async () => {
    setHistoryError(null)
    try {
      const result = await listSubscriptionPayments()
      if (!result.ok) {
        setHistoryError(result.error)
        return
      }
      setPayments(result.payments)
    } catch {
      setHistoryError('Impossible de charger l’historique des paiements.')
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const result = await listSubscriptionPayments()
        if (!active) return
        if (!result.ok) {
          setHistoryError(result.error)
          return
        }
        setPayments(result.payments)
      } catch {
        if (active) setHistoryError('Impossible de charger l’historique des paiements.')
      } finally {
        if (active) setLoadingHistory(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  async function handleVerifyRow(item: SubscriptionPaymentItem) {
    setBusyId(item.id)
    try {
      const result = await verifySubscriptionPayment({ data: { sessionId: item.id } })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      if (result.status === 'paid') {
        toast.success(`Paiement confirmé (SUCCESS). Abonnement prolongé de ${SUBSCRIPTION_PERIOD_DAYS} jours.`)
        await refresh()
      } else if (result.status === 'pending') {
        toast.info('Paiement toujours en attente de confirmation Mobile Money.')
      } else if (result.status === 'cancelled') {
        toast.error('Ce paiement a été annulé.')
      } else {
        toast.error('Ce paiement a échoué.')
      }
      await loadPayments()
    } catch {
      toast.error('Impossible de vérifier ce paiement.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleRetryRow(item: SubscriptionPaymentItem) {
    setBusyId(item.id)
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : undefined
      const result = await retrySubscriptionPayment({ data: { sessionId: item.id, idempotencyKey } })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success('Nouvelle tentative envoyée sur votre téléphone.')
      await loadPayments()
    } catch {
      toast.error('Impossible de relancer ce paiement.')
    } finally {
      setBusyId(null)
    }
  }

  if (!account) return null

  const { subscription } = account
  const isPaid = subscriptionIsPaidActive(subscription)
  const isTrial = subscriptionIsInTrial(subscription)
  const hasAccess = subscriptionHasAccess(subscription)
  const activeExpiry = isPaid ? subscription.paid_until : subscription.trial_ends_at
  const totalWindow = isPaid ? SUBSCRIPTION_PERIOD_DAYS : FREE_TRIAL_DAYS
  const remaining = daysRemaining(activeExpiry)
  const progressValue = Math.min(100, Math.max(0, Math.round((remaining / totalWindow) * 100)))
  const expiryLabel = formatSubscriptionDate(activeExpiry)
  const paidCount = payments.filter((p) => p.status === 'PAID').length

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Abonnement"
        subtitle="Gérez et renouvelez votre forfait commerçant par Mobile Money via SasPay."
        actions={
          <Button type="button" variant="outline" size="sm" onClick={() => void Promise.all([refresh(), loadPayments()])}>
            <RefreshCw /> Actualiser
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Statut du forfait</CardTitle>
            <CalendarClock className="size-4 text-orange" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-2xl font-extrabold text-navy tabular">
                {remaining} jour{remaining > 1 ? 's' : ''}
              </p>
              {isPaid ? (
                <Badge variant="outline" className="border-success/30 text-success">
                  Actif
                </Badge>
              ) : isTrial ? (
                <Badge variant="outline" className="border-orange/40 text-orange">
                  Essai {FREE_TRIAL_DAYS} j
                </Badge>
              ) : (
                <Badge variant="destructive">Expiré</Badge>
              )}
            </div>
            <Progress value={progressValue} className="h-2" />
            <p className="text-xs text-muted-foreground">
              {hasAccess ? `Valable jusqu’au ${expiryLabel ?? '—'}` : 'Renouvelez maintenant pour réactiver la caisse.'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tarif mensuel</CardTitle>
            <CreditCard className="size-4 text-orange" />
          </CardHeader>
          <CardContent className="space-y-1.5">
            <p className="font-display text-2xl font-extrabold text-navy tabular">
              {MONTHLY_SUBSCRIPTION_XOF.toLocaleString('fr-FR')} <span className="text-base font-bold">XOF</span>
            </p>
            <p className="text-xs text-muted-foreground">
              Pour {SUBSCRIPTION_PERIOD_DAYS} jours · chaque renouvellement prolonge la date d’échéance actuelle.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Paiements confirmés</CardTitle>
            <ShieldCheck className="size-4 text-orange" />
          </CardHeader>
          <CardContent className="space-y-1.5">
            <p className="font-display text-2xl font-extrabold text-navy tabular">{paidCount}</p>
            <p className="text-xs text-muted-foreground">
              Compte {account.phone} · activation uniquement sur statut <strong>SUCCESS</strong> vérifié.
            </p>
          </CardContent>
        </Card>
      </div>

      <SubscriptionCard returnPath="/app/abonnement" onPaymentChange={() => void loadPayments()} />

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-navy">Historique des renouvellements</CardTitle>
          <CardDescription>
            Suivez l’état vérifié de vos paiements SasPay (Softpay Mobile Money et pages hébergées).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {historyError && (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {historyError}
            </p>
          )}
          {loadingHistory ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
              <CheckCircle2 className="size-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm font-medium text-navy">Aucun paiement enregistré pour le moment</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Vos demandes de renouvellement Softpay et leur statut de vérification SasPay apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Canal</TableHead>
                    <TableHead>Référence</TableHead>
                    <TableHead className="text-right">Facturé</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap text-sm">{formatDateTime(item.createdAt)}</TableCell>
                      <TableCell className="text-sm">
                        {item.kind === 'softpay' ? 'Softpay Mobile Money' : 'Page SasPay'}
                      </TableCell>
                      <TableCell className="max-w-[14rem] truncate font-mono text-xs text-muted-foreground">
                        {item.paymentId ?? item.id}
                      </TableCell>
                      <TableCell className="text-right text-sm tabular">
                        {item.charged ?? item.amount} {item.currency}
                      </TableCell>
                      <TableCell className="text-right text-sm tabular text-muted-foreground">
                        {item.netAmount ? `${item.netAmount} ${item.currency}` : '—'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {item.status === 'PENDING' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyId !== null}
                            onClick={() => void handleVerifyRow(item)}
                          >
                            {busyId === item.id ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                            Vérifier
                          </Button>
                        )}
                        {item.status === 'FAILED' && item.kind === 'softpay' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyId !== null}
                            onClick={() => void handleRetryRow(item)}
                          >
                            {busyId === item.id ? <Loader2 className="animate-spin" /> : <RotateCcw />}
                            Réessayer
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
