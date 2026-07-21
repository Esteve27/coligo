# PHASE 83-A — Audit contrat KYC ColiGo (avant KYC mobile complet)

**Date :** 2026-07-21 · **Base :** commit `02f61d1`. **Nature :** audit contractuel
**lecture seule** (backend/web/admin/mobile) + doc. **Aucun code modifié, aucun
document d'identité utilisé, aucun secret touché, rien commité.**

## Conclusion en une phrase

Le **backend KYC est complet et sécurisé** (upload multipart, submit, review
admin, stockage privé). Le **web et l'admin l'utilisent déjà en entier**. Seul
le **mobile n'a pas encore l'upload natif** (il lit le statut + redirige vers le
web). → **On peut aller directement au KYC mobile upload** (réutilisation du
contrat existant, sans toucher backend/admin).

---

## 1. Backend KYC — état : **PRÊT** ✅

Module `apps/backend/api/src/modules/kyc/` (controller + service +
`kyc-storage.service` + DTOs + entités + retention).

### Endpoints réels (`/kyc`, tous sous `JwtAuthGuard`)

| Méthode | Endpoint | Rôle | Description |
|---|---|---|---|
| `POST` | `/kyc/uploads` | user | **Upload multipart** (`FileInterceptor('file')`), body `{ kind }` ; throttle 20/60s ; max **8 Mo** → renvoie `{ fileId, kind, mimeType, sizeBytes }` |
| `POST` | `/kyc/submit` | user | Crée le dossier à partir des `fileId` + métadonnées |
| `GET` | `/kyc/me` | user | Dossier le plus récent **ou `null`** (déjà utilisé mobile) |
| `GET` | `/kyc` | **admin** | Liste tous les dossiers |
| `GET` | `/kyc/:id` | owner/admin | Détail d'un dossier |
| `GET` | `/kyc/files/:fileId` | owner/admin | **Téléchargement privé** du document (stream, `no-store`) |
| `PATCH` | `/kyc/:id/review` | **admin** | Approuve / rejette (raison ≥ 10 car. obligatoire au rejet) |
| `POST` | `/kyc/admin/retention/cleanup` | admin | Maintenance rétention (dryRun par défaut) |

### Champs attendus

- **`POST /kyc/uploads`** (multipart) : champ fichier `file` + `kind` ∈
  `document_front | document_back | selfie_with_document` (`KycFileKind`).
- **`POST /kyc/submit`** (`SubmitKycDto`) :
  - `documentType` ∈ `passport | national_id | driver_license | residence_permit`
  - `documentFrontFileId` (UUID, **requis**)
  - `documentBackFileId` (UUID, optionnel)
  - `selfieWithDocumentFileId` (UUID, **requis**)
  - `documentNumber?`, `documentCountry?`, `documentExpirationDate?` (ISO date)
- **`PATCH /kyc/:id/review`** (`ReviewKycDto`) : `status` ∈ `approved | rejected`,
  `rejectionReason?` (**≥ 10 car. obligatoire si `rejected`**).

### Statuts (`KycStatus`)

`pending` · `under_review` · `approved` · `rejected` (+ « aucun dossier » = `null`).
`rejectionReason` (text) + `reviewedById` + `reviewedAt` stockés.

### Stockage & sécurité (déjà en place)

- Upload multipart **réel** ; fichiers stockés via `PrivateStorageService`
  (**local ou Azure**), clé interne `<userId>/<fileId>.<ext>` **jamais** exposée.
