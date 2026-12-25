# CAISSEBOKA242 — Feuille de route

1. ✅ Page d'accueil publique, identité de marque (bleu foncé / orange), PWA manifest.
2. ✅ Tableau de bord : CA HT, ventes, bénéfice estimé, dépenses, valeur du stock, top produits, encaissements, alertes stock, historique des transactions, graphiques jour/semaine/mois.
3. ✅ Caisse (POS) : recherche, codes-barres (douchette + caméra), panier, quantités, remises % / montant, TVA, espèces / Mobile Money / carte / mixte, ticket 80 mm, partage WhatsApp, annulation et remboursement.
4. 🟡 Connexion obligatoire par téléphone + mot de passe, essai gratuit de 7 jours et abonnement manuel de 5 000 XOF/mois (implémentés avec Netlify Database) ; mot de passe oublié, session unique par caisse et administration dans l’application restent à faire.
5. ⬜ Données de caisse dans le cloud (Netlify Database, déjà utilisée pour les comptes) avec isolation par commerce, remplaçant les données de démonstration (`src/lib/fixtures.ts`).
6. ⬜ Gestion des produits (CRUD, photos via Netlify Blobs).
7. ⬜ Hors ligne complet : Service Worker, IndexedDB (aujourd'hui localStorage), file de synchronisation, déduplication par ID, gestion des conflits.
8. ⬜ Stocks (entrées, sorties, ajustements, inventaires, pertes, historique).
9. ⬜ Commandes et fichier clients.
10. ⬜ Dépenses et rapports (export PDF / Excel).
11. ⬜ Paramètres de la caisse, multilingue (anglais, lingala), devises configurables, journal d'audit.
