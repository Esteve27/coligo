# PHASE 68 — Mes colis + Mes trajets + Marketplace mobile

**Date :** 2026-07-19 · **Statut :** ✅ validée (code + `analyze` + `test`).
**Périmètre :** `apps/mobile/**` uniquement (aucun changement web / admin /
backend / Stripe / migration). Backend lu en **lecture seule** pour confirmer
routes et DTO.

Réf. : [`mobile-api-contract.md`](./mobile-api-contract.md) ·
[`mobile-roadmap.md`](./mobile-roadmap.md) ·
[`phase-67-auth-account.md`](./phase-67-auth-account.md).

---

## 1. Objectif

Écrans prioritaires colis / trajets / marketplace, câblés sur le backend réel :
listes, création, états loading/empty/error, tests minimaux. **Sans** paiement,
réservation, payout, Stripe (réservé à la PHASE 69+).

Architecture PHASE 65/67 préservée (Riverpod, GoRouter, Dio, secure storage,
thème ColiGo). Aucun scaffold refait.

---

## 2. Endpoints réellement utilisés (aucun inventé)

| Écran | Méthode / route | Notes |
|---|---|---|
| Mes colis | `GET /parcels` | Liste **non scopée** → filtrée `senderId == moi` côté client |
| Créer un colis | `POST /parcels` | 201 ; payload complet (mêmes champs que le web) |
| Mes trajets | `GET /trips` | Liste **non scopée** → filtrée `travelerId == moi` côté client |
| Créer un trajet | `POST /trips` | 201 si KYC vérifié ; **403 `TRAVELER_KYC_REQUIRED`** géré |
| Marketplace voyageurs | `GET /trips` | Trajets des **autres** comptes |
| Marketplace expéditeurs | `GET /parcels` | Colis des **autres** comptes (destinataire masqué par le backend) |

> ⚠️ **Constat backend (lecture seule) :** il n'existe **pas** d'endpoint « mes
> colis » / « mes trajets ». `GET /parcels` et `GET /trips` renvoient **tout**.
> Le filtrage par propriétaire est donc fait **côté client** (`senderId` /
> `travelerId`, présents dans la projection). À terme, un endpoint scopé +
> pagination serait préférable (cf. §O du contrat).

### Payloads de création — cohérents avec le web

- **`POST /parcels`** : `senderId`, `title`, `category`, `description`,
  `weightKg`, `declaredValueLocal/Currency/Usd`, `paymentCurrency`,
  `exchangeRateFromUsd`, `departure/arrival Country/City`, `recipientName`,
  `recipientPhone`, `complianceConfirmed: true`. La devise et le taux USD de
  repli viennent de la **liste de pays portée du web**
  (`lib/shared/data/coligo_countries.dart`). `declaredValueUsd = local / taux`.
- **`POST /trips`** : le DTO exige de nombreux montants pré-calculés. Ils sont
  dérivés par `lib/core/pricing/coligo_pricing.dart`, **miroir exact** de
  `apps/web/src/lib/pricing.ts` (défaut **9.99 USD/kg**, commission **20 %**,
  frais fixes **0**), en **USD** avec `exchangeRateFromUsd = 1`. L'écran ne
  saisit que départ/arrivée, dates, poids disponible, prix/kg optionnel, notes.

> ⚠️ **Whitelist stricte** (`forbidNonWhitelisted`) respectée : aucun champ hors
> DTO n'est envoyé (les DTO `CreateParcelRequest` / `CreateTripRequest`
> encapsulent le mapping exact).

---

## 3. Écrans implémentés

| Écran | Fichier | Contenu |
|---|---|---|
| Mes colis | `features/parcels/parcels_screen.dart` | Liste de cartes, pull-to-refresh, empty/error/retry, FAB + action « Créer un colis » |
| Créer un colis | `features/parcels/create_parcel_screen.dart` | Formulaire (titre, catégorie, description, poids, itinéraire pays/ville, valeur déclarée, destinataire, conformité), appel réel, succès + retour |
| Mes trajets | `features/trips/trips_screen.dart` | Liste de cartes (route, date, poids dispo, prix/kg, statut), empty/error/retry, FAB « Créer un trajet » |
| Créer un trajet | `features/trips/create_trip_screen.dart` | Formulaire (itinéraire, dates via date picker, poids dispo, prix/kg optionnel, notes), **gestion 403 KYC** avec action « Vérifier mon identité » |
| Marketplace voyageurs | `features/marketplace/marketplace_screens.dart` | Trajets des autres, filtres pays départ/arrivée (client), carte + « Réservation bientôt » (désactivé) |
| Marketplace expéditeurs | idem | Colis des autres, mêmes filtres et action neutre |