- **Détection du type par magic bytes** (pas l'extension) : JPG/PNG/PDF pour les
  documents, JPG/PNG pour le selfie ; limite **8 Mo** ; **checksum SHA-256**.
- Accès fichier **owner ou admin** uniquement (`findAuthorizedFile`).
- **Re-soumission possible après rejet** (`submit` bloque seulement s'il existe
  déjà un dossier `pending`/`under_review`, ou un dossier `approved`).
- Seul `PATCH /kyc/:id/review` positionne `user.isKycVerified` (jamais le submit).
- Notifications in-app + **emails** (approuvé / rejeté) automatiques.

**Aucun endpoint manquant** pour un upload mobile.

---

## 2. Web utilisateur KYC — état : **UPLOAD RÉEL COMPLET** ✅

`apps/web/src/app/kyc/page.tsx` (+ `lib/api.ts`) consomme :
`GET /kyc/me`, `POST /kyc/uploads` (multipart), `POST /kyc/submit`.

- Flux multi-étapes réel : upload recto/verso + **selfie avec pièce**, consignes
  photo, états `pending`/`approved`/`rejected`, re-soumission après rejet.
- **Ce n'est PAS un placeholder** : c'est le flux de référence.
- ✅ **Le mobile peut reprendre exactement le même contrat.**

---

## 3. Admin KYC — état : **REVIEW COMPLET** ✅

`apps/admin/src/app/kyc/page.tsx` consomme : `GET /kyc` (liste), `GET
/kyc/files/:fileId` (**visualisation des documents**), `PATCH /kyc/:id/review`
(approve/reject + `rejectionReason`).

- ✅ L'admin **peut réellement traiter** un KYC (voir documents, approuver,
  rejeter avec raison).
- ✅ Sécurité correcte : rôle admin requis, accès fichiers restreint owner/admin,
  raison de rejet obligatoire (≥ 10 car.), dossier fermé non ré-éditable.

---

## 4. Mobile KYC — état : **LECTURE SEULE** (pas d'upload) ⚠️

- `features/kyc/kyc_screen.dart` : affiche statut + étapes + boutons « Vérifier
  mon compte » (ouvre le web via `url_launcher`) et « Contacter l'assistance ».
- `features/kyc/kyc_service.dart` : uniquement `GET /kyc/me`.
- `shared/models/kyc_status.dart` : `{ status, documentType, rejectionReason,
  reviewedAt, createdAt }`.
- Route `/kyc` ; tests : `secondary_models_test.dart` couvre `KycStatusModel`.
- **Manque pour l'upload natif** : sélection d'images (caméra/galerie), envoi
  **multipart** des 2–3 fichiers vers `/kyc/uploads`, puis `POST /kyc/submit`,
  formulaire métadonnées (type de document, n°, pays, expiration), gestion
  re-soumission.
- **Dépendances potentielles (plus tard, justifiées)** :
  - `image_picker` — caméra + galerie (recto/verso + selfie). ✅ nécessaire.
  - Multipart : **`dio` gère déjà** `FormData`/`MultipartFile` → **aucune** dep
    HTTP supplémentaire.
  - `file_picker` — **optionnel** seulement si l'on veut aussi les **PDF** depuis
    le système de fichiers (le backend accepte le PDF pour les documents).

---

## 5. Tableau de compatibilité

| Besoin KYC mobile | Backend ? | Web ? | Admin ? | Mobile ? | Action nécessaire | Risque |
|---|---|---|---|---|---|---|
| Voir statut KYC | ✅ `/kyc/me` | ✅ | — | ✅ | aucune | faible |
| Soumettre document identité | ✅ `/kyc/uploads`+`/submit` | ✅ | — | ❌ | **mobile upload** | moyen (perms caméra) |
| Soumettre selfie/preuve | ✅ (`selfie_with_document` requis) | ✅ | — | ❌ | **mobile upload** | moyen |
| Envoyer métadonnées document | ✅ (`SubmitKycDto`) | ✅ | — | ❌ | **formulaire mobile** | faible |
| Voir `pending` | ✅ | ✅ | ✅ | ✅ | aucune | faible |
| Voir `approved` | ✅ | ✅ | ✅ | ✅ | aucune | faible |
| Voir `rejected` | ✅ | ✅ | ✅ | ✅ | aucune | faible |
| Voir raison de refus | ✅ `rejectionReason` | ✅ | ✅ | ✅ (modèle) | afficher dans l'UI (déjà partiel) | faible |
| Re-soumettre après rejet | ✅ (submit ré-autorisé) | ✅ | — | ❌ | **mobile upload** | faible |
| Admin consulter document | ✅ `/kyc/files/:id` | — | ✅ | — | aucune | faible |
| Admin approuver | ✅ `/kyc/:id/review` | — | ✅ | — | aucune | faible |
| Admin refuser avec raison | ✅ (raison ≥ 10) | — | ✅ | — | aucune | faible |
| Sécurité accès user/admin | ✅ (guard + rôle + owner) | ✅ | ✅ | ✅ | conserver | faible |
| Stockage fichier sécurisé | ✅ (privé, magic bytes, checksum, 8 Mo) | ✅ | ✅ | — | ne rien stocker localement côté app | moyen |

