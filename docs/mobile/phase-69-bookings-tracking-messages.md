# PHASE 69 — Réservations + Suivi + Messages mobile

**Date :** 2026-07-19 · **Statut :** ✅ validée (code + `analyze` + `test`).
**Périmètre :** `apps/mobile/**` uniquement (aucun changement web / admin /
backend / Stripe / migration). Backend lu en **lecture seule** pour confirmer
routes et règles.

Réf. : [`mobile-api-contract.md`](./mobile-api-contract.md) ·
[`mobile-roadmap.md`](./mobile-roadmap.md) ·
[`phase-68-parcels-trips-marketplace.md`](./phase-68-parcels-trips-marketplace.md).

---

## 1. Objectif

Réservations, suivi et messagerie, câblés sur le backend réel : liste des
réservations, détail + timeline, création de réservation depuis la marketplace,
conversations et envoi de messages. **Sans** Stripe / checkout / paiement /
payout / refund / webhook (réservés aux phases ultérieures).

Architecture PHASE 65/67/68 préservée (Riverpod, GoRouter, Dio, secure storage,
thème ColiGo). Aucun scaffold refait.

---

## 2. Endpoints réellement utilisés (aucun inventé)

| Écran / action | Méthode · route | Notes |
|---|---|---|
| Mes réservations | `GET /bookings` | **Déjà scopé** au compte (sender OU traveler) côté backend |
| Détail réservation | `GET /bookings/:id` | Participant ; renvoie `pickupCode`/`deliveryCode` |
| Créer une réservation | `POST /bookings` | `{ parcelId, tripId }` ; montants **recalculés backend** |
| Conversations | `GET /messaging/conversations` | 1 par réservation (+ dernier message, non-lus, correspondant) |
| Messages d'une réservation | `GET /messaging/bookings/:id/messages` | Renvoie `{ booking, otherUser, messages }` ; **marque lu** côté serveur |
| Envoi de message | `POST /messaging/bookings/:id/messages` | `{ content }` → 201 |

**Endpoints volontairement NON utilisés** (hors périmètre) : tous les `PATCH`
de transition de statut (`confirm-pickup`, `confirm-delivery`,
`release-payment`, `cancel`…) et tout `payments/*` — ils impliquent paiement,
codes ou droits voyageur non couverts par cette phase.

### Règle de création de réservation (lecture backend)

`POST /bookings` n'est autorisé qu'à **l'expéditeur du colis**
(`validateBookingCreator`). Conséquences produit, appliquées à l'UI :

- **Marketplace voyageurs** (`/travelers`, trajets des autres) → bouton
  **« Réserver »** : l'expéditeur choisit l'un de **ses colis publiés** puis
  `POST /bookings { parcelId, tripId }`. ✅ **Création active.**
