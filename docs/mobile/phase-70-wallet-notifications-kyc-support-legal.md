# PHASE 70 — Wallet + Notifications + KYC + Support + Legal mobile

**Date :** 2026-07-19 · **Statut :** ✅ validée (code + `analyze` + `test`).
**Périmètre :** `apps/mobile/**` uniquement (aucun changement web / admin /
backend / Stripe / migration). Backend lu en **lecture seule**.

Réf. : [`mobile-api-contract.md`](./mobile-api-contract.md) ·
[`mobile-roadmap.md`](./mobile-roadmap.md) ·
[`phase-69-bookings-tracking-messages.md`](./phase-69-bookings-tracking-messages.md).

---

## 1. Objectif

Écrans secondaires du MVP : Portefeuille, Notifications, KYC, Support, Cadre
légal — avec états loading/error/empty et **appels API réels uniquement sur des
endpoints existants**. **Sans** Stripe / checkout / paiement / payout / refund /
webhook. Architecture PHASE 65→69 préservée (Riverpod, GoRouter, Dio, secure
storage, thème ColiGo). Aucun scaffold refait.

---

## 2. Endpoints réellement utilisés (aucun inventé)

| Écran / action | Méthode · route | Notes |
|---|---|---|
| Portefeuille | `GET /payments/me/wallet` | `{ currency, summary, transactions }` — **lecture seule** |
| Notifications | `GET /notifications/me` | mes notifications |
| Notif. marquer lu | `PATCH /notifications/:id/read` · `PATCH /notifications/me/read-all` | actions réelles |
| KYC statut | `GET /kyc/me` | dossier le plus récent **ou `null`** (aucun dossier) |
| Support — mes tickets | `GET /support-tickets/me` | liste |
| Support — création | `POST /support-tickets` | `{ category, subject, description, priority? }` → 201 |
| Cadre légal | *(aucun)* | contenu **statique local** |

