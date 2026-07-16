# ColiGo — Checklist QA des parcours critiques

> **Statut du projet côté tests.** Aucune infrastructure de test automatisé
> n'est installée (pas de Jest, ts-jest, Vitest ni Playwright ; aucun script
> `test`). Cette checklist est donc la référence de validation manuelle. Aucun
> parcours ci-dessous ne doit être marqué « validé » tant qu'il n'a pas été
> exécuté réellement en environnement de développement.
>
> **Contraintes d'environnement de test.**
> - `FILE_STORAGE_DRIVER=local` (aucun appel Azure réel).
> - `EMAIL_PROVIDER` non défini → mode `console` : aucun email réel envoyé, les
>   logs email sont marqués `SKIPPED`.
> - Stripe en clés de test (`sk_test_...`) uniquement — jamais de clé `live`.
> - OpenAI (modération messages) : mocké ou désactivé si non configuré.
> - `ENABLE_RETENTION_MAINTENANCE` **non défini** en test : la suppression réelle
>   de fichiers KYC reste bloquée, seul le `dryRun` est possible.

Légende statut : `[ ]` à tester · `[m]` validé manuellement · `[a]` automatisé.

---

## Parcours 1 — Authentification

**Préconditions :** API démarrée, base accessible.
**Endpoints :** `POST /auth/register`, `POST /auth/login`, `GET /users/me`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Inscription avec email neuf | 201, utilisateur créé, aucun `passwordHash` dans la réponse | [ ] |
| 2 | Connexion valide | Token JWT renvoyé | [ ] |
| 3 | `GET /users/me` avec token | Profil courant, sans `passwordHash` | [ ] |
| 4 | Appel d'une route protégée sans token | 401 | [ ] |
| 5 | Route admin (`GET /users`) avec un token utilisateur normal | 403 | [ ] |

**Vigilance :** champs texte bornés (`@MaxLength` sur firstName/lastName/password/…). `passwordHash` chargé seulement pour l'authentification, jamais renvoyé (`toSafeUser`).

---

## Parcours 2 — Colis

