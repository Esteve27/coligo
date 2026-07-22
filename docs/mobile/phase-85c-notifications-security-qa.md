# PHASE 85-C — QA sécurité & robustesse notifications in-app mobile

**Date :** 2026-07-22 · **Base :** commit `8ae2bb2` (`feat(mobile): improve
in-app notifications`). **Périmètre :** `apps/mobile` **uniquement**.
**Aucune push native, aucun contrat API modifié, backend/web/admin intacts,
aucun secret touché, rien commité.**

## Objectif

QA ciblée des notifications in-app mobile (badge unread, mark read, mark all
read, navigation, `data` mal formé, erreurs réseau, absence de push native,
absence de logs sensibles) avant de passer au tracking/preuves/statuts livraison.

---

## 1. Points QA vérifiés

| Point | État | Détail |
|---|---|---|
| `unread-count` appelle `GET /notifications/me/unread-count` | ✅ | `NotificationService.getUnreadCount` |
| Parsing `{ unread }` robuste (`num`, `String`) | ✅ | test dédié |
| Count absent / corps mal formé → `0` sans crash | ✅ | `null`, liste, map sans clé, string non numérique → `0` |
| Badge masqué si `0` | ✅ | `if (count > 0)` dans `_BellButton` |
| Badge exact de `1` à `99` | ✅ | `_UnreadBadge` |
| Badge `99+` si `> 99` | ✅ | `_UnreadBadge` |
| Mark read rafraîchit le compteur | ✅ | `invalidate(notificationsUnreadCountProvider)` |
| Mark all read rafraîchit le compteur | ✅ | idem + liste |
| Pull-to-refresh rafraîchit liste + compteur | ✅ | `onRefresh` invalide les deux |
| `data` null / non-Map / types inattendus → aucun crash | ✅ | `data is Map ? … : null`, `ref()` via `toString()` |
| Navigation `kyc` → `/kyc` | ✅ | route existante |
| Navigation `payout` → `/wallet` | ✅ | route existante |
| `booking`/`payment`/`dispute`/`review` + `bookingId` → `/bookings/:id` | ✅ | route existante |
| `system` + `messageId` + `bookingId` → `/messages/:bookingId` | ✅ | route existante |
| `system` + `ticketId` → `/support` | ✅ | route existante |
| Type inconnu / `data` insuffisant → pas de route, aucun crash | ✅ | `notificationRoute` renvoie `null` |
| Notification déjà lue → pas de re-mark inutile | ✅ | `if (!item.isRead)` |
| Erreur réseau **liste** affichée proprement | ✅ | `ErrorStateView` + retry (déjà présent) |
| Erreur `unread-count` ne casse pas l'accueil | ✅ | `valueOrNull ?? 0` → badge simplement masqué |
| Erreur **mark read** affichée proprement | ✅ **(corrigé)** | try/catch + `SnackBar`, navigation non bloquée |
| Erreur **mark all read** affichée proprement | ✅ **(corrigé)** | try/catch + `SnackBar` |
| Aucun secret / log sensible | ✅ | aucun `print`/log ; SnackBar générique sans donnée |
| Aucune push native | ✅ | aucun FCM/APNs/token/dépendance |

## 2. Problèmes trouvés

Un seul problème réel de robustesse (les autres points étaient déjà conformes) :

- **Mark read / mark all read sans gestion d'erreur.** En cas d'échec réseau du
  `PATCH` :
  - `markAllAsRead` (bouton d'en-tête) : échec **silencieux**, aucun retour
    utilisateur.
  - `markAsRead` (tap sur une carte) : l'exception interrompait le callback
    **avant** `context.push(route)` → la notification ne s'ouvrait pas et
    aucun message n'était affiché.

## 3. Corrections effectuées (dans le périmètre autorisé)

- `notifications_screen.dart` :
  - **mark all read** : enveloppé dans `try/catch` ; sur erreur, `SnackBar`
    clair (`markAllReadError`), aucun crash.
  - **mark read (tap carte)** : enveloppé dans `try/catch` ; sur erreur,
    `SnackBar` clair (`markReadError`) **et la navigation vers la cible se fait
    quand même** (le marquage lu est un effet de bord, pas un pré-requis).
  - `ScaffoldMessenger` capturé avant l'`await` (pas d'usage de `context` à
    travers un gap async).
