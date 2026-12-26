import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowRight, Banknote, Building2, Printer, WifiOff } from 'lucide-react'

import { PageHeader } from '@/components/app/app-shell'
import { SubscriptionCard } from '@/components/app/subscription-card'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/lib/auth-context'
import { CURRENCIES } from '@/lib/format'
import { SHOP } from '@/lib/fixtures'

export const Route = createFileRoute('/app/parametres')({
  head: () => ({ meta: [{ title: 'Paramètres — CAISSEBOKA242' }] }),
  component: SettingsPage,
})

function SettingsPage() {
  const { account } = useAuth()
  const isOwner = (account?.role ?? 'owner') === 'owner'
  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title="Paramètres" subtitle="Configuration actuelle de votre commerce et de votre caisse." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-orange/10 text-orange">
              <Building2 className="size-5" />
            </span>
            <div>
              <CardTitle className="font-display text-navy">Commerce</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Informations de la boutique</p>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="divide-y">
              <SettingRow label="Nom" value={SHOP.name} />
              <SettingRow label="Slogan" value={SHOP.slogan} />
              <SettingRow label="Adresse" value={SHOP.address} />
              <SettingRow label="Téléphone" value={SHOP.phone} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-orange/10 text-orange">
              <Banknote className="size-5" />
            </span>
            <div>
              <CardTitle className="font-display text-navy">Devise et taxes</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Valeurs utilisées par la caisse</p>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="divide-y">
              <SettingRow label="Devise" value={`${SHOP.currency} — ${CURRENCIES[SHOP.currency].label}`} />
              <SettingRow label="Taxe" value={`${SHOP.taxLabel} · ${SHOP.taxRate} %`} />
              <SettingRow label="Langue" value="Français" />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-orange/10 text-orange">
              <Printer className="size-5" />
            </span>
            <div>
              <CardTitle className="font-display text-navy">Ticket de caisse</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Texte de fin de ticket</p>
            </div>
          </CardHeader>
          <CardContent>
            <blockquote className="rounded-lg bg-muted/60 p-4 text-sm">{SHOP.receiptFooter}</blockquote>
            <p className="mt-3 text-sm text-muted-foreground">
              Le ticket peut être imprimé depuis le détail d’une vente.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-orange/10 text-orange">
              <WifiOff className="size-5" />
            </span>
            <div>
              <CardTitle className="font-display text-navy">Données et fonctionnement</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">État de la caisse sur cet appareil</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-success/30 text-success">
                Mode hors ligne disponible
              </Badge>
              <Badge variant="outline">Données locales à cet appareil</Badge>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Les ventes et mouvements de stock enregistrés hors ligne sont conservés dans le stockage local de ce
              navigateur. Ils ne sont pas encore synchronisés avec une base de données cloud.
            </p>
          </CardContent>
        </Card>
      </div>

      <SubscriptionCard returnPath="/app/parametres" />

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-display text-lg font-bold text-navy">Accès rapide</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <QuickLink to="/app/caisses" label="Gestion des caisses" />
          <QuickLink to="/app/abonnement" label="Abonnement" />
          {isOwner && <QuickLink to="/app/admin" label="Administration (tables)" />}
          <QuickLink to="/app/produits" label="Catalogue produits" />
          <QuickLink to="/app/stocks" label="Gestion des stocks" />
          <QuickLink to="/app/clients" label="Fichier clients" />
          <QuickLink to="/app/commandes" label="Historique des ventes" />
        </div>
      </section>
    </div>
  )
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground">{value}</dd>
    </div>
  )
}

function QuickLink({
  to,
  label,
}: {
  to: '/app/caisses' | '/app/abonnement' | '/app/admin' | '/app/produits' | '/app/stocks' | '/app/clients' | '/app/commandes'
  label: string
}) {
  return (
    <Link
      to={to}
      className="group flex items-center justify-between gap-3 rounded-lg border p-3 text-sm font-medium transition-colors hover:border-orange/50"
    >
      {label}
      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  )
}
