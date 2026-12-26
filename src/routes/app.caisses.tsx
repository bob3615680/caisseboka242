import { createFileRoute } from '@tanstack/react-router'
import {
  Info,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Unlock,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { PageHeader } from '@/components/app/app-shell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth-context'
import type { ManagedUser, UserRole } from '@/lib/auth-types'
import { addTeamUser, editTeamUser, listTeamUsers, removeTeamUser } from '@/lib/users.functions'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/caisses')({
  head: () => ({ meta: [{ title: 'Gestion des caisses — CAISSEBOKA242' }] }),
  component: CaissesPage,
})

const REGISTER_ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Caisse principale',
  manager: 'Gérant de caisse',
  cashier: 'Caisse secondaire',
}

function formatDate(iso: string) {
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ts))
}

function RegisterRoleBadge({ role }: { role: UserRole }) {
  if (role === 'owner') {
    return (
      <Badge className="bg-navy text-white hover:bg-navy">
        {REGISTER_ROLE_LABELS[role]}
      </Badge>
    )
  }
  if (role === 'manager') {
    return (
      <Badge className="bg-orange text-navy hover:bg-orange">
        {REGISTER_ROLE_LABELS[role]}
      </Badge>
    )
  }
  return <Badge variant="secondary">{REGISTER_ROLE_LABELS[role]}</Badge>
}

