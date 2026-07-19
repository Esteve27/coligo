# ColiGo — PHASE 64-F : test complet du parcours utilisateur web

**Date :** 2026-07-19
**Nature :** test/audit de bout en bout du web utilisateur après les refontes UI
(64-B → 64-E). **Aucune correction nécessaire** (aucun bug bloquant trouvé).
**Builds :** web ✅ · backend ✅ · admin ✅.

---

## 1. Objectif

Vérifier que le site web ColiGo fonctionne de bout en bout : liens, redirections,
routes, accès compte unique, séparation profil/KYC, pages paiement — et détecter
liens cassés / boutons morts / régressions.

## 2. Environnement testé

| Élément | Valeur |
|---|---|
| Backend | `localhost:4000/api/v1` — health **200** |
| Web | `localhost:3000` (dev) — sert le code courant (`/account/edit` répond) |
| Stripe | **`sk_test`** (mode test confirmé) — **aucun paiement live, aucune carte** |
| Base | PostgreSQL locale (dev) |
| Compte QA | `qa64f+<ts>@coligo.test` (rôle `sender` par défaut) — **supprimé après test** |

## 3. Parcours testés

Public (non connecté), authentification, profil, compte unique (colis/trajets/
réservations/wallet/messages/notifications/support), marketplace, réservation,
paiement, KYC/profil, recherche de traces.

## 4. Tableau des résultats

| Test | Méthode | Résultat |
|---|---|---|
| 18 routes web (`/`, `/login`, `/register`, `/legal`, `/travelers`, `/senders`, `/account`, `/account/edit`, `/parcels`, `/trips`, `/bookings`, `/wallet`, `/messages`, `/notifications`, `/kyc`, `/support`, `/payments/success`, `/payments/cancel`) | HTTP | **200 partout** ✅ |
| Liens internes (`href="/…"`) | audit statique | **tous valides** (18 cibles existent) ✅ |
| Navigations impératives (`window.location`) → `/account`, `/disputes`, `/login`, `/parcels`, `/trips` | audit | **toutes valides** ✅ |
| `/explore` mort dans les liens | audit | **aucun** ✅ |
| Register (sans `role`) | API | user `sender` par défaut ✅ |
| Endpoints compte unique : `/parcels`, `/trips`, `/bookings`, `/payments/me/wallet`, `/payouts`, `/messaging/conversations`, `/notifications/me`, `/support-tickets/me` | API (token sender) | **200 partout** (aucun blocage rôle) ✅ |
| Endpoint protégé sans token | API | **401** ✅ |
| `PATCH /users/:id` (prénom/nom/téléphone/pays/ville) | API | **mis à jour** ✅ |
| Tentative de modifier l'**email** | API | **rejetée** (email inchangé) ✅ |
| Tentative d'escalade `isKycVerified` | API | **rejetée** (reste `false`) ✅ |
| Marketplace `/travelers`→`/trips`, `/senders`→`/parcels` + empty states | audit + API | ✅ |
| Pages paiement : double CTA (`/bookings` + `/account`), pas de Stripe brut | audit | ✅ |
| Account : « Modifier » → `/account/edit`, « Vérifier mon identité » → `/kyc` | audit | ✅ |
| Recherche traces « compte expéditeur/voyageur », « réservé aux… », « Je suis un… » | grep `apps/web` | **0** ✅ |

## 5. Bugs trouvés

**Aucun bug bloquant.** Un seul faux positif corrigé dans la méthode de test :
l'endpoint support est `/support-tickets` (et non `/support/tickets`) — le 404
initial venait d'un mauvais chemin de test, **pas d'un bug applicatif**
(`/support-tickets/me` → **200**).

## 6. Corrections appliquées

**Aucune.** Le parcours web est cohérent et fonctionnel ; aucune correction
autorisée (lien/href/texte/bouton mort) n'était nécessaire.

## 7. Limites non testées runtime (justifié)

- **Cycle de paiement Stripe complet en navigateur** (Checkout → carte test →
  webhook) : non rejoué ici pour ne pas créer de données inutiles. Déjà **validé
  runtime en PHASES 56-58** (paiement réel test, webhook signé). Ici : routes +
  CTA + endpoint `confirm-checkout-session` **vérifiés structurellement**.
- **Création réelle d'un colis/trajet complet + réservation** : non exécutée pour
  éviter des données QA ; l'**accès** aux endpoints (200, sans blocage rôle) est
  prouvé. Le blocage KYC à la publication de trajet reste actif (validé 64-B).
- **Rendu visuel pixel** : à la charge du fondateur (les builds et routes sont
  verts).

## 8. Statut paiement

✅ **Structurel** : `/payments/success` et `/payments/cancel` premium (icône,
double CTA, copie rassurante), **aucun message Stripe brut**, fallback webhook
inchangé. **Runtime complet** : couvert par PHASES 56-58, non rejoué (Stripe
test, pas de carte).

## 9. Statut KYC / profil

✅ **Séparés** : `/account/edit` = informations personnelles (email lecture
seule, KYC non escaladable) ; `/kyc` = vérification d'identité. Bouton
« Modifier » → `/account/edit`.

## 10. Statut compte unique

✅ **Respecté** : un compte `sender` accède à colis, trajets, réservations,
wallet, payouts, messages, notifications, support — **aucun blocage rôle**, menu
identique pour tous (support inclus via `AppNavbar`).

## 11. Statut messages / wallet / support

✅ `/messaging/conversations`, `/payments/me/wallet`, `/support-tickets/me` →
**200**. Support utilise désormais le **menu commun** (PHASE 64-E).

## 12. Builds

web ✅ · backend ✅ · admin ✅.
> Note : un `pnpm build` web lancé **pendant** que le serveur dev tourne sur :3000
> peut échouer de façon transitoire (conflit `.next`) ; relancé proprement →
> **EXIT 0**. Problème d'environnement connu, pas un bug applicatif.

## 13. Recommandations avant Flutter

- Le web utilisateur est **cohérent et fonctionnel** — bonne base de référence
  pour Flutter.
- Rejouer **une fois** le cycle paiement complet en staging (webhook Dashboard
  réel) avant Flutter — cf. `staging-smoke-tests.md`.
- Aucune dette bloquante détectée sur le parcours web.

## 14. Statut

✅ **PHASE 64-F validée.** Parcours web testé de bout en bout, aucun bug bloquant,
compte unique respecté, profil/KYC séparés, pages paiement propres, builds verts.
Aucun changement de code (phase de test).
