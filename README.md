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

Les comptes (numéro de téléphone international + mot de passe) sont enregistrés dans la base PostgreSQL de Netlify
(Netlify Database). Les mots de passe sont hachés et la session tient dans un cookie inaccessible au JavaScript.
Aucune variable d’environnement n’est à saisir : Netlify fournit la connexion à la base automatiquement.

Le numéro n’est pas vérifié par SMS, et il n’existe pas encore de procédure « mot de passe oublié ». Les données de
caisse restent locales à l’appareil et ne sont pas encore isolées par compte.

Le schéma est dans `netlify/database/migrations/001_phone_auth.sql`. Netlify applique les migrations à chaque
déploiement ; ne pas modifier un fichier déjà appliqué, en ajouter un nouveau. Pour la base locale, pendant que
`netlify dev` tourne : `netlify db migrations apply`.

## Essai gratuit et abonnement

Les nouveaux comptes ont un essai gratuit de 7 jours. Ensuite, l’accès est suspendu jusqu’à l’activation manuelle
d’un abonnement de 5 000 XOF par mois. Après avoir confirmé un paiement, l’administrateur ouvre la base de données
de production dans le tableau de bord Netlify, copie l’`id` du compte dans la table `users` (recherche par `phone`),
puis renseigne `paid_until` sur la ligne correspondante de `subscriptions`. L’utilisateur clique ensuite sur
« Vérifier mon abonnement ».

## Feuille de route
Voir [PLAN.md](PLAN.md) : authentification, base de données cloud, produits, synchronisation hors ligne, stocks, commandes, clients, dépenses, rapports, paramètres.
