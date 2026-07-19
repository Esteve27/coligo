# ColiGo — PHASE 64-E : audit + harmonisation UI/UX des pages web restantes

**Date :** 2026-07-18
**Nature :** audit des 13 pages web restantes + corrections **ciblées** des écarts
les plus visibles. **Aucun backend métier modifié, logique compte unique
préservée.**
**Builds :** web ✅ · backend ✅ · admin ✅.

---

## 1. Objectif

Harmoniser le rendu des pages restantes avec les pages validées (Accueil, Mon
espace, Modifier mes informations), sans tout refaire : corriger uniquement les
écarts les plus utiles avant Flutter.

## 2. Pages auditées (13)

`/parcels`, `/trips`, `/bookings`, `/wallet`, `/messages`, `/notifications`,
`/kyc`, `/support`, `/payments/success`, `/payments/cancel`, `/legal`,
`/travelers`, `/senders`.

## 3. Tableau d'audit

| Page | État visuel | Cohérence Mon espace | Problèmes | Corriger | Priorité | Risque régression |
|---|---|---|---|:--:|---|---|
| /parcels | `account-page` + AppNavbar, empty-state stylé | Bonne | — | non | — | — |
| /trips | idem | Bonne | — | non | — | — |
| /bookings | `account-page` + AppNavbar (workflow riche) | Bonne | — | non | — | élevé si refonte |
| /wallet | `account-page` + AppNavbar | Bonne | — | non | — | — |
| /messages | `account-page` + AppNavbar | Bonne | — | non | — | — |
| /notifications | `account-page` + AppNavbar | Bonne | — | non | — | — |
| /kyc | `kyc-page` + AppNavbar, orienté vérification | Bonne | RAS (aucun texte d'édition profil) | non | — | — |
| **/support** | **navbar custom au menu réduit** (Accueil/Espace/Résa/Messages/Portefeuille) | **Faible (nav)** | menu ≠ menu compte unique | **OUI** | **haute** | faible |
| **/payments/success** | `auth-screen` (style login), plat, 1 seul CTA, sans icône | **Faible** | pas rassurant/premium | **OUI** | **haute** | faible |
| **/payments/cancel** | `auth-screen`, plat, 1 seul CTA, sans icône | **Faible** | idem | **OUI** | **haute** | faible |
| /legal | `account-page`, document lisible | Bonne | — | non | basse | — |
| /travelers | `marketplace-page` + AppNavbar | Bonne | — | non | — | — |
| /senders | `marketplace-page` + AppNavbar | Bonne | — | non | — | — |

## 4. Pages corrigées

### /payments/success & /payments/cancel — refonte premium
- Nouveau wrapper **`payment-result-page`** centré (dégradé bleu doux) + carte
  premium `payment-result-card`, cohérente avec Mon espace.
- **Icône de statut** : ✔ confirmé (vert), ⏱ en cours (bleu), ✖ annulé (rouge) ;
  spinner pendant la confirmation.
- **Double CTA** : « Voir/Retour à mes réservations » (`/bookings`) + « Mon
  espace » (`/account`).
- Copie **rassurante** : « Aucun montant n'a été prélevé » (annulation), « Votre
  réservation est à jour » (confirmé). **Aucun message Stripe brut** ; le flux
  de confirmation (`confirm-checkout-session` + fallback webhook) est **inchangé**.

### /support — navigation unifiée
- La **navbar custom au menu réduit** est remplacée par l'**`AppNavbar` partagée**
  → menu compte unique complet (Accueil, Mon espace, Mes colis, Mes trajets,
  Portefeuille, Messages, Notifications, Déconnexion). Le reste de la page support
  est inchangé.

## 5. Pages non corrigées (et pourquoi)

- **/parcels, /trips, /bookings, /wallet, /messages, /notifications, /legal,
  /travelers, /senders** : déjà sur la **même famille** (`account-page` +
  AppNavbar + cartes/empty-states stylés). Cohérence jugée **suffisante** ; les
  refondre représenterait un risque de régression sans gain visible majeur (règle
  « ne pas tout modifier »).
- **/kyc** : orientée vérification, rassurante, séparée du profil (PHASE 64-D) —
  aucun écart.

## 6. Corrections principales (résumé)

| Fichier | Changement |
|---|---|
| `apps/web/src/app/payments/success/page.tsx` | Carte premium + icônes + double CTA (logique paiement inchangée) |
| `apps/web/src/app/payments/cancel/page.tsx` | Carte premium + icône + double CTA |
| `apps/web/src/app/support/page.tsx` | Navbar custom → `AppNavbar` partagée |
| `apps/web/src/app/globals.css` | Styles `payment-result-*` |

## 7. Recherche finale des traces

Scan `apps/web/src/app/{pages du périmètre}` + `i18n.ts` (hors `*.backup*` et
commentaires) : **0** occurrence de « compte expéditeur/voyageur », « sender/
traveler account », « Espace voyageur/expéditeur », « traveler/sender space »,
« Je suis un expéditeur/voyageur », « réservé aux voyageurs/expéditeurs ». Les
mots « voyageur/expéditeur » ne subsistent que dans les usages **marketplace/
transactionnels** validés (« Trouver des voyageurs / expéditeurs »).

## 8. Cohérence menu / navigation

- Toutes les pages utilisateur importantes utilisent l'**`AppNavbar` unique**
  (support inclus désormais).
- Menu **identique pour tous** (compte unique), **sans** branchement de rôle, **ne
  masque plus** Mes trajets ni Portefeuille.
- **Aucun** soulignement d'onglet actif (retiré PHASE 64-C-UI-FIX-2) ; état actif
  = fond bleu clair + texte/icône bleus + bordure légère.

## 9. KYC / profil (rappel PHASE 64-D)

- `/account/edit` = modification des informations personnelles.
- `/kyc` = vérification d'identité uniquement (aucun texte d'édition profil).
- Le bouton « Modifier » (carte Identité) pointe vers `/account/edit`.

## 10. Builds

web ✅ · backend ✅ · admin ✅.

## 11. Limites restantes

- Refonte volontairement **ciblée** : les pages liste/marketplace ne sont pas
  redessinées (déjà cohérentes) — polish plus poussé possible plus tard si voulu.
- Les styles inline `.support-navbar` restent dans le fichier support (morts,
  inoffensifs) ; nettoyage cosmétique possible ultérieurement.
- Fichiers `*.backup*` non modifiés (hors build).

## 12. Impact Flutter

Aucun changement de contrat ni de logique. Les pages de résultat de paiement
donnent le modèle d'écran mobile (icône de statut + message rassurant + retour
réservations/espace). Menu compte unique confirmé pour toutes les pages.

## 13. Statut

✅ **PHASE 64-E validée.** Écarts UI les plus visibles corrigés (pages paiement
premium, nav support unifiée), reste des pages jugé cohérent, logique compte
unique et backend intacts, builds verts.
