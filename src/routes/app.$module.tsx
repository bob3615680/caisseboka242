import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, LayoutDashboard, ShoppingCart } from 'lucide-react'

import { PageHeader } from '@/components/app/app-shell'
import { Button } from '@/components/ui/button'
import { MODULES } from '@/lib/modules'

export const Route = createFileRoute('/app/$module')({
  loader: ({ params }) => {
    const mod = MODULES.find((m) => m.slug === params.module && !m.ready)
    if (!mod) throw notFound()
    return { slug: mod.slug }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: `${MODULES.find((m) => m.slug === loaderData?.slug)?.label ?? 'Module'} — CAISSEBOKA242`,
      },
    ],
  }),
  component: ModulePage,
})

function ModulePage() {
  const { slug } = Route.useLoaderData()
  const mod = MODULES.find((m) => m.slug === slug)!
  const Icon = mod.icon

  return (
    <div className="mx-auto max-w-content space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader title={mod.label} subtitle={mod.summary} />

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="grain relative overflow-hidden rounded-2xl bg-navy p-6 text-white sm:p-8 lg:col-span-3">
          <div className="relative">
            <span className="inline-flex size-12 items-center justify-center rounded-xl bg-orange text-navy">
              <Icon className="size-6" />
            </span>
            <p className="mt-5 text-xs font-semibold tracking-widest text-orange uppercase">
              Étape {mod.milestone} de la feuille de route
            </p>
            <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Le module {mod.label} arrive dans CAISSEBOKA242
            </h2>
            <p className="mt-3 max-w-prose text-sm text-white/70">
              Il sera relié au même catalogue et au même stock que la caisse : chaque vente, en ligne ou hors ligne,
              y sera automatiquement prise en compte.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild className="bg-orange text-navy hover:bg-orange/90">
                <Link to="/app/caisse">
                  <ShoppingCart /> Ouvrir la caisse
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link to="/app">
                  <LayoutDashboard /> Tableau de bord
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 sm:p-8 lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-navy">Ce que contiendra ce module</h2>
          <ul className="mt-4 space-y-3">
            {mod.features.map((f) => (
              <li key={f} className="flex gap-3 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-orange" />
                {f}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl border bg-card p-6">
        <h2 className="font-display text-lg font-bold text-navy">Déjà disponible</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {MODULES.filter((m) => m.ready).map((m) => {
            const MIcon = m.icon
            return (
              <Link
                key={m.slug}
                to={m.slug === 'caisse' ? '/app/caisse' : '/app'}
                className="group flex items-center gap-4 rounded-xl border p-4 transition-colors hover:border-orange/50 motion-reduce:transition-none"
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                  <MIcon className="size-5 text-navy" />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{m.label}</span>
                  <span className="block text-xs text-muted-foreground">{m.summary}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