**États** : `AsyncValue` Riverpod (`FutureProvider.autoDispose`) fournit
loading / data / error ; liste vide = empty state ; formulaires en `setState`
local (`_loading`), bouton désactivé pendant l'envoi (cohérent PHASE 67).

**Nouveaux éléments partagés :**
- `shared/models/` : `parcel.dart`, `trip.dart`, `create_parcel_request.dart`,
  `create_trip_request.dart` (parsing tolérant, mapping payload).
- `shared/data/coligo_countries.dart` : pays/devises/villes portés du web.
- `core/pricing/coligo_pricing.dart` : tarification trajet (miroir web).
- `shared/format/formatters.dart` : dates (intl), poids, montants, routes.
- `shared/widgets/` : `state_views.dart` (loading/empty/error + RefreshableCenter),
  `status_chip.dart`, `country_city_field.dart`.
- `features/*/widgets/` : `parcel_card.dart`, `trip_card.dart`.
- `app/providers.dart` : `parcelServiceProvider`, `tripServiceProvider`,
  `myParcelsProvider`, `myTripsProvider`, `marketplaceTripsProvider`,
  `marketplaceParcelsProvider`.

---

## 4. Navigation

Routes déjà déclarées (PHASE 65) : `/parcels/new`, `/trips/new`, `/travelers`,
`/senders`. Toutes derrière la **garde d'auth** (PHASE 67) : un utilisateur non
connecté est redirigé vers `/login`. Les onglets « Mes colis » / « Mes trajets »
et l'accueil (liens marketplace + création) restent inchangés. Retour arrière
via `context.pop()` après création. Aucune boucle GoRouter (analyse + smoke test
verts).

---

## 5. Qualité

| Contrôle | Commande (`apps/mobile`) | Résultat |
|---|---|---|
| Dépendances | `flutter pub get` | ✅ OK |
| Analyse statique | `flutter analyze` | ✅ **0 erreur** |
| Tests | `flutter test` | ✅ **18/18 vert** |
| Build APK debug | `flutter build apk --debug` | ⏸️ **non retenté** (RAM machine, OOM Gradle — non-code, cf. PHASE 66) |

**Tests ajoutés :** `parcel_model_test.dart`, `trip_model_test.dart`,
`coligo_pricing_test.dart` (formule + mapping payload). Les 6 tests PHASE 67
(auth/session/modèle utilisateur/smoke) restent verts.

---

## 6. Comment tester localement

1. Backend ColiGo démarré (`http://localhost:4000`, préfixe `/api/v1`).
2. `cd apps/mobile && flutter run` (émulateur Android → base `10.0.2.2` par
   défaut ; iOS/desktop → `--dart-define=API_BASE_URL=http://localhost:4000/api/v1`).
3. Se connecter → onglet **Mes colis** → **Créer un colis** → vérifier qu'il
   apparaît dans la liste. Idem **Mes trajets** → **Créer un trajet**.
4. Accueil → **Trouver des voyageurs / expéditeurs** → filtrer par pays.
5. Créer un trajet **sans KYC** → le message backend s'affiche avec l'action
   « Vérifier mon identité » (pas d'erreur brute).

---

## 7. Limites restantes

- **Filtrage « mes colis / mes trajets » côté client** faute d'endpoint scopé ;
  listes **non paginées** (acceptable au volume actuel).
- **Multi-devises simplifiée** : taux USD de **repli** de la liste de pays (pas
  d'appel de taux temps réel). Suffisant hors paiement ; à revoir avant le tunnel
  de paiement.
- **Marketplace = consultation** : bouton « Réservation bientôt » désactivé — la
  réservation arrive en **PHASE 69**.
- **Pas de détail colis/trajet** dédié, ni d'édition/suppression dans cette phase.
- **Build APK** toujours dépendant de la RAM machine (non retenté).

---

## 8. Prochaine phase

**PHASE 69** — Réservations (workflow `POST /bookings` → suivi) + Messagerie.
La marketplace y branchera l'action de réservation (aujourd'hui neutre).