- **Marketplace expéditeurs** (`/senders`, colis des autres) → **pas** de
  création possible pour le voyageur qui consulte (il n'est pas l'expéditeur) :
  action **neutre** informative (« la réservation est initiée par l'expéditeur »).

Le backend refuse aussi : colis/trajet non `published`, capacité insuffisante,
doublon, ou transporter son propre colis → le `message` renvoyé est affiché tel
quel (jamais d'erreur brute).

---

## 3. Écrans implémentés

| Écran | Fichier | Contenu |
|---|---|---|
| Mes réservations | `features/bookings/bookings_screen.dart` | Liste de cartes (réf. courte, statut, route, montant, statut paiement, date), pull-to-refresh, empty/error/retry |
| Détail réservation + **suivi** | `features/bookings/booking_detail_screen.dart` | Résumé, **timeline** (`pending → accepted → picked_up → in_transit → delivered`), colis, trajet, codes, bouton « Ouvrir la conversation ». Bannière si `cancelled`/`disputed`. **Lecture seule.** |
| Messages (conversations) | `features/messages/messages_screen.dart` | Liste des conversations (correspondant, dernier message, badge non-lus, date), empty/error/retry |
| Conversation | `features/messages/conversation_screen.dart` | Bulles gauche/droite (selon `senderId`), champ de saisie + envoi réel, ouverture = marquée lue serveur |

**Intégration marketplace** (`features/marketplace/marketplace_screens.dart`) :
bouton **« Réserver »** + feuille de choix d'un colis publié sur l'écran
voyageurs ; action neutre informative sur l'écran expéditeurs.

**États** : `AsyncValue` Riverpod (`FutureProvider.autoDispose`, `.family` pour
détail/messages) → loading / data / error ; liste vide = empty state ; envoi de
message et création de réservation en état `submitting` local (bouton/anneau).

**Nouveaux éléments :**
- `shared/models/` : `booking.dart`, `message.dart`, `conversation.dart`
  (parsing tolérant, relations imbriquées `parcel`/`trip`).
- `features/bookings/` : `booking_service.dart`, `booking_detail_screen.dart`,
  `widgets/booking_card.dart`.
- `features/messages/` : `message_service.dart`, `conversation_screen.dart`.
- `app/providers.dart` : `bookingServiceProvider`, `messageServiceProvider`,
  `myBookingsProvider`, `bookingDetailProvider(id)`, `conversationsProvider`,
  `conversationMessagesProvider(bookingId)`, `myPublishedParcelsProvider`.
- `app/router.dart` : routes `/bookings/:id` et `/messages/:bookingId`.
- i18n : libellés réservations / paiement / messagerie + statuts `pending`/`accepted`.

---

## 4. Réservation active vs affichage

- **Création de réservation : ACTIVE** depuis la marketplace voyageurs
  (`POST /bookings`, sans paiement). Le paiement du booking reste `unpaid` — le
  tunnel de paiement Stripe est une phase ultérieure.
- **Détail / suivi : AFFICHAGE seul** (timeline dérivée du statut). Aucune
  transition de statut déclenchée par le mobile.

## 5. Messages : lecture **et** écriture

- **Lecture** : conversations + fil de messages (ordre chronologique).
- **Écriture** : envoi réel (`POST …/messages`). L'ouverture d'une conversation
  marque les messages reçus comme **lus** côté serveur (comportement backend).

---

## 6. Qualité

| Contrôle | Commande (`apps/mobile`) | Résultat |
|---|---|---|
| Dépendances | `flutter pub get` | ✅ OK |
| Analyse statique | `flutter analyze` | ✅ **0 erreur** |
| Tests | `flutter test` | ✅ **24/24 vert** |
| Build APK debug | `flutter build apk --debug` | ⏸️ **non retenté** (RAM machine, OOM Gradle — non-code, cf. PHASE 66) |

**Tests ajoutés :** `booking_model_test.dart`, `message_model_test.dart`
(Message + Conversation). Les 18 tests PHASE 67/68 restent verts.

---

## 7. Comment tester localement

1. Backend ColiGo démarré (`http://localhost:4000`, préfixe `/api/v1`).
2. `cd apps/mobile && flutter run` (émulateur Android → base `10.0.2.2` ;
   iOS/desktop → `--dart-define=API_BASE_URL=http://localhost:4000/api/v1`).
3. Compte A publie un **colis**. Compte B (KYC vérifié) publie un **trajet**
   compatible.
4. Compte A → **Trouver des voyageurs** → **Réserver** → choisir son colis →
   réservation créée → **Mes réservations** → ouvrir le détail (timeline).
5. **Messages** → ouvrir la conversation de la réservation → envoyer un message ;
   vérifier côté B la réception et le badge non-lus.

---

## 8. Limites restantes

- **Pas de paiement / actions de statut** : le cycle `accept → pickup →
  delivery → release` et le checkout Stripe ne sont pas dans cette phase.
- **Réservation côté voyageur** (réserver depuis l'écran expéditeurs) impossible
  par conception backend (seul l'expéditeur crée) → action neutre documentée.
- **Pas de temps réel** : les messages ne se rafraîchissent pas en push (le
  backend n'expose pas de WebSocket) — rafraîchissement à l'ouverture / au pull.
- **Listes non paginées** (volume actuel acceptable).
- **Build APK** toujours dépendant de la RAM machine (non retenté).

---

## 9. Prochaine étape recommandée

**Test visuel Android** (émulateur/appareil) du parcours complet PHASE 67→69 dès
qu'une machine avec assez de RAM permet `flutter run` / `build apk`. Ensuite,
phase paiement mobile (checkout Stripe + deep link `coligo://`, webhook source
de vérité) — hors périmètre jusqu'ici.
