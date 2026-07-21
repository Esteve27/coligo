# PHASE 83-B — Upload KYC natif mobile

**Date :** 2026-07-21 · **Base :** commit `c3b12ce`. **Nature :** implémentation
mobile (features/kyc + client HTTP + tests + permissions iOS). **Aucun
backend/web/admin touché, aucun endpoint inventé, aucun document réel, aucun
secret, rien commité.**

## Endpoints utilisés (contrat backend existant, inchangé)

- `GET /kyc/me` — statut (déjà utilisé).
- `POST /kyc/uploads` — **multipart** (`file` + `kind`) → `{ fileId, kind,
  mimeType, sizeBytes }`.
- `POST /kyc/submit` — `{ documentType, documentFrontFileId, documentBackFileId?,
  selfieWithDocumentFileId, documentNumber?, documentCountry?,
  documentExpirationDate? }`.

Aucun endpoint créé/modifié. Aucune validation KYC simulée : seul l'admin
approuve/rejette (`PATCH /kyc/:id/review`, hors app).

## Dépendances ajoutées

| Package | Rôle | Justification |
|---|---|---|
| `image_picker: ^1.1.2` | caméra + galerie | seule dépendance nécessaire pour sélectionner recto/verso + selfie |

Le **multipart est géré par `dio`** (déjà présent) → **aucune** dépendance HTTP
supplémentaire. `file_picker` **non ajouté** (PDF non requis pour cette phase).
`pubspec.lock` mis à jour.

## Permissions ajoutées

- **iOS** (`Info.plist`) : `NSCameraUsageDescription` + `NSPhotoLibraryUsageDescription`
  (textes ColiGo, liés au KYC).
- **Android** : **aucune** permission manifest requise — `image_picker` utilise le
  sélecteur de photos système et l'intent caméra (pas de permission dangereuse).

## Flux utilisateur

1. Écran KYC (`kyc_screen.dart`) : affiche le statut.
   - `approved` → « Identité vérifiée » (aucun bouton de soumission).
   - `pending` / `under_review` → « En attente de vérification » (pas de
     re-soumission).
   - `rejected` → raison du refus + bouton **« Commencer la vérification »**
     (re-soumission).
   - aucun dossier → bouton **« Commencer la vérification »**.
   - Repli conservé : lien texte « Ou effectuer la vérification sur le web »
     (`url_launcher`).
2. Écran de soumission natif (`kyc_submit_screen.dart`) :
   - Type de document (passeport / carte d'identité / permis / titre de séjour).
   - **Recto** (requis), **Verso** (optionnel), **Selfie avec pièce** (requis) —
     chacun via **Galerie** ou **Photo**, avec aperçu vignette + **Remplacer** /
     retirer. Le chemin local n'est **jamais** affiché.
   - Infos facultatives : n° de document, pays d'émission, date d'expiration.
   - **Soumettre ma vérification** : bloqué si recto ou selfie manquant ;
     progression visible (« Envoi du recto… », « Envoi de la photo… »,
     « Finalisation… ») ; upload de chaque fichier via `/kyc/uploads` puis
     `/kyc/submit` ; rafraîchissement de `/kyc/me` ; message de confirmation ;
     retour à l'écran statut (désormais `pending`).
3. Erreurs gérées : fichier manquant, image trop volumineuse (8 Mo), erreur
   réseau / backend (message propre via `ApiException`), 401 (refresh auto du
   client HTTP).

## Note confidentialité / sécurité

- Les octets des images **ne sont ni journalisés ni conservés** : envoyés
  directement puis effacés de l'état après soumission. Aucun `fileId` ni chemin
  n'est loggé.
- Contrôles côté client (8 Mo, image) = confort ; le **backend** reste la source
  de vérité (magic bytes, MIME whitelist, taille, accès owner/admin, checksum).
- Les documents restent **privés** côté backend/admin ; l'app ne les stocke pas.
- **Aucun document réel** n'a été utilisé/committé ; les tests n'emploient que des
  octets factices et des faux services.

## Fichiers créés / modifiés

**Créés :**
- `lib/features/kyc/kyc_models.dart` — enums + `KycUploadResult` + `SubmitKycRequest`.
- `lib/features/kyc/kyc_submit_screen.dart` — écran de soumission natif.
- `test/kyc_service_test.dart` — service (upload/submit/erreur/ordre).
- `test/kyc_widget_test.dart` — statuts + blocage submit.

**Modifiés :**
- `lib/core/network/api_client.dart` — `postMultipart(...)`.
- `lib/features/kyc/kyc_service.dart` — `uploadFile` + `submit`.
- `lib/features/kyc/kyc_screen.dart` — CTA natif + repli web + étapes/bannière.
- `pubspec.yaml` / `pubspec.lock` — `image_picker`.
- `ios/Runner/Info.plist` — permissions caméra/photothèque.

## Tests effectués

| Test | Vérifie |
|---|---|
| `kyc_service_test` | upload poste `/kyc/uploads` (kind correct), submit poste `/kyc/submit` (contrat), ordre uploads→submit, propagation `ApiException` |
| `kyc_widget_test` | approved (validé, pas de bouton), pending (en cours), rejected (raison + re-soumission), submit bloqué si recto/selfie absent |

| Commande | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 50/50 (42 + 8 KYC) |
| `flutter build apk --debug` (dart-define locaux) | ✅ OK |

## Limites restantes

- Rendu réel caméra/galerie **non testé sur device** (widget tests uniquement ;
  `image_picker` ne s'exécute pas en test).
- PDF non pris en charge côté mobile (image seulement) ; le backend l'accepte —
  ajouter `file_picker` dans une phase ultérieure si nécessaire.
- iOS : permissions à **valider sur device (macOS/Xcode)**.
- Pas de compression avancée : `imageQuality: 85` + `maxWidth` limitent la taille ;
  le backend rejette au-delà de 8 Mo.

## Prochaine phase recommandée

**PHASE 83-C — QA & sécurité KYC mobile** : test sur device réel (permissions
caméra/galerie iOS/Android), parcours complet pending→approved / rejected→
re-soumission, vérification non-persistance des documents, et QA multilingue.
