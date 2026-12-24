# CAISSEBOKA242

*La gestion intelligente de votre commerce.* Caisse enregistreuse SaaS pour les commerçants africains, sur téléphone, tablette et ordinateur, en ligne et hors ligne.

## Technologies
TanStack Start (React 19), Tailwind CSS 4, shadcn/ui, déployé sur Netlify.

## Lancer en local
```bash
pnpm install
netlify dev   # ou npm run dev
```
Ouvrir `/` (accueil), `/app` (tableau de bord), `/app/caisse` (caisse), `/app/produits` (catalogue),
`/app/commandes` (historique des ventes), `/app/clients` (fichier clients), `/app/depenses` (dépenses),
`/app/rapports` (indicateurs) ou `/app/parametres` (configuration).

## Authentification par téléphone

Les comptes utilisent Supabase Auth avec un numéro de téléphone et un mot de passe, sans vérification par SMS. Copier
`.env.example` vers `.env.local` et renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` depuis
les paramètres API du projet Supabase. Dans Supabase Auth, activer la connexion par téléphone et désactiver la
confirmation du téléphone. Ajouter les deux mêmes variables d’environnement au site Netlify avant de déployer.
Ne jamais exposer la clé `service_role`. L’authentification protège l’accès à l’application, mais les données de
caisse restent locales à l’appareil et ne sont pas encore isolées par compte dans une base de données cloud.

## Essai gratuit et abonnement

Les nouveaux comptes ont un essai gratuit de 7 jours à partir de leur inscription. Ensuite, l’accès à l’application
est suspendu jusqu’à l’activation manuelle d’un abonnement de 5 000 XOF par mois. Pour configurer cette fonction,
exécuter `supabase/migrations/20261224230000_subscriptions.sql` dans le SQL Editor du projet Supabase. Après avoir
confirmé un paiement, un administrateur peut prolonger l’abonnement d’un mois en exécutant :

```sql
UPDATE public.subscriptions
SET paid_until = GREATEST(COALESCE(paid_until, now()), now()) + interval '1 month'
WHERE user_id = (SELECT id FROM auth.users WHERE phone = '+242061234567');
```

Remplacer le numéro par celui du compte concerné. L’utilisateur peut ensuite cliquer sur « Vérifier mon abonnement ».
Le compte Supabase administrateur doit être protégé ; les utilisateurs authentifiés ne peuvent que lire leur propre
statut d’abonnement.

## Feuille de route
Voir [PLAN.md](PLAN.md) : authentification, base de données cloud, produits, synchronisation hors ligne, stocks, commandes, clients, dépenses, rapports, paramètres.