---

## 6. Risques sécurité à respecter côté mobile

- **Ne jamais** conserver la pièce d'identité en local au-delà du fichier temporaire
  de la caméra/galerie ; envoyer directement, ne rien mettre en cache/logs.
- Respecter la limite **8 Mo** et les types **JPG/PNG** (selfie) / **JPG/PNG/PDF**
  (documents) — le backend rejette sinon (défense en profondeur).
- Envoyer sur **HTTPS** en production (domaine officiel — voir phase-80).
- Demander les **permissions caméra/galerie** proprement (usage descriptions iOS,
  runtime Android) — à ajouter lors du build upload.
- **Aucune** validation KYC simulée côté mobile : seul l'admin approuve.

---

## 7. Plan d'implémentation recommandé

Le backend et l'admin étant **déjà prêts**, on **saute** les sous-phases
backend/admin :

- ~~PHASE 83-B backend KYC upload~~ → **inutile** (déjà présent).
- ~~PHASE 83-C admin KYC review~~ → **inutile** (déjà complet).
- **PHASE 83-B (recommandée) — Mobile KYC upload** :
  1. Ajouter `image_picker` (+ perms caméra/galerie, usage descriptions iOS).
  2. `KycService` : `uploadFile(kind, bytes)` via `dio` `MultipartFile` →
     `POST /kyc/uploads` ; `submit(dto)` → `POST /kyc/submit`.
  3. Écran de soumission : type de document, recto/verso, selfie avec pièce,
     métadonnées, barre de progression, gestion erreurs backend (types/tailles).
  4. Re-soumission après rejet ; rafraîchir `/kyc/me`.
- **PHASE 83-C — Tests sécurité + QA KYC mobile** : tests service (mock dio),
  vérif. non-stockage local, QA parcours pending/approved/rejected/re-submit.

---

## 8. Fichiers principaux lus

- Backend : `modules/kyc/kyc.controller.ts`, `kyc.service.ts`,
  `kyc-storage.service.ts`, `dto/{submit,upload-kyc-file,review}.dto.ts`,
  `database/entities/kyc-verifications.entity.ts`, `kyc-files.entity.ts`.
- Web : `apps/web/src/app/kyc/page.tsx`, `apps/web/src/lib/api.ts`.
- Admin : `apps/admin/src/app/kyc/page.tsx`, `apps/admin/src/lib/api.ts`.
- Mobile : `features/kyc/kyc_screen.dart`, `kyc_service.dart`,
  `shared/models/kyc_status.dart`, `app/router.dart`, `app/providers.dart`.

## 9. Prochaine phase précise

**PHASE 83-B — Mobile KYC upload** (aucune modification backend/admin) :
implémenter `image_picker` + upload multipart via `dio` vers `/kyc/uploads`,
puis `/kyc/submit`, avec écran de soumission et gestion de re-soumission.

---

## Qualité (cette phase — aucun code modifié)

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 42/42 |

**Aucun code backend/web/admin/mobile modifié. Aucun document KYC réel utilisé.
Aucun secret touché. Rien commité.**
