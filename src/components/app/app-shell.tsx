import { Link, useRouterState } from '@tanstack/react-router'
import { Menu, Wifi, WifiOff, HardDrive, LogOut } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useOnline } from '@/hooks/use-online'
import { useAuth } from '@/lib/auth-context'
import { SHOP } from '@/lib/fixtures'
import { MODULES, type AppModule } from '@/lib/modules'
import { useCaisse } from '@/lib/store'
import { cn } from '@/lib/utils'

import { Logo, LogoMark } from './logo'

function modulePath(m: AppModule) {
  return m.slug ? `/app/${m.slug}` : '/app'
}

function ModuleLink({
  m,
  ...props
}: { m: AppModule } & Omit<React.ComponentProps<'a'>, 'href' | 'ref'>) {
  if (m.slug === '') return <Link to="/app" {...props} />
  if (m.slug === 'caisse') return <Link to="/app/caisse" {...props} />
  if (m.slug === 'produits') return <Link to="/app/produits" {...props} />
  if (m.slug === 'commandes') return <Link to="/app/commandes" {...props} />
  if (m.slug === 'clients') return <Link to="/app/clients" {...props} />
  if (m.slug === 'stocks') return <Link to="/app/stocks" {...props} />
  if (m.slug === 'depenses') return <Link to="/app/depenses" {...props} />
  if (m.slug === 'rapports') return <Link to="/app/rapports" {...props} />
  if (m.slug === 'caisses') return <Link to="/app/caisses" {...props} />
  if (m.slug === 'abonnement') return <Link to="/app/abonnement" {...props} />
  if (m.slug === 'admin') return <Link to="/app/admin" {...props} />
  if (m.slug === 'parametres') return <Link to="/app/parametres" {...props} />
  return <Link to="/app/$module" params={{ module: m.slug }} {...props} />
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { account } = useAuth()
  const isOwner = (account?.role ?? 'owner') === 'owner'
  const visibleModules = MODULES.filter((m) => m.slug !== 'admin' || isOwner)
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
      {visibleModules.map((m, i) => {
        const href = modulePath(m)
        const active =
          pathname === href || (m.slug === '' && pathname === '/app/')
        const Icon = m.icon
        return (
          <ModuleLink
            key={m.slug}
            m={m}
            onClick={onNavigate}
            className={cn(
              'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors motion-reduce:transition-none',
              active
                ? 'bg-sidebar-accent text-white'
                : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-white',
            )}
          >
            <span className="w-4 text-right text-[11px] tabular text-sidebar-foreground/40">
              {i + 1}
            </span>
            <Icon
              className={cn(
                'size-[18px]',
                active ? 'text-orange' : 'text-sidebar-foreground/60',
              )}
            />
            <span className="flex-1">{m.label}</span>
            {!m.ready && (
              <span className="rounded-full border border-sidebar-border px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-sidebar-foreground/50">
                Bientôt
              </span>
            )}
          </ModuleLink>
        )
      })}
    </nav>
  )
}

export function SignOutButton({ className }: { className?: string }) {
  const { signOut } = useAuth()

  async function handleSignOut() {
    try {
      await signOut()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Impossible de fermer la session. Réessayez.',
      )
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      className={className}
      onClick={() => void handleSignOut()}
    >
      <LogOut />
      Se déconnecter
    </Button>
  )
}

export function ConnectionBadge({ compact = false }: { compact?: boolean }) {
  const online = useOnline()
  const { localSalesCount } = useCaisse()
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="status"
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold',
            online
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-orange/40 bg-orange/10 text-orange',
          )}
        >
          <span className="relative flex size-2">
            {online && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:animate-none" />
            )}
            <span
              className={cn(
                'relative inline-flex size-2 rounded-full',
                online ? 'bg-success' : 'bg-orange',
              )}
            />
          </span>
          {online ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
          {online ? 'EN LIGNE' : 'HORS LIGNE'}
          {!compact && localSalesCount > 0 && (
            <span className="flex items-center gap-1 border-l border-current/20 pl-2 font-medium">
              <HardDrive className="size-3" />
              {localSalesCount}
            </span>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-center">
        {online
          ? 'Connexion Internet active.'
          : 'Pas de connexion : vous pouvez continuer à vendre.'}{' '}
        {localSalesCount > 0
          ? `${localSalesCount} vente${localSalesCount > 1 ? 's' : ''} enregistrée${localSalesCount > 1 ? 's' : ''} sur cet appareil.`
          : 'Aucune vente locale pour le moment.'}
      </TooltipContent>
    </Tooltip>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { account } = useAuth()

  return (
    <div className="min-h-dvh bg-background lg:pl-64">
      {/* Barre latérale (ordinateur) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar px-3 py-5 lg:flex">
        <Link to="/" className="mb-7 px-3">
          <Logo inverted />
        </Link>
        <NavLinks />
        <div className="mt-auto rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
            Caisse principale
          </p>
          <p className="mt-1 text-sm font-semibold text-white">{SHOP.name}</p>
          <p className="text-xs text-sidebar-foreground/60">{SHOP.address}</p>
          {account?.phone && (
            <p className="mt-2 truncate text-xs text-sidebar-foreground/60">
              {account.phone}
            </p>
          )}
          <SignOutButton
            className="mt-3 w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          />
        </div>
      </aside>

      {/* Barre supérieure (téléphone et tablette) */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Ouvrir le menu"
          onClick={() => setMenuOpen(true)}
        >
          <Menu />
        </Button>
        <Link to="/app" aria-label="Tableau de bord">
          <LogoMark className="size-8" />
        </Link>
        <span className="truncate font-display font-bold text-navy">{SHOP.name}</span>
        <div className="ml-auto">
          <ConnectionBadge compact />
        </div>
      </header>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-3 text-sidebar-foreground">
          <SheetHeader className="px-3">
            <SheetTitle className="text-white">
              <Logo inverted />
            </SheetTitle>
            <SheetDescription className="text-sidebar-foreground/60">
              {account?.phone ?? SHOP.name}
            </SheetDescription>
          </SheetHeader>
          <NavLinks onNavigate={() => setMenuOpen(false)} />
          <SignOutButton
            className="mt-4 w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          />
        </SheetContent>
      </Sheet>

      <main>{children}</main>
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="hidden lg:inline-flex">
          <ConnectionBadge />
        </span>
        {actions}
      </div>
    </div>
  )
}