**Endpoints :** `POST /parcels`, `GET /parcels`, `GET /parcels/:id`, `PATCH /parcels/:id`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Créer un colis | 201, statut `published` | [ ] |
| 2 | `GET /parcels` **sans token** | 401 (route protégée depuis LOT 46-1) | [ ] |
| 3 | `GET /parcels` en tant que tiers | Liste **sans** `recipientName`/`recipientPhone` ; expéditeur sans email/téléphone | [ ] |
| 4 | `GET /parcels/:id` en tant que **propriétaire** | `recipientName`/`recipientPhone` visibles | [ ] |
| 5 | `PATCH /parcels/:id` sur le colis d'autrui | Refus | [ ] |
| 6 | `senderId` du corps ≠ token | Refus (pas d'usurpation) | [ ] |

**Vigilance :** la projection `toVisibleParcel` masque destinataire/téléphone hors propriétaire/admin.

---

## Parcours 3 — Trajets

**Endpoints :** `POST /trips`, `GET /trips`, `GET /trips/:id`, `PATCH /trips/:id`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Créer un trajet | 201, statut `published` | [ ] |
| 2 | `GET /trips` | Voyageur projeté **sans** email/téléphone/adresse | [ ] |
| 3 | `PATCH /trips/:id` sur le trajet d'autrui | Refus | [ ] |
| 4 | `travelerId` du corps ≠ token | Refus | [ ] |

---

## Parcours 4 — Matching

**Endpoints :** `GET /matching/parcel/:parcelId/suggestions`, `GET /matching/trip/:tripId/suggestions`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Suggestions pour un colis (mêmes pays, capacité suffisante) | Trajet listé, `matchScore`, `matchReasons`, `estimatedPriceUsd`, `availableWeightKg` | [ ] |
| 2 | Trajet avec capacité **< poids du colis** | **Exclu** (règle éliminatoire) | [ ] |
| 3 | Trajet à date de départ passée | Exclu | [ ] |
| 4 | Pays de départ/arrivée différents | Exclu | [ ] |
| 5 | Voyageur = expéditeur | Exclu | [ ] |
| 6 | Suggestions pour un trajet | Colis projeté **sans** destinataire ni téléphone | [ ] |
| 7 | Page web `/matching?parcelId=` | Consomme la route backend, n'affiche aucune donnée sensible | [ ] |

**Vigilance :** prix estimé = `calculateColigoPrice` (6,99 $/kg, 4,99 $ fixe, 15 %). Aucune règle recalculée côté front.

---

## Parcours 5 — Réservation

**Endpoints :** `POST /bookings`, `GET /bookings/:id`, `PATCH /bookings/:id`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Réserver depuis une suggestion (`{ parcelId, tripId }`) | 201, statut `pending`, paiement `unpaid` | [ ] |
| 2 | Montants (prix, commission, part voyageur) | **Recalculés backend**, jamais issus du client | [ ] |
| 3 | Capacité du trajet | Décrémentée du poids du colis | [ ] |
| 4 | Annulation | Capacité restaurée | [ ] |
| 5 | `GET /bookings/:id` par un tiers | 403 | [ ] |

---

## Parcours 6 — Paiement / Wallet / Payout

**Endpoints :** `POST /payments/bookings/:id/checkout` (ou équivalent), `GET /payments/me/wallet`, `GET /payouts`, `PATCH /payouts/:id/processing|mark-paid|failed`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Créer le paiement | Session Stripe Checkout (test), montant = `booking.priceUsd` en cents | [ ] |
| 2 | Métadonnées Stripe | Commission, frais fixes, part voyageur présents | [ ] |
| 3 | Wallet voyageur | « libérable » / « à traiter » — jamais « payé » pour un `released` | [ ] |
| 4 | Payout après libération | Statut `PAYABLE` (≠ `PAID`) | [ ] |
| 5 | Admin : `PATCH /payouts/:id/mark-paid` **sans** passage par `processing` | Refus (transition invalide) | [ ] |
| 6 | Admin : `mark-paid` sans référence de virement | Refus | [ ] |
| 7 | Réponses/logs | Aucun secret Stripe exposé | [ ] |

**Vigilance :** `PAYABLE` → `PENDING` (en traitement) → `PAID` uniquement avec référence. Aucun transfert automatique.

---

## Parcours 7 — KYC

**Endpoints :** `POST /kyc/uploads`, `POST /kyc/submit`, `GET /kyc/files/:fileId`, `GET /kyc/me`, `PATCH /kyc/:id/review`, `POST /kyc/admin/retention/cleanup`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Upload d'un JPG/PNG/PDF valide | fileId opaque renvoyé ; **aucun** `storagePath` | [ ] |
| 2 | Upload d'un fichier renommé (mauvais magic bytes) | Refus (détection par signature binaire) | [ ] |
| 3 | Upload > 8 Mo | Refus | [ ] |
| 4 | `GET /kyc/files/:fileId` par le **propriétaire** | Flux du fichier | [ ] |
| 5 | Idem par un **tiers** | 403 | [ ] |
| 6 | Soumission KYC | Notification « Vérification d'identité soumise » | [ ] |
| 7 | Review admin approuvé/refusé | `isKycVerified` mis à jour ; notification + email (SKIPPED en console) | [ ] |
| 8 | `POST /kyc/admin/retention/cleanup` sans corps | `dryRun: true` par défaut, rapport **sans** `storagePath` | [ ] |
| 9 | Cleanup `dryRun: false` sans `ENABLE_RETENTION_MAINTENANCE` | 403 | [ ] |

**Vigilance :** stockage privé (local ou Azure) ; fichier d'un dossier `pending/under_review/approved` jamais candidat à suppression.

---

## Parcours 8 — Litiges

**Endpoints :** `POST /disputes`, `GET /disputes/:id`, `PATCH /disputes/:id/review`, `PATCH /disputes/:id/resolve`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Ouvrir un litige en tant que participant | 201 ; réservation passe `disputed` | [ ] |
| 2 | Ouvrir sur la réservation d'autrui | 403 | [ ] |
| 3 | `evidenceUrls` : `javascript:` ou > 5 liens | Refus (http/https, max 5, 500 car.) | [ ] |
| 4 | Décision `refund_sender` | Remboursement Stripe réel ; réservation `cancelled` | [ ] |
| 5 | Décision `partial_refund` | Remboursement partiel ; **pas** de fausse livraison forcée | [ ] |
| 6 | `release_traveler_payment` **sans** livraison confirmée | Refus explicite | [ ] |
| 7 | `release_traveler_payment` avec livraison confirmée | Payout `PAYABLE` créé — **pas** `PAID` | [ ] |
| 8 | Vue utilisateur | Aucune note interne admin exposée | [ ] |

---

## Parcours 9 — Support

**Endpoints :** `POST /support-tickets`, `GET /support-tickets/me`, `GET /support-tickets/:id`, `POST /support-tickets/:id/messages`, `PATCH /support-tickets/admin/:id/status`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Créer un ticket (`category` + `subject` + `description` non vides) | 201 ; message « Votre demande a été reçue » | [m] |
| 2 | `GET /support-tickets/me` | Uniquement ses tickets | [m] |
| 3 | `GET /support-tickets/:id` d'un autre utilisateur | 403 | [m] |
| 4 | Réponse admin (non interne) | Notification à l'utilisateur | [m] |
| 5 | Note interne admin (`isInternalNote: true`) | **Jamais** renvoyée à l'utilisateur | [m] |
| 6 | `PATCH .../admin/:id/status` (route `/status`, corps `{ status }`) | Statut mis à jour, notification honnête | [m] |

> **Correction DOC-01 (PHASE 50-4).** Cette checklist annonçait « sujet ≥ 5,
> description ≥ 20 » : **c'était faux**. `CreateSupportTicketDto` n'impose
> **aucun `MinLength`** — seulement `@IsNotEmpty()`, `subject` max 180 et
> `description` max 4000. Vérifié en runtime : une description de 10 caractères
> est acceptée (**201**). Le champ de note interne admin est **`isInternalNote`**.
> Parcours validé manuellement en PHASE 50-3 (voir `manual-qa-run.md` §12.6).

---

## Parcours 10 — Messagerie

**Endpoints :** `GET /messaging/conversations`, `GET /messaging/bookings/:id/messages`, `POST /messaging/bookings/:id/messages`, `PATCH /messaging/messages/:id/report`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Liste des conversations | Liées aux réservations de l'utilisateur | [ ] |
| 2 | Messages d'une réservation dont on n'est pas participant | 403 | [ ] |
| 3 | Envoyer un message | Enregistré avec le bon `senderId`, notification au destinataire (pas à soi) | [ ] |
| 4 | Message renvoyé à l'auteur | **Sans** `aiReason`/`aiRiskLevel`/`aiAnalysis` (analyse interne masquée) | [ ] |
| 5 | Correspondant affiché | **Sans** email ni téléphone | [ ] |
| 6 | Signaler son propre message | Refus | [ ] |
| 7 | Admin `/message-reports` | Voit signalements, analyse IA et identités complètes | [ ] |

---

## Parcours 11 — Notifications / Emails

**Endpoints :** `GET /notifications/me`, `PATCH /notifications/me/read-all`, `GET /emails/admin/logs`.

| # | Étape | Résultat attendu | Statut |
|---|---|---|---|
| 1 | `GET /notifications/me` | Uniquement ses notifications | [ ] |
| 2 | Marquer une notification / tout comme lu | État mis à jour | [ ] |
| 3 | Email en mode `console` | Log `SKIPPED` — **jamais** `SENT` | [ ] |
| 4 | Email avec provider configuré (resend/brevo) | `SENT` seulement après envoi réussi | [ ] |
| 5 | Admin `/emails` | Statuts `sent`/`failed`/`skipped` honnêtes ; « Ignorés » = mode console | [ ] |

---

## Parcours 12 — Admin

**Pages :** `/`, `/users`, `/account-moderation`, `/kyc`, `/bookings`, `/parcels`, `/trips`, `/payments`, `/payouts`, `/disputes`, `/support`, `/message-reports`, `/emails`, `/risk-center`, `/audit-logs`, `/statistics`.

| # | Vérification transversale | Résultat attendu | Statut |
|---|---|---|---|
| 1 | Chargement de chaque page | Données réelles de l'API, aucun mock | [ ] |
| 2 | Statuts affichés | Champs `status`/`paymentStatus` corrects (pas `statut`) | [ ] |
| 3 | Chiffres dashboard & statistiques | Correspondent aux clés API (`travelers`, `totalTravelerPayouts*`) | [ ] |
| 4 | Actions sensibles (modération, KYC, litige, payout) | Confirmation via `AdminConfirmModal` | [ ] |
| 5 | Boutons pendant traitement | Désactivés (pas de double-clic) | [ ] |
| 6 | Erreur API / accès refusé | Message clair, pas de faux succès | [ ] |

---

## Points de vigilance transverses (régressions à surveiller)

- **Champs API francisés** (`statut`, `demandeer`, `moderationStatut`, `relatedColisId`…) : cause récurrente de bugs admin des LOT 40 à 44. Vérifier après tout `rechercher-remplacer`.
- **Ownership → 403** (et non 400) sur l'accès aux ressources d'autrui.
- **Aucun `storagePath` / secret / chemin local** dans une réponse ou un log.
- **`PAYABLE` ≠ `PROCESSING` ≠ `PAID`** ; « libérable » ≠ « versé ».
- **Compilation backend non vérifiée** : plusieurs lots backend (40-1 → 47-2)
  se sont accumulés sans build. Lancer `pnpm --filter @coligo/backend-api build`
  avant toute mise en recette est la priorité absolue.

## Commandes utiles

```bash
# Compilation (aucune n'a été lancée pendant le développement des lots)
pnpm --filter @coligo/backend-api build
pnpm --filter @coligo/web build
pnpm --filter @coligo/admin build

# Démarrage dev
pnpm dev:api
pnpm dev:web
pnpm dev:admin
```
