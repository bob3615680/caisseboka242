import { Outlet, createFileRoute } from '@tanstack/react-router'

import { AppShell } from '@/components/app/app-shell'
import { LogoMark } from '@/components/app/logo'

export const Route = createFileRoute('/app')({
  // L'espace caisse vit sur l'appareil (ventes locales, mode hors ligne) :
  // il est rendu uniquement dans le navigateur.
  ssr: false,
  pendingComponent: AppLoading,
  head: () => ({ meta: [{ title: 'Caisse — CAISSEBOKA242' }] }),
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
})

function AppLoading() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
      <LogoMark className="size-14 animate-pulse motion-reduce:animate-none" />
      <p className="text-sm font-medium text-muted-foreground">Ouverture de la caisse…</p>
    </div>
  )
}