function CaissesPage() {
  const { account, refresh } = useAuth()
  const [registers, setRegisters] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')

  const [addOpen, setAddOpen] = useState(false)
  const [addName, setAddName] = useState('')
  const [addPhone, setAddPhone] = useState('')
  const [addRole, setAddRole] = useState<UserRole>('cashier')
  const [addPassword, setAddPassword] = useState('')
  const [addError, setAddError] = useState<string | null>(null)

  const [editing, setEditing] = useState<ManagedUser | null>(null)
  const [editName, setEditName] = useState('')
  const [editRole, setEditRole] = useState<UserRole>('cashier')
  const [editActive, setEditActive] = useState(true)
  const [editPassword, setEditPassword] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const [deleting, setDeleting] = useState<ManagedUser | null>(null)
  const [busy, setBusy] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const actorRole: UserRole = account?.role ?? 'owner'
  const canManage = actorRole === 'owner' || actorRole === 'manager'

  const loadRegisters = useCallback(async () => {
    setLoadError(null)
    try {
      const result = await listTeamUsers()
      if (!result.ok) {
        setLoadError(result.error)
        return
      }
      setRegisters(result.users)
    } catch {
      setLoadError('Impossible de charger la liste des caisses.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const result = await listTeamUsers()
        if (!active) return
        if (!result.ok) {
          setLoadError(result.error)
          return
        }
        setRegisters(result.users)
      } catch {
        if (active) setLoadError('Impossible de charger la liste des caisses.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const filteredRegisters = useMemo(() => {
    const query = search.trim().toLowerCase()
    return registers.filter((item) => {
      if (roleFilter !== 'all' && item.role !== roleFilter) return false
      if (!query) return true
      return (
        item.name.toLowerCase().includes(query) ||
        item.phone.toLowerCase().includes(query) ||
        REGISTER_ROLE_LABELS[item.role].toLowerCase().includes(query)
      )
    })
  }, [registers, search, roleFilter])

  const activeCount = registers.filter((item) => item.active).length
  const secondaryCount = registers.filter((item) => item.role !== 'owner').length

  function openAddDialog() {
    setAddName('')
    setAddPhone('')
    setAddRole('cashier')
    setAddPassword('')
    setAddError(null)
    setAddOpen(true)
  }

  function openEditDialog(register: ManagedUser) {
    setEditing(register)
    setEditName(register.name)
    setEditRole(register.role)
    setEditActive(register.active)
    setEditPassword('')
    setEditError(null)
  }

  async function handleAddRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setAddError(null)
    try {
      const result = await addTeamUser({
        data: {
          name: addName.trim(),
          phone: addPhone.trim(),
          password: addPassword,
          role: addRole,
        },
      })
      if (!result.ok) {
        setAddError(result.error)
        return
      }
      setRegisters((prev) => [...prev, result.user])
      setAddOpen(false)
      toast.success(`La caisse « ${result.user.name} » a été créée.`)
    } catch (error) {
      setAddError(error instanceof Error ? error.message : 'Vérifiez les informations saisies.')
    } finally {
      setBusy(false)
    }
  }

  async function handleEditRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    setBusy(true)
    setEditError(null)
    try {
      const result = await editTeamUser({
        data: {
          userId: editing.id,
          name: editName.trim(),
          role: editRole,
          active: editActive,
          password: editPassword || undefined,
        },
      })
      if (!result.ok) {
        setEditError(result.error)
        return
      }
      setRegisters((prev) => prev.map((item) => (item.id === result.user.id ? result.user : item)))
      if (editing.id === account?.id) {
        await refresh()
      }
      setEditing(null)
      toast.success(`Caisse « ${result.user.name} » mise à jour.`)
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Impossible de modifier cette caisse.')
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleActive(register: ManagedUser) {
    setTogglingId(register.id)
    try {
      const result = await editTeamUser({
        data: { userId: register.id, active: !register.active },
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setRegisters((prev) => prev.map((item) => (item.id === result.user.id ? result.user : item)))
      toast.success(
        result.user.active
          ? `La caisse « ${result.user.name} » est ouverte.`
          : `La caisse « ${result.user.name} » est fermée.`,
      )
    } catch {
      toast.error('Impossible de changer l’état de cette caisse.')
    } finally {
      setTogglingId(null)
    }
  }

  async function handleDeleteRegister() {
    if (!deleting) return
    setBusy(true)
    try {
      const result = await removeTeamUser({ data: { userId: deleting.id } })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setRegisters((prev) => prev.filter((item) => item.id !== deleting.id))
      toast.success(`La caisse « ${deleting.name} » a été supprimée.`)
      setDeleting(null)
    } catch {
      toast.error('Impossible de supprimer cette caisse.')
    } finally {
      setBusy(false)
    }
  }

  function canModifyTarget(target: ManagedUser) {
    if (!canManage) return false
    if (actorRole !== 'owner' && target.role === 'owner') return false
    return true
  }

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Gestion des caisses"
        subtitle="Créez vos postes de caisse, contrôlez leurs accès et ouvrez ou fermez chaque caisse."
        actions={
          canManage ? (
            <Button className="bg-orange text-navy hover:bg-orange/90" onClick={openAddDialog}>
              <Plus /> Ajouter une caisse
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Total caisses</CardDescription>
            <Store className="size-4 text-navy" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-extrabold text-navy tabular">{loading ? '—' : registers.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">Postes rattachés à la boutique</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Caisses actives</CardDescription>
            <Power className="size-4 text-success" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-extrabold text-navy tabular">{loading ? '—' : activeCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Autorisées à encaisser dès maintenant</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Caisses secondaires & gérants</CardDescription>
            <ShieldCheck className="size-4 text-navy" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-extrabold text-navy tabular">{loading ? '—' : secondaryCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Postes supplémentaires créés</p>
          </CardContent>
        </Card>
      </div>

      <Alert>
        <Info className="size-4" />
        <AlertDescription>
          Chaque caisse dispose de son propre accès (identifiant téléphone et mot de passe) pour se connecter depuis la
          page <strong>Connexion</strong>.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-navy">Postes de caisse</CardTitle>
            <CardDescription>Recherchez une caisse par son nom ou identifiant, ou filtrez par niveau d’accès.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Rechercher une caisse…"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par type de caisse">
              {(['all', 'owner', 'manager', 'cashier'] as const).map((role) => (
                <Button
                  key={role}
                  type="button"
                  size="sm"
                  variant={roleFilter === role ? 'default' : 'outline'}
                  className={cn(roleFilter === role && 'bg-navy text-white hover:bg-navy/90')}
                  onClick={() => setRoleFilter(role)}
                >
                  {role === 'all' ? 'Toutes' : REGISTER_ROLE_LABELS[role]}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
              <p className="text-sm text-destructive">{loadError}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadRegisters()}>
                Réessayer
              </Button>
            </div>
          ) : filteredRegisters.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
              <Store className="size-8 text-muted-foreground" />
              <p className="mt-3 font-medium text-navy">Aucune caisse trouvée</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {registers.length === 0
                  ? 'Ajoutez une première caisse secondaire pour commencer.'
                  : 'Modifiez votre recherche ou le filtre sélectionné.'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Caisse</TableHead>
                  <TableHead>Identifiant (téléphone)</TableHead>
                  <TableHead>Niveau d’accès</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead>Créée le</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRegisters.map((register) => {
                  const isSelf = register.id === account?.id
                  const editable = canModifyTarget(register)
                  return (
                    <TableRow key={register.id}>
                      <TableCell className="font-medium text-navy">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{register.name}</span>
                          {isSelf && <Badge variant="outline">Cette session</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="tabular">{register.phone}</TableCell>
                      <TableCell>
                        <RegisterRoleBadge role={register.role} />
                      </TableCell>
                      <TableCell>
                        {register.active ? (
                          <Badge variant="outline" className="border-success/30 text-success">
                            Ouverte
                          </Badge>
                        ) : (
                          <Badge variant="destructive">Fermée</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(register.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {editable && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Modifier ${register.name}`}
                                onClick={() => openEditDialog(register)}
                              >
                                <Pencil className="size-4" />
                              </Button>
                              {!isSelf && (
                                <>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={togglingId === register.id}
                                    aria-label={register.active ? `Fermer ${register.name}` : `Ouvrir ${register.name}`}
                                    onClick={() => void handleToggleActive(register)}
                                  >
                                    {togglingId === register.id ? (
                                      <Loader2 className="size-4 animate-spin" />
                                    ) : register.active ? (
                                      <Lock className="size-4" />
                                    ) : (
                                      <Unlock className="size-4 text-success" />
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    aria-label={`Supprimer ${register.name}`}
                                    onClick={() => setDeleting(register)}
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog ajout caisse */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter une caisse</DialogTitle>
            <DialogDescription>
              Créez un nouveau poste de caisse avec son identifiant téléphonique et son code d’accès.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddRegister} className="space-y-4">
            {addError && (
              <Alert variant="destructive">
                <AlertDescription>{addError}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="add-caisse-name">Nom de la caisse *</Label>
              <Input
                id="add-caisse-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                placeholder="Ex. Caisse 2 — Entrée"
                value={addName}
                onChange={(e) => setAddName(e.currentTarget.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-caisse-phone">Identifiant (téléphone) *</Label>
              <Input
                id="add-caisse-phone"
                type="tel"
                required
                placeholder="+242061234567"
                value={addPhone}
                onChange={(e) => setAddPhone(e.currentTarget.value)}
              />
              <p className="text-xs text-muted-foreground">Format international avec indicatif (ex. +242061234567).</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-caisse-role">Niveau d’accès *</Label>
              <select
                id="add-caisse-role"
                className="border-input bg-background flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs"
                value={addRole}
                onChange={(e) => setAddRole(e.currentTarget.value as UserRole)}
              >
                <option value="cashier">Caisse secondaire</option>
                <option value="manager">Gérant de caisse</option>
                {actorRole === 'owner' && <option value="owner">Caisse principale</option>}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-caisse-password">Mot de passe d’accès *</Label>
              <Input
                id="add-caisse-password"
                type="password"
                required
                minLength={8}
                maxLength={200}
                placeholder="8 caractères minimum"
                value={addPassword}
                onChange={(e) => setAddPassword(e.currentTarget.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-orange text-navy hover:bg-orange/90" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                Créer la caisse
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog modification caisse */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier la caisse</DialogTitle>
            <DialogDescription>
              Mettez à jour le nom, le niveau d’accès, l’état ou le mot de passe de {editing?.phone}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditRegister} className="space-y-4">
            {editError && (
              <Alert variant="destructive">
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="edit-caisse-name">Nom de la caisse *</Label>
              <Input
                id="edit-caisse-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={editName}
                onChange={(e) => setEditName(e.currentTarget.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-caisse-role">Niveau d’accès *</Label>
              <select
                id="edit-caisse-role"
                className="border-input bg-background flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs"
                value={editRole}
                onChange={(e) => setEditRole(e.currentTarget.value as UserRole)}
              >
                <option value="cashier">Caisse secondaire</option>
                <option value="manager">Gérant de caisse</option>
                {actorRole === 'owner' && <option value="owner">Caisse principale</option>}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-caisse-password">Nouveau mot de passe (optionnel)</Label>
              <Input
                id="edit-caisse-password"
                type="password"
                minLength={8}
                maxLength={200}
                placeholder="Laisser vide pour ne pas changer"
                value={editPassword}
                onChange={(e) => setEditPassword(e.currentTarget.value)}
              />
            </div>
            {editing?.id !== account?.id && (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="edit-caisse-active">Caisse ouverte</Label>
                  <p className="text-xs text-muted-foreground">Désactivez pour fermer immédiatement l’accès.</p>
                </div>
                <Switch id="edit-caisse-active" checked={editActive} onCheckedChange={setEditActive} />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-orange text-navy hover:bg-orange/90" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog suppression caisse */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer cette caisse ?</DialogTitle>
            <DialogDescription>
              {deleting
                ? `La caisse « ${deleting.name} » (${deleting.phone}) sera supprimée et sa session active sera fermée immédiatement.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              Annuler
            </Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void handleDeleteRegister()}>
              {busy && <Loader2 className="animate-spin" />}
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
