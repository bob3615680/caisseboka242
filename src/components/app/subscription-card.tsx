import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth-context'
import {
  cancelSubscriptionCheckout,
  confirmSubscriptionOtp,
  getBillingStatus,
  listPaymentCountries,
  retrySubscriptionPayment,
  startSoftpaySubscription,
  startSubscriptionCheckout,
  verifySubscriptionPayment,
  type BillingStatus,
} from '@/lib/billing.functions'
import type { SasPayCountry } from '@/lib/saspay.server'
import {
  FREE_TRIAL_DAYS,
  MONTHLY_SUBSCRIPTION_XOF,
  SUBSCRIPTION_PERIOD_DAYS,
  formatSubscriptionDate,
  subscriptionHasAccess,
  subscriptionIsInTrial,
  subscriptionIsPaidActive,
} from '@/lib/subscriptions'

const PENDING_SESSION_KEY = 'cb242_saspay_pending_session'
const POLL_INTERVAL_MS = 8_000
const MAX_POLL_ATTEMPTS = 35

interface StoredPendingSession {
  sessionId: string
  kind: 'checkout' | 'softpay'
}

const PHONE_PLACEHOLDERS: Record<string, string> = {
  BF: '+22670000000',
  BJ: '+2290197505050',
  CD: '+243810000000',
  CG: '+242061234567',
  CI: '+2250700000000',
  CM: '+237670000000',
  GA: '+24107000000',
  GN: '+224620000000',
  ML: '+22370000000',
  NE: '+22790000000',
  SN: '+221770000000',
  TG: '+22890000000',
  XC: '+243810000000',
}

function cleanPhoneInput(raw: string): string {
  const compact = raw.trim().replace(/[\s\-().\u00A0]/g, '')
  return compact.startsWith('00') ? `+${compact.slice(2)}` : compact
}

function isSafeSasPayHref(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return host === 'saspay.me' || host.endsWith('.saspay.me')
  } catch {
    return false
  }
}

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return undefined
}

function savePendingSession(pending: StoredPendingSession) {
  try {
    window.sessionStorage.setItem(PENDING_SESSION_KEY, JSON.stringify(pending))
  } catch {
    /* ignore storage errors */
  }
}

function readPendingSession(): StoredPendingSession | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredPendingSession>
    if (
      typeof parsed.sessionId === 'string' &&
      /^[A-Za-z0-9_-]{8,120}$/.test(parsed.sessionId) &&
      (parsed.kind === 'checkout' || parsed.kind === 'softpay')
    ) {
      return { sessionId: parsed.sessionId, kind: parsed.kind }
    }
  } catch {
    /* ignore malformed storage */
  }
  return null
}

function clearPendingStorage() {
  try {
    window.sessionStorage.removeItem(PENDING_SESSION_KEY)
  } catch {
    /* ignore storage errors */
  }
}