- `app_strings.dart` : ajout de `markReadError` et `markAllReadError` (FR/EN),
  messages **génériques** (aucune donnée sensible exposée).

Aucune autre correction applicative nécessaire : parsing, tolérance `data`,
badge, navigation et refresh étaient déjà conformes.

## 4. Badge unread-count — confirmé

Réel via `GET /notifications/me/unread-count`, parsing tolérant (`0` par défaut),
masqué si `0`, exact `1`–`99`, `99+` au-delà. Erreur de chargement → badge
masqué (jamais de badge fantôme ni de crash de l'accueil).

## 5. Mark read / mark all read — confirmés

- `PATCH /notifications/:id/read` et `PATCH /notifications/me/read-all` appelés
  (tests d'endpoint).
- Compteur et liste rafraîchis après succès.
- Erreurs affichées proprement (SnackBar), sans crash ; propagation service
  vérifiée par test.

## 6. Navigations — confirmées

`kyc→/kyc`, `payout→/wallet`, `booking|payment|dispute|review + bookingId→
/bookings/:id`, `system + messageId + bookingId→/messages/:bookingId`,
`system + ticketId→/support`, sinon `null` (reste sur la liste). Toutes les
routes existent (`app/router.dart`). Aucune route inventée.

## 7. Sécurité / confidentialité

- Aucun `print` / log de payload ou d'identifiant dans le flux notifications.
- Messages d'erreur **génériques** (pas d'ID, pas de détail backend, pas de
  stack) → rien de sensible affiché.
- Aucun secret manipulé (`.env`, `key.properties`, keystore non touchés).
- Navigation **liste blanche** de routes internes : aucune ouverture d'URL
  arbitraire depuis `data` (pas de deep-link non contrôlé).

## 8. Absence de push native — confirmée

Aucun Firebase, aucun APNs, aucun token push, aucune simulation de push, aucune
dépendance de messagerie ajoutée. Le badge se met à jour uniquement sur action
(ouverture d'écran, mark read/all, pull-to-refresh).

## 9. Tests ajoutés / renforcés

- `test/notification_test.dart` :
  - `unread-count` : map sans clé `unread` → `0`, `unread` String → parsé,
    string non numérique → `0` ;
  - `markAsRead` / `markAllAsRead` : bons endpoints **et** propagation d'erreur
    réseau ;
  - `list()` : corps non-liste → vide, éléments non-Map ignorés ;
  - `NotificationItem` : `data` avec types inattendus (numérique, map imbriquée,
    booléen, null) → `ref()` sans crash + route dérivée valide ; tous champs
    manquants → aucun crash.
- `test/notification_screen_test.dart` (nouveau) :
  - erreur « tout marquer lu » → SnackBar clair, aucun crash ;
  - erreur « marquer lu » (tap carte) → SnackBar clair, aucun crash.
- `test/notification_badge_test.dart` : badge 0 masqué / 5 affiché / 99+
  (inchangé, toujours vert).

**Total mobile : 96/96 tests** (86 → 96, +10). Mocks/fakes uniquement, aucun
réseau réel, aucune push simulée.

## 10. Limites restantes

- Pas de mise à jour temps réel (pas de push native — repoussé volontairement).
- Pas de polling périodique du compteur (rafraîchissement à la demande).
- `payout → /wallet` et `review → /bookings/:id` : pas d'écran de détail dédié
  mobile (routes non inventées).
- Badge sur la cloche d'accueil uniquement (pas sur l'onglet de navigation).

## 11. Prochaine phase recommandée

**Tracking / preuves / statuts de livraison** (colis en transit, preuve de
remise, changements de statut) — les notifications `booking`/`system` associées
sont déjà routées vers `/bookings/:id`. Les **push natives (FCM/APNs)** restent
une phase séparée ultérieure, hors périmètre ici.
