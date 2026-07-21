# PHASE 85-A — Audit contrat notifications (avant notifications mobiles)

**Date :** 2026-07-21 · **Base :** commit `f725e36`. **Nature :** audit
contractuel **lecture seule** (backend/web/admin/mobile) + doc. **Aucun code
modifié, aucun service push appelé, aucun secret touché, rien commité.**

## Conclusion en une phrase

Les **notifications in-app backend sont complètes et sécurisées** (auto-générées
par 9 services), **le web les utilise en entier** (avec badge unread-count). Le
**mobile lit et marque lu** mais **sans badge unread réel ni navigation depuis
une notification**. **Les push natives (FCM/APNs) n'existent PAS** (aucun
token/registre/livraison). → **Commencer par 85-B mobile in-app** (compléter
badge + navigation) ; **repousser les push natives** à une phase séparée.

---

## 1. Backend notifications — état : **PRÊT (in-app)** ✅ · Push : **ABSENT** ❌

Module `apps/backend/api/src/modules/notifications/`.

### Endpoints réels (`/notifications`, tous `JwtAuthGuard`)

| Méthode | Endpoint | Accès | Description |
|---|---|---|---|
| `POST` | `/notifications` | **admin** | Création manuelle `{ userId, title, message, type?, channel?, data? }` |
| `GET` | `/notifications/me` | user | **Mes** notifications |
| `GET` | `/notifications/me/unread-count` | user | **Compteur non lus** |
| `PATCH` | `/notifications/me/read-all` | user | Tout marquer lu |
| `GET` | `/notifications` | user/admin (`findAll`) | Liste |
| `GET` | `/notifications/:id` | owner/admin | Détail |
| `PATCH` | `/notifications/:id/read` | owner | Marquer une lue |
| `PATCH` | `/notifications/:id/archive` | owner | Archiver une |

### Modèle / champs (`NotificationEntity`)

`id`, `userId`, `title`, `message`, **`type`**, **`channel`**, **`status`**,
**`data` (jsonb)**, `readAt`, `createdAt`, `updatedAt`.

- **type** : `booking`, `payment`, `payout`, `dispute`, `kyc`, `review`, `system`.
- **channel** : `in_app`, `email`, `push` *(valeur d'enum présente mais **aucune
  livraison push** implémentée)*.
- **status** : `unread`, `read`, `archived`.
- **`data`** : refs de navigation (`bookingId`, `kycId`, `paymentId`, `payoutId`,
  `rejectionReason`, …) déposées par les services créateurs.

### Génération automatique (créées côté serveur)

`createForUser` est appelé par **9 services internes** : **bookings, payments,
payouts, kyc, disputes, support, messaging, reviews** (+ création admin).
→ Notifications **KYC, paiement, réservation, payout, litige, support, message,
avis** générées automatiquement (in-app).

### Sécurité

- Création manuelle **admin-only** (validateAdmin) → pas de spam utilisateur.
- `/me`, `/:id/read`, `/archive` scopés au propriétaire.
- Aucune donnée sensible dans les notifications (titres/messages métier ; `data`
  = ids/statuts, pas de secret).

### Push natives : **absentes**

Aucun **Firebase/FCM**, **APNs**, **device token**, `register-device-token`, ni
entité de token d'appareil (scan `grep` global). Le canal `push` est un simple
label d'enum **non branché**.

---

## 2. Web utilisateur — état : **COMPLET** ✅

`AppNavbar.tsx`, `notifications/page.tsx`, `page.tsx` consomment
`/notifications/me`, `/notifications/me/unread-count` (**badge**),
`/notifications/me/read-all`, `/notifications`.

- ✅ Notifications in-app **réelles** avec **compteur non lus** (badge navbar),
  liste, tout marquer lu. **Pas de placeholder.**
- ✅ **Le mobile peut reprendre le même contrat** (y compris `unread-count`, non
  encore utilisé côté mobile).

---

## 3. Admin — état : **auto seulement, pas d'UI d'envoi**

- Aucune **page admin** de notifications, aucun appel `POST /notifications` dans
  l'app admin.
- L'admin **ne voit pas** un centre de notifications dédié ; il **pourrait**
  envoyer via l'API (`POST /notifications`, admin-only) mais **aucune UI** ne
  l'expose.
- Les notifications **système sont générées automatiquement** par les services.
- **Risques** : spam limité (création manuelle admin-only) ; pas de fuite
  (contenu métier, scoping propriétaire). Rien à durcir pour le mobile.

---

## 4. Mobile — état : **lecture + marquage, INCOMPLET**

- `notification_service.dart` : `list()` (`GET /me`), `markAsRead(id)`
  (`PATCH /:id/read`), `markAllAsRead()` (`PATCH /me/read-all`).
- `notification_item.dart` : `id, title, message, type, status, createdAt` —
  **ne parse PAS `data`** (donc pas de cible de navigation).
- `notifications_screen.dart` : liste, état lu/non lu, « tout marquer lu », tap
  = **marque lu** (ne **navigue pas**).
- `home_screen.dart` : cloche avec **point bleu statique** (pas piloté par le
  compteur non lus).

