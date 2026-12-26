import { Link, createFileRoute } from '@tanstack/react-router'
import {
  CheckCircle2,
  CreditCard,
  Database,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { PageHeader } from '@/components/app/app-shell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getAdminOverview, type AdminOverviewData } from '@/lib/admin.functions'
import { useAuth } from '@/lib/auth-context'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/admin')({
  head: () => ({ meta: [{ title: 'Administration — CAISSEBOKA242' }] }),
  component: AdminPage,
})

type AdminTab = 'users' | 'sessions' | 'checkouts' | 'processed_payments'

function formatDateTime(iso: string | null) {
  if (!iso) return '—'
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

function AdminPage() {
  const { account } = useAuth()
  const [tab, setTab] = useState<AdminTab>('users')
  const [search, setSearch] = useState('')
  const [data, setData] = useState<AdminOverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [forbidden, setForbidden] = useState(false)

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    setError(null)
    try {
      const result = await getAdminOverview()
      if (!result.ok) {
        setForbidden(Boolean(result.forbidden))
        setError(result.error)
        return
      }
      setForbidden(false)
      setData(result.data)
    } catch {
      setError('Impossible de charger les tables pour le moment.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const result = await getAdminOverview()
        if (!active) return
        if (!result.ok) {
          setForbidden(Boolean(result.forbidden))
          setError(result.error)
          return
        }
        setForbidden(false)
        setData(result.data)
      } catch {
        if (active) setError('Impossible de charger les tables pour le moment.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const q = search.trim().toLowerCase()

  const filteredUsers = useMemo(() => {
    if (!data) return []
    if (!q) return data.users
    return data.users.filter((u) =>
      [u.name, u.phone, u.email ?? '', u.role, u.id].some((v) => v.toLowerCase().includes(q)),
    )
  }, [data, q])

  const filteredSessions = useMemo(() => {
    if (!data) return []
    if (!q) return data.sessions
    return data.sessions.filter((s) =>
      [s.userName, s.userPhone, s.userRole, s.tokenPreview].some((v) => v.toLowerCase().includes(q)),
    )
  }, [data, q])

  const filteredCheckouts = useMemo(() => {
    if (!data) return []
    if (!q) return data.checkouts
    return data.checkouts.filter((c) =>
      [c.sessionId, c.userPhone, c.status, c.kind, c.paymentId ?? ''].some((v) => v.toLowerCase().includes(q)),
    )
  }, [data, q])

  const filteredPayments = useMemo(() => {
    if (!data) return []
    if (!q) return data.processedPayments
    return data.processedPayments.filter((p) => p.paymentRef.toLowerCase().includes(q))
  }, [data, q])

  const isOwner = (account?.role ?? 'owner') === 'owner'

  if (!isOwner || forbidden) {
    return (
      <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        <PageHeader title="Administration" subtitle="Vue réservée aux propriétaires." />
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-navy">
              <Lock className="size-5 text-destructive" /> Accès refusé
            </CardTitle>
            <CardDescription>{error ?? 'Seul un compte propriétaire peut consulter cette page.'}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/app">Retour au tableau de bord</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Administration"
        subtitle="Consultation protégée en lecture seule de vos données PostgreSQL."
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={loading || refreshing}
            onClick={() => void loadData(true)}
          >
            <RefreshCw className={cn(refreshing && 'animate-spin')} />
            Actualiser
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CountCard
          label="users"
          description="Comptes et caisses"
          value={data?.counts.users}
          loading={loading}
          active={tab === 'users'}
          icon={Users}
          onClick={() => setTab('users')}
        />
        <CountCard
          label="sessions"
          description="Sessions enregistrées"
          value={data?.counts.sessions}
          loading={loading}
          active={tab === 'sessions'}
          icon={KeyRound}
          onClick={() => setTab('sessions')}
        />
        <CountCard
          label="checkouts"
          description="Intentions SasPay"
          value={data?.counts.checkouts}
          loading={loading}
          active={tab === 'checkouts'}
          icon={CreditCard}
          onClick={() => setTab('checkouts')}
        />
        <CountCard
          label="processed_payments"
          description="Paiements validés"
          value={data?.counts.processedPayments}
          loading={loading}
          active={tab === 'processed_payments'}
          icon={CheckCircle2}
          onClick={() => setTab('processed_payments')}
        />
      </div>

      <Alert>
        <ShieldCheck className="size-4" />
        <AlertDescription>
          Par sécurité, les mots de passe hachés et les jetons complets de session ne sont jamais affichés. Pour ajouter,
          modifier ou supprimer des caisses, utilisez la page{' '}
          <Link to="/app/caisses" className="font-semibold text-navy underline underline-offset-4">
            Gestion des caisses
          </Link>
          .
        </AlertDescription>
      </Alert>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 font-display text-navy">
              <Database className="size-5 text-navy" /> Tables de la base
            </CardTitle>
            <CardDescription>Affichage des 200 entrées les plus récentes par table.</CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Filtrer la table affichée…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
          </div>
        </CardHeader>

        <CardContent>
          <Tabs value={tab} onValueChange={(value) => setTab(value as AdminTab)} className="space-y-4">
            <TabsList className="grid w-full grid-cols-2 sm:w-fit sm:grid-cols-4">
              <TabsTrigger value="users">users</TabsTrigger>
              <TabsTrigger value="sessions">sessions</TabsTrigger>
              <TabsTrigger value="checkouts">checkouts</TabsTrigger>
              <TabsTrigger value="processed_payments">processed_payments</TabsTrigger>
            </TabsList>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : (
              <>
                <TabsContent value="users" className="space-y-3">
                  <div className="flex justify-end">
                    <Button asChild size="sm" className="bg-orange text-navy hover:bg-orange/90">
                      <Link to="/app/caisses">
                        <Store /> Gérer les caisses
                      </Link>
                    </Button>
                  </div>
                  {filteredUsers.length === 0 ? (
                    <EmptyTable message="Aucun enregistrement dans users." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nom</TableHead>
                          <TableHead>Téléphone</TableHead>
                          <TableHead>E-mail</TableHead>
                          <TableHead>Rôle</TableHead>
                          <TableHead>Actif</TableHead>
                          <TableHead>Essai jusqu’au</TableHead>
                          <TableHead>Payé jusqu’au</TableHead>
                          <TableHead>Créé le</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredUsers.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="font-medium text-navy">{row.name}</TableCell>
                            <TableCell className="tabular">{row.phone}</TableCell>
                            <TableCell className="text-muted-foreground">{row.email ?? '—'}</TableCell>
                            <TableCell>
                              <Badge variant={row.role === 'owner' ? 'default' : 'secondary'} className={cn(row.role === 'owner' && 'bg-navy text-white')}>
                                {row.role}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {row.active ? (
                                <Badge variant="outline" className="border-success/30 text-success">Oui</Badge>
                              ) : (
                                <Badge variant="destructive">Non</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.trialEndsAt)}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.paidUntil)}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>

                <TabsContent value="sessions">
                  {filteredSessions.length === 0 ? (
                    <EmptyTable message="Aucune session enregistrée." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Jeton (masqué)</TableHead>
                          <TableHead>Utilisateur</TableHead>
                          <TableHead>Téléphone</TableHead>
                          <TableHead>Rôle</TableHead>
                          <TableHead>État</TableHead>
                          <TableHead>Expire le</TableHead>
                          <TableHead>Créée le</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredSessions.map((row, idx) => (
                          <TableRow key={`${row.tokenPreview}-${idx}`}>
                            <TableCell className="font-mono text-xs">{row.tokenPreview}</TableCell>
                            <TableCell className="font-medium text-navy">{row.userName}</TableCell>
                            <TableCell className="tabular">{row.userPhone}</TableCell>
                            <TableCell><Badge variant="secondary">{row.userRole}</Badge></TableCell>
                            <TableCell>
                              {row.expired ? (
                                <Badge variant="destructive">Expirée</Badge>
                              ) : (
                                <Badge variant="outline" className="border-success/30 text-success">Active</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.expiresAt)}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>

                <TabsContent value="checkouts">
                  {filteredCheckouts.length === 0 ? (
                    <EmptyTable message="Aucun paiement ou session checkout enregistré." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Session ID</TableHead>
                          <TableHead>Téléphone</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Montant</TableHead>
                          <TableHead>Facturé / Net</TableHead>
                          <TableHead>Statut</TableHead>
                          <TableHead>Payment ID</TableHead>
                          <TableHead>Créé le</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredCheckouts.map((row) => (
                          <TableRow key={row.sessionId}>
                            <TableCell className="font-mono text-xs">{row.sessionId}</TableCell>
                            <TableCell className="tabular">{row.userPhone}</TableCell>
                            <TableCell><Badge variant="secondary">{row.kind}</Badge></TableCell>
                            <TableCell className="tabular">{row.amount} {row.currency}</TableCell>
                            <TableCell className="tabular text-xs text-muted-foreground">
                              {row.charged ?? '—'} / {row.netAmount ?? '—'}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={row.status === 'FAILED' ? 'destructive' : 'outline'}
                                className={cn(
                                  row.status === 'PAID' && 'border-success/30 text-success',
                                  row.status === 'PENDING' && 'border-orange/50 text-navy',
                                )}
                              >
                                {row.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">{row.paymentId ?? '—'}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>

                <TabsContent value="processed_payments">
                  {filteredPayments.length === 0 ? (
                    <EmptyTable message="Aucun paiement traité pour le moment." />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Référence paiement</TableHead>
                          <TableHead>Enregistré le</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPayments.map((row) => (
                          <TableRow key={row.paymentRef}>
                            <TableCell className="font-mono text-xs text-navy">{row.paymentRef}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </TabsContent>
              </>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}

function CountCard({
  label,
  description,
  value,
  loading,
  active,
  icon: Icon,
  onClick,
}: {
  label: string
  description: string
  value: number | undefined
  loading: boolean
  active: boolean
  icon: typeof Users
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border bg-card p-5 text-left transition-colors hover:border-orange/60',
        active && 'border-orange ring-1 ring-orange',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold text-muted-foreground">{label}</span>
        <Icon className="size-4 text-navy" />
      </div>
      <p className="mt-2 text-2xl font-extrabold text-navy tabular">{loading ? '—' : (value ?? 0)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </button>
  )
}

function EmptyTable({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
      {message}
    </div>
  )
}