export function SubscriptionCard({
  returnPath,
  onPaymentChange,
}: {
  returnPath: '/app' | '/app/abonnement' | '/app/parametres'
  onPaymentChange?: () => void
}) {
  const { account, refresh } = useAuth()
  const [billing, setBilling] = useState<BillingStatus | null>(null)
  const [mode, setMode] = useState<'checkout' | 'softpay'>('softpay')
  const [countries, setCountries] = useState<SasPayCountry[]>([])
  const [selectedCountry, setSelectedCountry] = useState('')
  const [selectedNetwork, setSelectedNetwork] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerPhone, setCustomerPhone] = useState(account?.phone ?? '')
  const [otpInput, setOtpInput] = useState('')
  const [postPushOtp, setPostPushOtp] = useState('')
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
  const [pending, setPending] = useState<StoredPendingSession | null>(null)
  const [failedPayment, setFailedPayment] = useState<StoredPendingSession | null>(null)
  const [busy, setBusy] = useState<'start' | 'verify' | 'cancel' | 'retry' | 'otp' | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'error' | 'success'; text: string } | null>(null)
  const idempotencyKeyRef = useRef<string | undefined>(undefined)

  const checkPayment = useCallback(
    async (target: StoredPendingSession, silentWhenPending = false): Promise<{ retryAfterMs?: number; done: boolean }> => {
      setBusy('verify')
      if (!silentWhenPending) setFeedback(null)
      try {
        const result = await verifySubscriptionPayment({ data: { sessionId: target.sessionId } })
        if (!result.ok) {
          setFeedback({ tone: 'error', text: result.error })
          return {
            done: false,
            retryAfterMs: result.retryAfterSeconds ? result.retryAfterSeconds * 1000 : undefined,
          }
        }
        if (result.status === 'paid') {
          clearPendingStorage()
          setPending(null)
          setFailedPayment(null)
          setCheckoutUrl(null)
          await refresh()
          onPaymentChange?.()
          const msg = `Paiement confirmé. Votre abonnement est actif pour ${SUBSCRIPTION_PERIOD_DAYS} jours supplémentaires.`
          setFeedback({ tone: 'success', text: msg })
          toast.success(msg)
          return { done: true }
        }
        if (result.status === 'failed' || result.status === 'cancelled') {
          clearPendingStorage()
          setPending(null)
          setCheckoutUrl(null)
          setFailedPayment(target.kind === 'softpay' && result.status === 'failed' ? target : null)
          onPaymentChange?.()
          setFeedback({
            tone: 'error',
            text:
              result.status === 'cancelled'
                ? 'La session de paiement a été annulée. Vous pouvez en créer une nouvelle.'
                : 'Le paiement a échoué ou a expiré. Vous pouvez réessayer.',
          })
          return { done: true }
        }
        if (!silentWhenPending) {
          setFeedback({
            tone: 'info',
            text: 'Paiement encore en attente. La vérification automatique continue et activera l’abonnement dès réception de SUCCESS.',
          })
        }
        return { done: false }
      } catch {
        if (!silentWhenPending) {
          setFeedback({ tone: 'error', text: 'Impossible de vérifier le paiement pour le moment.' })
        }
        return { done: false }
      } finally {
        setBusy(null)
      }
    },
    [refresh, onPaymentChange],
  )

  useEffect(() => {
    let active = true
    const saved = readPendingSession()

    void (async () => {
      try {
        const status = await getBillingStatus()
        if (!active) return
        setBilling(status)
        if (saved) setPending(saved)
      } catch {
        if (!active) return
        setBilling({
          configured: false,
          env: null,
          amount: MONTHLY_SUBSCRIPTION_XOF,
          currency: 'XOF',
          periodDays: SUBSCRIPTION_PERIOD_DAYS,
        })
        if (saved) setPending(saved)
      }
    })()

    void (async () => {
      try {
        const countryResult = await listPaymentCountries()
        if (!active || !countryResult.ok || countryResult.countries.length === 0) return
        setCountries(countryResult.countries)
        const preferred = countryResult.countries.find((c) => c.code === 'CG') ?? countryResult.countries[0]
        setSelectedCountry(preferred.code)
        setSelectedNetwork(preferred.networks[0]?.code ?? '')
      } catch {
        /* keep billing status unaffected if network directory lookup fails */
      }
    })()

    return () => {
      active = false
    }
  }, [])

  // Without webhooks, poll GET /payments/{payment_id}/verify/ gently (8s interval, 429 backoff, tab focus).
  useEffect(() => {
    if (!pending) return
    let stopped = false
    let attempts = 0
    let timerId: number | undefined

    const schedule = (delayMs: number) => {
      if (stopped || attempts >= MAX_POLL_ATTEMPTS) return
      timerId = window.setTimeout(() => {
        void tick()
      }, delayMs)
    }

    const tick = async () => {
      if (stopped || attempts >= MAX_POLL_ATTEMPTS) return
      attempts += 1
      const outcome = await checkPayment(pending, true)
      if (outcome.done || stopped) return
      schedule(outcome.retryAfterMs ?? POLL_INTERVAL_MS)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !stopped && attempts < MAX_POLL_ATTEMPTS) {
        if (timerId !== undefined) window.clearTimeout(timerId)
        void tick()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    schedule(POLL_INTERVAL_MS)

    return () => {
      stopped = true
      if (timerId !== undefined) window.clearTimeout(timerId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [pending, checkPayment])

  const activeCountry = countries.find((c) => c.code === selectedCountry) ?? null
  const activeNetwork = activeCountry?.networks.find((n) => n.code === selectedNetwork) ?? null
  const phonePlaceholder =
    PHONE_PLACEHOLDERS[selectedCountry] ?? (activeCountry?.dialCode ? `${activeCountry.dialCode}061234567` : '+242061234567')
  const cleanedPhone = cleanPhoneInput(customerPhone)
  const phonePrefixMismatch =
    Boolean(activeCountry?.dialCode) &&
    cleanedPhone.startsWith('+') &&
    cleanedPhone.length >= 4 &&
    !cleanedPhone.startsWith(activeCountry!.dialCode)
  const congoLengthMismatch =
    selectedCountry === 'CG' &&
    cleanedPhone.startsWith('+242') &&
    cleanedPhone.length > 4 &&
    cleanedPhone.slice(4).length !== 9

  function handleCountryChange(code: string) {
    idempotencyKeyRef.current = undefined
    setSelectedCountry(code)
    const next = countries.find((c) => c.code === code)
    setSelectedNetwork(next?.networks[0]?.code ?? '')
  }

  function applyStartSuccess(
    result: Extract<Awaited<ReturnType<typeof startSubscriptionCheckout>>, { ok: true }>,
    emptyUrlMessage: string,
  ) {
    idempotencyKeyRef.current = undefined
    const nextPending: StoredPendingSession = { sessionId: result.sessionId, kind: result.kind }
    setPending(nextPending)
    setFailedPayment(null)
    savePendingSession(nextPending)
    onPaymentChange?.()

    if (result.checkoutUrl) {
      if (!isSafeSasPayHref(result.checkoutUrl)) {
        setFeedback({ tone: 'error', text: 'Lien de redirection SasPay invalide.' })
        return
      }
      setCheckoutUrl(result.checkoutUrl)
      setFeedback({
        tone: 'info',
        text:
          result.instructions ||
          'Ouvrez la page sécurisée SasPay pour finaliser le paiement, puis revenez vérifier le statut.',
      })
    } else {
      setCheckoutUrl(null)
      setFeedback({
        tone: 'info',
        text: result.instructions || emptyUrlMessage,
      })
    }
  }

  async function handleStartCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = createIdempotencyKey()
    setBusy('start')
    setFeedback(null)
    try {
      const result = await startSubscriptionCheckout({
        data: {
          customerEmail: customerEmail.trim(),
          customerName: customerName.trim(),
          returnPath,
          idempotencyKey: idempotencyKeyRef.current,
        },
      })
      if (!result.ok) {
        setFeedback({ tone: 'error', text: result.error })
        if (result.notConfigured) setBilling((prev) => (prev ? { ...prev, configured: false } : prev))
        return
      }
      applyStartSuccess(result, 'Session créée. Ouvrez la page SasPay puis revenez vérifier.')
    } catch {
      setFeedback({ tone: 'error', text: 'La demande de paiement a échoué. Vérifiez votre connexion.' })
    } finally {
      setBusy(null)
    }
  }

  async function handleStartSoftpay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedCountry || !selectedNetwork) {
      setFeedback({ tone: 'error', text: 'Sélectionnez un pays et un réseau Mobile Money.' })
      return
    }
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = createIdempotencyKey()
    setBusy('start')
    setFeedback(null)
    try {
      const result = await startSoftpaySubscription({
        data: {
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          country: selectedCountry,
          network: selectedNetwork,
          otp: otpInput.trim() || undefined,
          idempotencyKey: idempotencyKeyRef.current,
        },
      })
      if (!result.ok) {
        setFeedback({ tone: 'error', text: result.error })
        if (result.notConfigured) setBilling((prev) => (prev ? { ...prev, configured: false } : prev))
        return
      }
      applyStartSuccess(
        result,
        'Demande Mobile Money envoyée sur votre téléphone. Validez la transaction puis cliquez sur « Vérifier mon paiement ».',
      )
    } catch {
      setFeedback({ tone: 'error', text: 'La demande Softpay a échoué. Vérifiez votre connexion.' })
    } finally {
      setBusy(null)
    }
  }

  async function handleRetryFailed() {
    if (!failedPayment) return
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = createIdempotencyKey()
    setBusy('retry')
    setFeedback(null)
    try {
      const result = await retrySubscriptionPayment({
        data: { sessionId: failedPayment.sessionId, idempotencyKey: idempotencyKeyRef.current },
      })
      if (!result.ok) {
        setFeedback({ tone: 'error', text: result.error })
        return
      }
      applyStartSuccess(result, 'Nouvelle tentative envoyée sur votre téléphone. Validez puis vérifiez le paiement.')
    } catch {
      setFeedback({ tone: 'error', text: 'Impossible de relancer le paiement.' })
    } finally {
      setBusy(null)
    }
  }

  async function handleConfirmOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending || !postPushOtp.trim()) return
    setBusy('otp')
    setFeedback(null)
    try {
      const result = await confirmSubscriptionOtp({
        data: { sessionId: pending.sessionId, otp: postPushOtp.trim() },
      })
      if (!result.ok) {
        setFeedback({ tone: 'error', text: result.error })
        return
      }
      setPostPushOtp('')
      setFeedback({ tone: 'info', text: 'Code OTP transmis. Vérification du paiement en cours…' })
      await checkPayment(pending)
    } catch {
      setFeedback({ tone: 'error', text: 'Impossible de confirmer le code OTP.' })
    } finally {
      setBusy(null)
    }
  }

  async function handleCancelSession() {
    if (!pending || pending.kind !== 'checkout') return
    setBusy('cancel')
    setFeedback(null)
    try {
      const result = await cancelSubscriptionCheckout({ data: { sessionId: pending.sessionId } })
      if (!result.ok) {
        setFeedback({ tone: 'error', text: result.error })
        return
      }
      clearPendingStorage()
      setPending(null)
      setCheckoutUrl(null)
      onPaymentChange?.()
      setFeedback({ tone: 'info', text: 'La session de paiement a été annulée.' })
    } catch {
      setFeedback({ tone: 'error', text: 'Impossible d’annuler la session pour le moment.' })
    } finally {
      setBusy(null)
    }
  }

  if (!account) return null

  const { subscription } = account
  const isPaid = subscriptionIsPaidActive(subscription)
  const isTrial = subscriptionIsInTrial(subscription)
  const hasAccess = subscriptionHasAccess(subscription)
  const expiryLabel = formatSubscriptionDate(isPaid ? subscription.paid_until : subscription.trial_ends_at)
  const amountLabel = `${MONTHLY_SUBSCRIPTION_XOF.toLocaleString('fr-FR')} XOF`
  const notConfigured = billing !== null && !billing.configured

  return (
    <Card className="w-full text-left">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange/10 text-orange">
            <CreditCard className="size-5" />
          </span>
          <div>
            <CardTitle className="font-display text-navy">Abonnement et paiement SasPay</CardTitle>
            <CardDescription className="mt-1">
              {amountLabel} / {SUBSCRIPTION_PERIOD_DAYS} jours · Mobile Money et carte bancaire
            </CardDescription>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {billing?.env === 'sandbox' && <Badge variant="outline">Mode test</Badge>}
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
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg bg-muted/60 p-3.5 text-sm">
          <p className="font-medium text-foreground">
            {isPaid
              ? `Abonnement actif jusqu’au ${expiryLabel ?? '—'}`
              : isTrial
                ? `Essai gratuit actif jusqu’au ${expiryLabel ?? '—'}`
                : 'Votre essai gratuit est terminé'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Compte : {account.phone}
            {hasAccess ? ' · Un paiement prolonge automatiquement votre accès de 30 jours.' : ''}
          </p>
        </div>

        {notConfigured && (
          <Alert>
            <ShieldCheck className="size-4" />
            <AlertTitle>SasPay en attente d’activation</AlertTitle>
            <AlertDescription>
              Ajoutez uniquement la variable serveur <code>SASPAY_API_KEY</code> (et optionnellement{' '}
              <code>APP_URL</code>) pour activer l’encaissement via <code>https://api.saspay.me/api/v1</code>. Aucun
              webhook n’est requis : le statut est vérifié automatiquement.
            </AlertDescription>
          </Alert>
        )}

        {feedback && (
          <Alert variant={feedback.tone === 'error' ? 'destructive' : 'default'}>
            {feedback.tone === 'success' && <CheckCircle2 className="size-4 text-success" />}
            <AlertDescription>{feedback.text}</AlertDescription>
          </Alert>
        )}

        {checkoutUrl && (
          <div className="space-y-2 rounded-lg border border-orange/30 bg-orange/5 p-4">
            <p className="text-sm font-medium text-navy">Finalisez votre paiement sur SasPay</p>
            <Button asChild className="w-full bg-orange text-navy hover:bg-orange/90">
              <a href={checkoutUrl} target="_blank" rel="noopener noreferrer">
                Ouvrir la page de paiement SasPay <ExternalLink />
              </a>
            </Button>
          </div>
        )}

        {pending && (
          <div className="space-y-3 rounded-lg border p-3.5">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-orange motion-reduce:animate-none" />
              Vérification automatique active toutes les 8 secondes jusqu’à confirmation par SasPay.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void checkPayment(pending)}>
                {busy === 'verify' ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                {busy === 'verify' ? 'Vérification…' : 'Vérifier mon paiement'}
              </Button>
              {pending.kind === 'checkout' && (
                <Button type="button" variant="ghost" disabled={busy !== null} onClick={() => void handleCancelSession()}>
                  {busy === 'cancel' ? <Loader2 className="animate-spin" /> : <XCircle />}
                  Annuler la session
                </Button>
              )}
            </div>

            {pending.kind === 'softpay' && (
              <form onSubmit={handleConfirmOtp} className="flex gap-2 border-t pt-3">
                <Input
                  type="text"
                  maxLength={12}
                  placeholder="Code OTP (si requis par l’opérateur)"
                  value={postPushOtp}
                  onChange={(e) => setPostPushOtp(e.currentTarget.value)}
                />
                <Button type="submit" variant="secondary" disabled={busy !== null || !postPushOtp.trim()}>
                  {busy === 'otp' ? <Loader2 className="animate-spin" /> : 'Confirmer'}
                </Button>
              </form>
            )}
          </div>
        )}

        {failedPayment && (
          <Button type="button" variant="outline" className="w-full" disabled={busy !== null} onClick={() => void handleRetryFailed()}>
            {busy === 'retry' ? <Loader2 className="animate-spin" /> : <RotateCcw />}
            Réessayer le paiement échoué
          </Button>
        )}

        <Tabs
          value={mode}
          onValueChange={(value) => {
            idempotencyKeyRef.current = undefined
            setMode(value as 'checkout' | 'softpay')
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="softpay">
              <Smartphone className="size-4" /> Mobile Money direct
            </TabsTrigger>
            <TabsTrigger value="checkout">
              <CreditCard className="size-4" /> Page SasPay
            </TabsTrigger>
          </TabsList>

          <TabsContent value="checkout" className="pt-3">
            <form onSubmit={handleStartCheckout} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="saspay-name">Nom ou boutique *</Label>
                  <Input
                    id="saspay-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="Alimentation Boka"
                    value={customerName}
                    onChange={(event) => {
                      idempotencyKeyRef.current = undefined
                      setCustomerName(event.currentTarget.value)
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="saspay-email">Adresse e-mail *</Label>
                  <Input
                    id="saspay-email"
                    type="email"
                    required
                    maxLength={160}
                    placeholder="boutique@exemple.com"
                    value={customerEmail}
                    onChange={(event) => {
                      idempotencyKeyRef.current = undefined
                      setCustomerEmail(event.currentTarget.value)
                    }}
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-navy text-white hover:bg-navy/90"
                disabled={busy !== null || notConfigured || billing === null}
              >
                {busy === 'start' ? <Loader2 className="animate-spin" /> : <CreditCard />}
                {busy === 'start'
                  ? 'Création de la session…'
                  : isPaid
                    ? `Prolonger de ${SUBSCRIPTION_PERIOD_DAYS} jours (${amountLabel})`
                    : `Payer ${amountLabel} via SasPay`}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="softpay" className="pt-3">
            <form onSubmit={handleStartSoftpay} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="softpay-country">Pays *</Label>
                  <select
                    id="softpay-country"
                    required
                    className="border-input bg-background flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs"
                    value={selectedCountry}
                    onChange={(e) => handleCountryChange(e.currentTarget.value)}
                  >
                    {countries.length === 0 ? (
                      <option value="">Chargement des pays…</option>
                    ) : (
                      countries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.currency || c.code})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="softpay-network">Réseau Mobile Money *</Label>
                  <select
                    id="softpay-network"
                    required
                    className="border-input bg-background flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs"
                    value={selectedNetwork}
                    onChange={(e) => {
                      idempotencyKeyRef.current = undefined
                      setSelectedNetwork(e.currentTarget.value)
                    }}
                  >
                    {activeCountry?.networks.map((n) => (
                      <option key={n.code} value={n.code}>
                        {n.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="softpay-name">Nom complet *</Label>
                  <Input
                    id="softpay-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="Awa Sossou"
                    value={customerName}
                    onChange={(e) => {
                      idempotencyKeyRef.current = undefined
                      setCustomerName(e.currentTarget.value)
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="softpay-email">Adresse e-mail *</Label>
                  <Input
                    id="softpay-email"
                    type="email"
                    required
                    maxLength={160}
                    placeholder="boutique@exemple.com"
                    value={customerEmail}
                    onChange={(e) => {
                      idempotencyKeyRef.current = undefined
                      setCustomerEmail(e.currentTarget.value)
                    }}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="softpay-phone">Téléphone Mobile Money *</Label>
                  <Input
                    id="softpay-phone"
                    type="tel"
                    required
                    placeholder={phonePlaceholder}
                    value={customerPhone}
                    onChange={(e) => {
                      idempotencyKeyRef.current = undefined
                      setCustomerPhone(e.currentTarget.value)
                    }}
                  />
                  {phonePrefixMismatch ? (
                    <p className="text-xs text-destructive">
                      Indicatif attendu pour {activeCountry?.name} : {activeCountry?.dialCode} (ex. {phonePlaceholder}).
                    </p>
                  ) : congoLengthMismatch ? (
                    <p className="text-xs text-destructive">
                      Un numéro Congo doit contenir 9 chiffres après +242 (ex. +242061234567).
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Format international sans espaces{activeCountry?.dialCode ? ` (${activeCountry.dialCode}…)` : ''}.
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="softpay-otp">
                    Code OTP {activeNetwork?.otpRequired ? '(requis)' : '(optionnel)'}
                  </Label>
                  <Input
                    id="softpay-otp"
                    type="text"
                    maxLength={12}
                    required={Boolean(activeNetwork?.otpRequired)}
                    placeholder={activeNetwork?.otpRequired ? 'Code OTP requis' : 'Si exigé par l’opérateur'}
                    value={otpInput}
                    onChange={(e) => {
                      idempotencyKeyRef.current = undefined
                      setOtpInput(e.currentTarget.value)
                    }}
                  />
                </div>
              </div>
              {activeNetwork?.otpRequired && activeNetwork.otpInstructions && (
                <p className="rounded-md bg-orange/10 px-3 py-2 text-xs text-navy">
                  {activeNetwork.otpInstructions}
                </p>
              )}

              <Button
                type="submit"
                className="w-full bg-navy text-white hover:bg-navy/90"
                disabled={busy !== null || notConfigured || billing === null || countries.length === 0}
              >
                {busy === 'start' ? <Loader2 className="animate-spin" /> : <Smartphone />}
                {busy === 'start' ? 'Envoi sur votre téléphone…' : `Envoyer la demande (${amountLabel})`}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