**Manque pour des notifications in-app complètes :**
1. **Badge unread réel** : appeler `GET /notifications/me/unread-count` et piloter
   le point de la cloche (accueil) + éventuel badge onglet.
2. **Navigation depuis une notification** : parser `data` (bookingId/kycId/
   paymentId/conversation) et, au tap, router vers `/bookings/:id`, `/kyc`,
   conversation ou `/support` selon `type` + `data`.
3. (Optionnel) **archive** (`PATCH /:id/archive`) + pull-to-refresh (déjà présent).

**Manque pour les push natives :** tout (voir §6).

---

## 5. Push notifications natives — **absentes (à ne pas faire ici)**

| Élément | Présent ? |
|---|---|
| Firebase / FCM | ❌ |
| APNs | ❌ |
| `register-device-token` (endpoint) | ❌ |
| Entité device/token utilisateur | ❌ |
| Gestion permission notif mobile | ❌ |
| Dépendance push mobile | ❌ |

- **Push natives possibles maintenant : NON.** Il faut d'abord un **backend**
  (entité device-token + endpoint d'enregistrement + intégration FCM/APNs +
  secrets/config serveur) puis le **mobile** (permission + firebase_messaging /
  APNs + réception).
- **Stratégie : commencer par l'in-app** (contrat prêt, zéro secret, zéro
  plateforme) ; **push = effort séparé** (backend + secrets + iOS/Android +
  comptes Firebase/Apple).

---

## 6. Tableau de compatibilité

| Besoin notifications mobiles | Backend ? | Web ? | Admin ? | Mobile ? | Action nécessaire | Risque |
|---|---|---|---|---|---|---|
| Voir notifications in-app | ✅ `/me` | ✅ | — | ✅ | aucune | faible |
| Voir unread count | ✅ `/me/unread-count` | ✅ | — | ❌ | **mobile (badge)** | faible |
| Marquer une lue | ✅ `/:id/read` | ✅ | — | ✅ | aucune | faible |
| Tout marquer lu | ✅ `/me/read-all` | ✅ | — | ✅ | aucune | faible |
| Refresh | ✅ | ✅ | — | ✅ | aucune | faible |
| Notif KYC | ✅ (auto) | ✅ | — | ✅ (affichage) | aucune | faible |
| Notif paiement | ✅ (auto) | ✅ | — | ✅ | aucune | faible |
| Notif réservation | ✅ (auto) | ✅ | — | ✅ | aucune | faible |
| Notif message | ✅ (auto) | ✅ | — | ✅ | aucune | faible |
| Notif support | ✅ (auto) | ✅ | — | ✅ | aucune | faible |
| Navigation depuis notification | ✅ (`data`) | ✅ | — | ❌ | **mobile (parse `data` + routes)** | moyen |
| Push token mobile | ❌ | — | — | ❌ | **backend d'abord (85-D)** | élevé |
| Permission push iOS/Android | ❌ | — | — | ❌ | **phase push (85-E)** | moyen |
| Envoi FCM/APNs | ❌ | — | — | ❌ | **backend + secrets (85-E)** | élevé |
| Préférences notifications | ❌ | ❌ | — | ❌ | **phase 85-F (option)** | faible |
| Anti-spam / sécurité | ✅ (admin-only create, scoping) | ✅ | ✅ | — | aucune | faible |

---

## 7. Fichiers principaux lus

- Backend : `notifications/{notifications.controller,notifications.service}.ts`,
  `dto/create-notification.dto.ts`, entité `notifications.entity.ts`.
- Web : `app/notifications/page.tsx`, `components/AppNavbar.tsx`, `app/page.tsx`.
- Admin : `apps/admin/src/app/*` (aucune page/appel notifications).
- Mobile : `features/notifications/notification_service.dart`,
  `shared/models/notification_item.dart`, `features/notifications/notifications_screen.dart`,
  `features/home/home_screen.dart`.

## 8. Recommandation d'implémentation (sous-phases)

Backend in-app **prêt** → on **saute** le backend in-app :

- **PHASE 85-B (recommandée) — Notifications in-app mobile** : badge unread réel
  (`/me/unread-count` → cloche accueil) + **navigation depuis une notification**
  (parse `data`, routes booking/kyc/conversation/support). Aucune modification
  backend.
- **PHASE 85-C — QA notifications in-app** (mobile).
- **PHASE 85-D — Backend push tokens** (entité device-token + endpoint
  d'enregistrement) — **séparée** (touche backend/DB).
- **PHASE 85-E — Push natives FCM/APNs** (mobile + backend + secrets + comptes
  Firebase/Apple) — **séparée, effort élevé**.
- **PHASE 85-F — Préférences notifications** (option).

## 9. Prochaine phase précise

**PHASE 85-B — Notifications in-app mobile** : aucune modification
backend/web/admin ; réutilisation stricte de `/notifications/me`,
`/me/unread-count`, `/:id/read`, `/me/read-all` + parsing `data` pour la
navigation.

---

## Qualité (cette phase — aucun code modifié)

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 71/71 |

**Aucun code backend/web/admin/mobile modifié. Aucun service push réel appelé.
Aucun secret touché. Rien commité.**
