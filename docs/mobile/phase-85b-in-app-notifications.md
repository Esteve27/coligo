# PHASE 85-B — Notifications in-app mobile (badge + navigation)

**Date :** 2026-07-22 · **Base :** commit `775c7d9` (`docs(mobile): audit
notifications contract`). **Périmètre :** `apps/mobile` **uniquement**.
**Aucune push native (FCM/APNs), aucun contrat API modifié, aucun secret touché,
backend/web/admin intacts.**

## Objectif

Compléter les notifications **in-app** mobiles à partir du contrat existant
(audité en 85-A) : compteur non lus réel piloté par l'API, badge sur la cloche
d'accueil, parsing tolérant du champ `data` (jsonb), et navigation sûre depuis
une notification **vers des routes qui existent déjà**. Aucune route inventée.

---

## 1. Endpoints utilisés (existants — contrat inchangé)

| Méthode | Endpoint | Usage mobile |
|---|---|---|
| `GET` | `/notifications/me` | Liste des notifications (écran) |
| `GET` | `/notifications/me/unread-count` | **Badge** compteur non lus |
| `PATCH` | `/notifications/:id/read` | Marquer une notification lue |
| `PATCH` | `/notifications/me/read-all` | Tout marquer lu |

Réponse `unread-count` (backend `NotificationsService.getMineUnreadCount`) :
`{ "unread": <int> }`.

## 2. Compteur non lus (`unread-count`)

- `NotificationService.getUnreadCount()` appelle `GET /notifications/me/unread-count`
  et lit `data['unread']`. **Tolérant** : renvoie `0` si le corps est inattendu
  (`null`, liste, clé absente, type inattendu — `num` et `String` acceptés).
- Exposé via `notificationsUnreadCountProvider`
  (`FutureProvider.autoDispose<int>`), défini dans
  `features/notifications/notification_providers.dart` (aucun cycle avec
  `app/providers.dart`).
- **Invalidé** (donc rafraîchi) après :
  - marquer une notification lue (tap sur une non lue) ;
  - « tout marquer lu » ;
  - pull-to-refresh de l'écran notifications.

## 3. Badge de la cloche (accueil)

`_BellButton` (dans `features/home/home_screen.dart`) est désormais un
`ConsumerWidget` qui lit `notificationsUnreadCountProvider` :

- **Masqué si `0`** (aucune pastille rendue).
- Affiche le nombre exact de `1` à `99`.
- Affiche **`99+`** au-delà de `99`.
- En cas de chargement/erreur, le compteur retombe sur `0` (`valueOrNull ?? 0`),
  donc pas de badge fantôme ni de crash.

## 4. Parsing `data` (jsonb) tolérant

Modèle `NotificationItem` (`shared/models/notification_item.dart`) :

- Nouveau champ `Map<String, dynamic>? data` — `null` si le JSON n'a pas de
  `data` **ou** si `data` n'est pas un `Map` (`data is Map ? ... : null`).
- Helper `String? ref(String key)` : lecture sûre d'une valeur texte
  (`toString()`, chaîne vide traitée comme `null`), aucun cast fragile.
- Tout champ (`title`, `message`, `type`, `status`, `createdAt`) reste
  facultatif — **jamais de crash** sur un payload partiel ou malformé.

## 5. Navigation depuis une notification

`notificationRoute(NotificationItem)`
(`features/notifications/notification_navigation.dart`) renvoie une route mobile
**existante** ou `null`. Un tap sur une carte : marque lu (si non lu) puis
navigue **seulement si** une route sûre est retournue (`context.push`) ; sinon
l'app reste sur la liste (aucun déplacement, aucun crash).

| `type` | `data` requis | Route | Existe ? |
|---|---|---|---|
| `kyc` | — | `/kyc` | ✅ `router.dart` |
| `payout` | — | `/wallet` | ✅ |
| `booking` / `payment` / `dispute` / `review` | `bookingId` | `/bookings/:id` | ✅ |
| `system` + `messageId` + `bookingId` | les deux | `/messages/:bookingId` | ✅ |
| `system` + `ticketId` | `ticketId` | `/support` | ✅ |
| `system` + `bookingId` (seul) | `bookingId` | `/bookings/:id` | ✅ |
| type inconnu + `bookingId` | `bookingId` | `/bookings/:id` | ✅ |
| tout autre cas / `data` insuffisant | — | `null` (reste sur la liste) | — |

Correspondance vérifiée avec les payloads réels émis par le backend :
`bookings.service` (`bookingId`), `payments.service` (`paymentId` + `bookingId`),
`disputes.service` (`disputeId` + `bookingId`), `kyc.service` (`kycId`),
`messaging.service` (`messageId` + `bookingId`, type `system`),
`support.service` (`ticketId`, type `system`).

## 6. Limites (assumées)

- **Aucune push native** (FCM/APNs) : le badge ne se met à jour que sur action
  utilisateur (ouverture d'écran, mark read, refresh) — pas de temps réel.
- Pas de polling périodique du compteur : rafraîchissement à la demande.
- La navigation `payout → /wallet` ouvre le portefeuille (pas d'écran de détail
  de payout dédié côté mobile — route absente, donc non inventée).
- `review` réutilise `/bookings/:id` (pas d'écran d'avis dédié mobile).
- Pas de badge sur l'onglet notifications de la barre de navigation (hors scope) :
  badge uniquement sur la cloche d'accueil.

## 7. Tests

- `test/notification_test.dart` (unitaires, faux `ApiClient`, aucun réseau) :
  - `getUnreadCount` → appelle le bon endpoint, parse `{ unread }`, tolérant au
    corps inattendu (`null`, liste) → `0` ;
  - `NotificationItem.fromJson` → `data` absent/malformé → `null` sans crash,
    `data` Map → parsé, `ref()` sûr ;
  - `notificationRoute` → chaque branche + cas `null` (type inconnu / data
    insuffisant).
- `test/notification_badge_test.dart` (widget, session et compteur injectés,
  aucun réseau/stockage) :
  - badge affiche `5` ; masqué si `0` ; affiche `99+` si `> 99`.

## 8. Confirmation

- **Aucune push native ajoutée** (aucun Firebase/APNs, aucun token, aucune
  dépendance de messagerie push).
- **Contrat API inchangé** (endpoints existants uniquement).
- **Aucune dépendance ajoutée** (Riverpod, go_router déjà présents).
- **Aucun secret touché** (`key.properties`, keystore, `.env` intacts).
- **Backend / web / admin non modifiés.**

## 9. Prochaine phase recommandée

**PHASE 85-C — Push natives (optionnelle, phase séparée)** : intégration
FCM/APNs (enregistrement de token, canal backend de livraison, permissions),
délibérément hors périmètre de 85-B. Alternative plus légère à court terme :
rafraîchissement du compteur en arrière-plan (polling léger ou refresh au
`resume` de l'app) sans dépendance push.