**Endpoints volontairement NON utilisés** : `POST /kyc/uploads` + `POST /kyc/submit`
(upload multipart de pièce — hors périmètre « pas d'upload complexe »), `GET /payouts`
(le résumé wallet contient déjà `paidOutUsd`/`payoutProcessingUsd`), et tout
`payments/*` d'action (paiement/refund/release).

---

## 3. Écrans implémentés

| Écran | Fichier | Contenu | Actions |
|---|---|---|---|
| Portefeuille | `features/wallet/wallet_screen.dart` | Carte « disponible » + tuiles (sous séquestre, en traitement, versé, encaissé) + transactions + note lecture seule | **Aucune** (affichage) |
| Notifications | `features/notifications/notifications_screen.dart` | Liste lu/non-lu, badge, date, empty/error | **Marquer lu** (par item + tout) |
| KYC | `features/kyc/kyc_screen.dart` | Carte statut (vérifié / en attente / examen / refusé / non vérifié) + explication + dates + motif de refus | **Affichage** (soumission sur web) |
| Support | `features/support/support_screen.dart` + `create_ticket_screen.dart` | Liste de mes tickets + formulaire (catégorie, priorité, sujet, message) | **Création active** |
| Cadre légal | `features/legal/legal_screen.dart` | 6 sections (CGU, objets interdits, responsabilités, paiement & litiges, confidentialité, KYC & sécurité) + **avertissement MVP** | Statique |

**États** : `AsyncValue` Riverpod (`FutureProvider.autoDispose`) → loading / data
/ error ; liste vide = empty state ; création de ticket en `submitting` local.

**Nouveaux éléments :**
- `shared/models/` : `wallet.dart` (Wallet + WalletSummary + WalletTransaction),
  `notification_item.dart`, `kyc_status.dart`, `support_ticket.dart`
  (+ `CreateSupportTicketRequest`).
- `features/*/` : `wallet_service.dart`, `notification_service.dart`,
  `kyc_service.dart`, `support_service.dart`, écrans + `create_ticket_screen.dart`.
- `app/providers.dart` : services + `walletProvider`, `notificationsProvider`,
  `kycStatusProvider`, `myTicketsProvider`.
- `app/router.dart` : route `/support/new`.
- i18n : libellés wallet / notifications / KYC (labels + explications) / support
  (catégories, priorités, statuts) / disclaimer légal.

---

## 4. Statut par écran (transparence)

- **Wallet : LECTURE SEULE.** Aucun bouton payer/retirer. Montants affichés tels
  que renvoyés ; `releasedUsd` n'est **jamais** présenté comme un solde
  disponible (règle du contrat). Solde affiché = `availableUsd`.
- **Notifications : RÉELLES** (liste + marquage lu réel). Écran vide propre si
  aucune notification.
- **KYC : AFFICHAGE / STATUT seulement.** La soumission de pièce (upload
  multipart) reste sur le web — indiqué clairement dans l'app. Aucun faux KYC
  validé, aucun document stocké localement.
- **Support : ACTIF** (création de ticket réelle + liste). Pas de pièce jointe.
- **Legal : INDICATIF MVP** (statique, non contractuel, avertissement affiché).

## 5. Actions volontairement désactivées / absentes

- Aucun paiement, retrait, payout, refund, checkout, webhook (hors périmètre).
- Pas d'upload/soumission KYC mobile (upload complexe évité).
- Pas de pièce jointe support ; pas de fil de réponse ticket (lecture liste seule).

---

## 6. Qualité

| Contrôle | Commande (`apps/mobile`) | Résultat |
|---|---|---|
| Dépendances | `flutter pub get` | ✅ OK |
| Analyse statique | `flutter analyze` | ✅ **0 erreur** |
| Tests | `flutter test` | ✅ **31/31 vert** |
| Build APK debug | `flutter build apk --debug` | ⏸️ **non retenté** (RAM machine, OOM Gradle — non-code, cf. PHASE 66) |

**Tests ajoutés :** `wallet_model_test.dart`, `secondary_models_test.dart`
(notification + KYC + support). Les 24 tests PHASE 67→69 restent verts.

---

## 7. Navigation

Toutes accessibles depuis **Compte** (liens déjà en place PHASE 67) : Modifier
mes informations, **Vérifier mon identité** (`/kyc`), **Portefeuille**
(`/wallet`), Mes réservations, **Notifications** (`/notifications`), **Support**
(`/support` → `/support/new`), **Cadre légal** (`/legal`). Tout derrière la garde
d'auth (non connecté → `/login`). Retour arrière propre, aucune boucle GoRouter
(analyse + smoke test verts).

---

## 8. Comment tester localement

1. Backend ColiGo démarré (`http://localhost:4000`, préfixe `/api/v1`).
2. `cd apps/mobile && flutter run` (émulateur Android → base `10.0.2.2` ;
   web/desktop → `--dart-define=API_BASE_URL=http://localhost:4000/api/v1`).
3. Compte → **Portefeuille** (solde à zéro si aucun gain) · **Notifications**
   (marquer lu) · **Vérifier mon identité** (statut) · **Support** → **Nouveau
   ticket** → envoyer → le ticket apparaît dans la liste · **Cadre légal**.

---

## 9. Limites restantes

- Wallet non paginé ; pas d'action de versement (par conception).
- KYC : soumission de pièce sur mobile à faire dans une phase dédiée (sélecteur
  de fichiers + multipart sécurisé + validation magic bytes).
- Support : pas de conversation de ticket ni de pièce jointe mobile.
- Legal : contenu **indicatif**, à valider juridiquement avant lancement.
- **Build APK** toujours dépendant de la RAM machine (non retenté).

---

## 10. Prochaine étape

MVP fonctionnel côté écrans. Étapes suivantes possibles : **paiement mobile**
(checkout Stripe + deep link `coligo://`, webhook source de vérité), **upload
KYC mobile**, puis **build APK / test appareil** sur une machine avec assez de RAM.
