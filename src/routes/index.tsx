import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  Banknote,
  BarChart3,
  Barcode,
  CloudUpload,
  HardDrive,
  Laptop,
  MessageCircle,
  Printer,
  Smartphone,
  Tablet,
  TrendingUp,
  WifiOff,
  Warehouse,
} from 'lucide-react'

import { Logo } from '@/components/app/logo'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/')({
  component: Home,
})

const img = (file: string, w: number) => `/.netlify/images?url=/img/${file}&w=${w}&fm=webp&q=78`

const COUNTRIES = [
  ['🇨🇬', 'Congo', 'XAF'],
  ['🇨🇩', 'RD Congo', 'CDF · USD'],
  ['🇨🇲', 'Cameroun', 'XAF'],
  ['🇬🇦', 'Gabon', 'XAF'],
  ['🇨🇮', 'Côte d’Ivoire', 'XOF'],
  ['🇸🇳', 'Sénégal', 'XOF'],
] as const

function Home() {
  return (
    <div className="min-h-dvh bg-background">
      {/* En-tête */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-content items-center gap-6 px-4 py-5 sm:px-6">
          <Link to="/" aria-label="CAISSEBOKA242 — accueil">
            <Logo inverted />
          </Link>
          <nav className="ml-auto hidden items-center gap-6 text-sm text-white/75 md:flex" aria-label="Sections">
            <a href="#fonctionnalites" className="hover:text-white">Fonctionnalités</a>
            <a href="#hors-ligne" className="hover:text-white">Hors ligne</a>
            <a href="#appareils" className="hover:text-white">Appareils</a>
            <a href="#abonnement" className="hover:text-white">Abonnement</a>
          </nav>
          <Button asChild size="sm" className="ml-auto bg-orange text-white hover:bg-orange/90 md:ml-0">
            <Link to="/connexion">Se connecter</Link>
          </Button>
        </div>
      </header>

      {/* Héros */}
      <section className="grain relative overflow-hidden bg-navy-deep text-white">
        <div
          aria-hidden="true"
          className="absolute -top-40 -right-40 size-[38rem] rounded-full bg-orange/25 blur-[120px]"
        />
        <div className="relative mx-auto grid max-w-content items-center gap-12 px-4 pt-28 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-36 lg:pb-24">
          <div>
            <p className="rise inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-orange">
              <span className="size-1.5 rounded-full bg-orange" />
              La gestion intelligente de votre commerce.
            </p>
            <h1 className="rise mt-6 text-[2.6rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-[4.2rem] [animation-delay:80ms]">
              Vendez partout.
              <br />
              <span className="text-orange">Même sans Internet.</span>
            </h1>
            <p className="rise mt-6 max-w-xl text-lg text-white/70 [animation-delay:160ms]">
              CAISSEBOKA242 est la caisse enregistreuse des boutiques, alimentations, quincailleries et
              commerces de marché d’Afrique : encaissement en espèces, Mobile Money ou carte, stock à jour
              après chaque vente et bénéfice réel en un coup d’œil.
            </p>
            <div className="rise mt-8 flex flex-wrap gap-3 [animation-delay:240ms]">
              <Button asChild size="lg" className="h-12 bg-orange px-6 text-base text-white hover:bg-orange/90">
                <Link to="/connexion">
                  Se connecter ou créer un compte <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 border-white/25 bg-transparent px-6 text-base text-white hover:bg-white/10 hover:text-white"
              >
                <Link to="/app">Voir le tableau de bord</Link>
              </Button>
            </div>
            <p className="rise mt-4 text-xs text-white/45 [animation-delay:300ms]">
              Créez un compte avec votre numéro de téléphone et un mot de passe.
            </p>
          </div>

          <div className="rise relative [animation-delay:200ms]">
            <div className="relative overflow-hidden rounded-[1.75rem] ring-1 ring-white/10">
              <img
                src={img('hero-boutique.png', 1100)}
                srcSet={`${img('hero-boutique.png', 700)} 700w, ${img('hero-boutique.png', 1100)} 1100w`}
                sizes="(min-width: 1024px) 560px, 100vw"
                alt="Une commerçante encaisse une vente sur sa tablette dans son alimentation"
                className="aspect-[4/3.4] w-full object-cover object-[30%_50%]"
                width={1100}
                height={935}
              />
            </div>
            {/* Ticket flottant */}
            <div className="absolute -bottom-8 -left-3 w-56 rotate-[-4deg] rounded-xl bg-white p-4 font-mono text-[11px] text-neutral-800 shadow-2xl sm:-left-10">
              <p className="text-center font-bold">ALIMENTATION BOKA</p>
              <div className="my-2 border-t border-dashed border-neutral-300" />
              <p className="flex justify-between"><span>2 × Riz parfumé 5 kg</span><span>9 000</span></p>
              <p className="flex justify-between"><span>3 × Huile 1 L</span><span>3 900</span></p>
              <div className="my-2 border-t border-dashed border-neutral-300" />
              <p className="flex justify-between font-bold"><span>TOTAL</span><span>12 900 FCFA</span></p>
              <p className="mt-1 text-[10px] text-neutral-500">Payé · MTN MoMo</p>
            </div>
            <div className="absolute -top-4 right-4 flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-orange shadow-xl">
              <WifiOff className="size-3.5" /> HORS LIGNE · la vente continue
            </div>
          </div>
        </div>

        {/* Pays */}
        <div className="relative border-t border-white/10">
          <ul className="mx-auto flex max-w-content flex-wrap justify-center gap-x-8 gap-y-3 px-4 py-6 text-sm text-white/65 sm:justify-between sm:px-6">
            {COUNTRIES.map(([flag, name, cur]) => (
              <li key={name} className="flex items-center gap-2">
                <span aria-hidden="true">{flag}</span>
                <span className="font-medium text-white/85">{name}</span>
                <span className="text-xs text-white/40">{cur}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Fonctionnalités */}
      <section id="fonctionnalites" className="mx-auto max-w-content scroll-mt-8 px-4 py-20 sm:px-6 lg:py-28">
        <div className="max-w-2xl">
          <p className="text-sm font-bold tracking-widest text-orange uppercase">Fonctionnalités</p>
          <h2 className="mt-3 text-3xl font-extrabold text-navy sm:text-5xl">
            Tout votre commerce, dans une seule caisse.
          </h2>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <Feature
            className="md:col-span-4"
            icon={Barcode}
            title="Une caisse rapide comme le comptoir"
            text="Touchez un produit, scannez un code-barres avec une douchette ou la caméra du téléphone, ajustez les quantités, appliquez une remise en % ou en montant fixe. Le total, la TVA et la monnaie à rendre se calculent tout seuls."
            dark
          />
          <Feature
            className="md:col-span-2"
            icon={Banknote}
            title="Espèces, Mobile Money, carte"
            text="MTN MoMo, Airtel Money, Orange Money, M-Pesa, Wave… et le paiement mixte quand le client combine."
          />
          <Feature
            className="md:col-span-2"
            icon={MessageCircle}
            title="Reçu imprimé ou sur WhatsApp"
            text="Ticket au format thermique 80 mm, ou envoyé en un geste sur le WhatsApp du client."
          />
          <Feature
            className="md:col-span-2"
            icon={Warehouse}
            title="Stock à jour après chaque vente"
            text="Chaque vente retire les articles du stock, chaque remboursement les remet. Alertes de stock faible incluses."
          />
          <Feature
            className="md:col-span-2"
            icon={TrendingUp}
            title="Le vrai bénéfice, pas seulement le CA"
            text="Chiffre d’affaires, coût des marchandises, dépenses : CAISSEBOKA242 ne confond jamais vente et bénéfice."
          />
        </div>
      </section>

      {/* Hors ligne */}
      <section id="hors-ligne" className="scroll-mt-8 bg-card">
        <div className="mx-auto grid max-w-content items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div className="relative order-2 lg:order-1">
            <div className="overflow-hidden rounded-[1.75rem]">
              <img
                src={img('marche-mobile.png', 900)}
                alt="Un vendeur de marché montre un reçu sur son téléphone à une cliente qui paie par Mobile Money"
                className="aspect-[4/5] w-full scale-[1.07] object-cover"
                loading="lazy"
                width={900}
                height={1125}
              />
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <p className="text-sm font-bold tracking-widest text-orange uppercase">En ligne et hors ligne</p>
            <h2 className="mt-3 text-3xl font-extrabold text-navy sm:text-5xl">
              Coupure de réseau ? Le client paie quand même.
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Au marché, en brousse ou pendant un délestage, la caisse continue de fonctionner. Un indicateur
              ONLINE / OFFLINE vous dit toujours où vous en êtes.
            </p>
            <ol className="mt-8 space-y-5">
              <Step n={1} icon={WifiOff} title="Vous vendez sans Internet">
                Produits, totaux, remises et paiements restent disponibles sur l’appareil.
              </Step>
              <Step n={2} icon={HardDrive} title="Chaque vente est conservée sur l’appareil">
                Avec un identifiant unique, pour ne jamais compter une vente deux fois.
              </Step>
              <Step n={3} icon={CloudUpload} title="Synchronisation cloud au retour du réseau" soon>
                Les ventes en attente partent automatiquement vers votre espace sécurisé.
              </Step>
            </ol>
          </div>
        </div>
      </section>

      {/* Appareils */}
      <section id="appareils" className="mx-auto max-w-content scroll-mt-8 px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-end">
          <h2 className="text-3xl font-extrabold text-navy sm:text-5xl">
            Sur le téléphone, la tablette ou l’ordinateur.
          </h2>
          <p className="text-lg text-muted-foreground">
            Pas de matériel coûteux à acheter : CAISSEBOKA242 s’ouvre dans le navigateur et s’installe comme une
            application. Branchez une douchette ou une imprimante thermique si vous en avez une.
          </p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Smartphone, title: 'Téléphone', text: 'Pour le vendeur ambulant et le stand du marché.' },
            { icon: Tablet, title: 'Tablette', text: 'Le comptoir de la boutique ou de la pharmacie.' },
            { icon: Laptop, title: 'Ordinateur', text: 'Pour suivre les chiffres et préparer les commandes.' },
          ].map((d) => (
            <div key={d.title} className="rounded-2xl border bg-card p-6">
              <d.icon className="size-7 text-orange" />
              <h3 className="mt-4 text-lg font-bold text-navy">{d.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-4 rounded-2xl border bg-card p-6">
            <Printer className="size-7 shrink-0 text-navy" />
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Ticket thermique 80 mm</strong> imprimé depuis le navigateur,
              même hors ligne.
            </p>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border bg-card p-6">
            <BarChart3 className="size-7 shrink-0 text-navy" />
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Ventes par jour, semaine et mois</strong>, produits les plus
              vendus et répartition des encaissements.
            </p>
          </div>
        </div>
      </section>

      {/* Abonnement */}
      <section id="abonnement" className="scroll-mt-8 bg-card">
        <div className="mx-auto max-w-content px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-sm font-bold tracking-widest text-orange uppercase">Abonnement</p>
            <h2 className="mt-3 text-3xl font-extrabold text-navy sm:text-5xl">Essayez pendant 7 jours gratuitement.</h2>
            <p className="mt-4 text-muted-foreground">Découvrez la caisse et ses outils de gestion avant de choisir votre abonnement.</p>
          </div>
          <div className="mx-auto mt-8 max-w-md rounded-2xl border bg-background p-6 shadow-sm sm:p-8">
            <p className="text-sm font-semibold text-orange">Offre abonnement</p>
            <p className="mt-3 text-4xl font-extrabold text-navy">5 000 <span className="text-xl">XOF</span></p>
            <p className="mt-1 text-sm text-muted-foreground">par mois après les 7 jours d’essai gratuit</p>
            <ul className="mt-6 space-y-3 border-t pt-5 text-sm">
              {['7 jours d’essai gratuit', 'Caisse et suivi des ventes', 'Catalogue et gestion des stocks', 'Tableau de bord'].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span aria-hidden="true" className="font-bold text-orange">✓</span>{item}
                </li>
              ))}
            </ul>
            <Button asChild className="mt-6 w-full bg-orange text-white hover:bg-orange/90" size="lg">
              <Link to="/app/caisse">Découvrir la caisse <ArrowRight /></Link>
            </Button>
            <p className="mt-3 text-xs text-muted-foreground">La caisse de démonstration est accessible immédiatement. Le paiement de l’abonnement n’est pas encore disponible.</p>
          </div>
        </div>
      </section>

      {/* Appel à l'action */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="grain relative mx-auto max-w-content overflow-hidden rounded-[2rem] bg-orange px-6 py-14 text-center text-white sm:px-12">
          <h2 className="relative text-3xl font-extrabold sm:text-5xl">Prêt à encaisser votre première vente ?</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-white/85">
            Ouvrez la caisse de démonstration et faites une vente complète : panier, remise, paiement Mobile Money
            et reçu WhatsApp.
          </p>
          <Button asChild size="lg" className="relative mt-8 h-12 bg-navy px-7 text-base text-white hover:bg-navy/90">
            <Link to="/connexion">
              Ouvrir la caisse <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-content flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <Logo />
          <p>La gestion intelligente de votre commerce. · Fait pour l’Afrique.</p>
        </div>
      </footer>
    </div>
  )
}

function Feature({
  icon: Icon,
  title,
  text,
  dark,
  className,
}: {
  icon: typeof Barcode
  title: string
  text: string
  dark?: boolean
  className?: string
}) {
  return (
    <div
      className={
        (dark
          ? 'grain relative overflow-hidden bg-navy text-white '
          : 'border bg-card ') + `rounded-2xl p-6 sm:p-8 ${className ?? ''}`
      }
    >
      <span
        className={
          'inline-flex size-11 items-center justify-center rounded-xl ' +
          (dark ? 'bg-orange text-white' : 'bg-orange/10 text-orange')
        }
      >
        <Icon className="size-5" />
      </span>
      <h3 className={'mt-5 text-xl font-bold ' + (dark ? 'sm:text-3xl' : 'text-navy')}>{title}</h3>
      <p className={'mt-2 text-sm leading-relaxed ' + (dark ? 'max-w-xl text-white/70 sm:text-base' : 'text-muted-foreground')}>
        {text}
      </p>
    </div>
  )
}

function Step({
  n,
  icon: Icon,
  title,
  soon,
  children,
}: {
  n: number
  icon: typeof WifiOff
  title: string
  soon?: boolean
  children: React.ReactNode
}) {
  return (
    <li className="flex gap-4">
      <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white">
        <Icon className="size-5" />
        <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-orange text-[10px] font-bold">
          {n}
        </span>
      </span>
      <div>
        <h3 className="flex flex-wrap items-center gap-2 font-bold text-navy">
          {title}
          {soon && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
              Bientôt
            </span>
          )}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  )
}
