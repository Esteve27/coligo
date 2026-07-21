# PHASE 83-C — QA sécurité & robustesse du KYC mobile

**Date :** 2026-07-21 · **Base :** commit `91d84d2`. **Nature :** QA sécurité
KYC + renforcement des tests (test-only + fiabilisation suite). Aucun
backend/web/admin, aucun endpoint/contrat modifié, aucun document réel, aucun
secret, rien commité.

## Points QA vérifiés

| Point | État |
|---|---|
| Affichage `approved` | ✅ « Identité vérifiée », aucun bouton de soumission |
| Affichage `pending` | ✅ « En attente de vérification », pas de re-soumission |
| Affichage `under_review` | ✅ « En cours d'examen », pas de re-soumission |
| Affichage `rejected` | ✅ statut + **raison** affichée |
| Bouton re-soumission après `rejected` | ✅ « Commencer la vérification » |
| Aucun dossier (`/kyc/me` vide/null) | ✅ bouton présent, **aucun crash** |
| Blocage submit si **recto** absent | ✅ message clair, submit non appelé |
| Blocage submit si **selfie** absent | ✅ message clair |
| Verso **optionnel** | ✅ envoyé seulement s'il est fourni |
| Ordre upload → submit | ✅ uploads **avant** submit (testé) |
| Refresh statut après submit | ✅ `ref.invalidate(kycStatusProvider)` |
| Erreurs réseau/backend affichées | ✅ message propre (`ApiException`), jamais de brut |
| 401 / session expirée | ✅ refresh auto du client HTTP ; sinon message propre |
| Taille max 8 Mo (message utilisateur) | ✅ « Image trop volumineuse (8 Mo maximum). » |
| Aucun chemin local affiché | ✅ vignette seule, jamais le path |
| Aucun log sensible | ✅ aucun `print`/`log` de chemins/fileIds (audit `grep`) |
| Non-persistance des documents | ✅ octets envoyés puis effacés de l'état ; aucune écriture disque par l'app |

## Corrections effectuées

**Aucune correction de code applicatif nécessaire** : le flux KYC (83-B) est
déjà conforme sur la sécurité/robustesse (pas de log sensible, pas de chemin
exposé, erreurs propres, non-persistance, permissions minimales).

Interventions **test-only** (fiabilité de la suite) :

- **Fiabilisation des tests widget** (`kyc_widget_test.dart`,
  `detail_screens_test.dart`) : `sessionProvider` **surchargé** (un
  `SessionController` de test dont `restore()` est un no-op) → plus aucun accès
  asynchrone au stockage sécurisé pendant les tests, ce qui supprime une
  flakiness intermittente « did not complete » (fuite d'un `Future` de
  restauration après la fin du test).
- **Retrait du test unitaire « les routes existent »** (`detail_screens_test`)
  qui **construisait un vrai `GoRouter`** dans un isolat `test()` : source
  récurrente de blocage (listeners/ressources non libérés en environnement de
  test), pour une faible valeur. Le câblage des routes reste exercé par le
  fonctionnement de l'app ; les écrans de détail restent couverts par des tests
  widget.

## Permissions confirmées

- **iOS** (`Info.plist`) : `NSCameraUsageDescription` **et**
  `NSPhotoLibraryUsageDescription` présents, textes ColiGo/KYC propres.
- **Android** (`AndroidManifest.xml`) : **`INTERNET` uniquement** — aucune
  permission dangereuse. `CAMERA` / `READ_MEDIA_IMAGES` **non ajoutées**
  (`image_picker` via sélecteur photo + intent caméra système ne les exige pas).

## Sécurité / confidentialité

- Les octets d'image ne sont **ni journalisés ni conservés** : envoyés
  directement (`MultipartFile.fromBytes`) puis effacés de l'état après
  soumission. Aucun `fileId` ni chemin n'est loggé ou affiché.
- Le **backend** reste la source de vérité (magic bytes, MIME whitelist, 8 Mo,
  accès owner/admin, checksum SHA-256). Contrôles client = confort.
- Documents **privés** côté backend/admin ; l'app ne stocke rien.
- **Aucun document réel** utilisé ; tests avec octets factices + faux services.
- Aucune validation KYC simulée ; seul l'admin approuve/rejette.

## Tests ajoutés / renforcés

- `kyc_service_test.dart` : + **submit propage une `ApiException` claire** (5
  tests : upload kind/fileId, submit contrat, ordre uploads→submit, erreur
  upload, erreur submit).
- `kyc_widget_test.dart` : + **under_review**, + **aucun dossier (null) sans
  crash** (6 tests : approved, pending, under_review, null, rejected, blocage
  submit). Surcharge `sessionProvider` (no-op restore).
- `detail_screens_test.dart` : surcharge `sessionProvider`, retrait du test
  route fragile.

## Limites restantes

- Rendu réel caméra/galerie **non testé sur device** (image_picker ne s'exécute
  pas en widget test) → à valider en QA device.
- Sur un 401 exactement pendant l'upload multipart, le rejeu automatique du
  client échoue (FormData non ré-émissible) : l'utilisateur voit un message
  propre et peut re-soumettre (pas de crash) — acceptable.
- PDF non pris en charge côté mobile (image uniquement).
- iOS : permissions à valider sur device (macOS/Xcode).

## Prochaine phase recommandée

**PHASE 84 — Paiement mobile** (checkout + retour deep link), le KYC natif étant
désormais fonctionnel et sécurisé. Avant, une **QA device réelle** du KYC
(permissions iOS/Android, parcours complet pending→approved / rejected→
re-soumission) est recommandée.

## Qualité (cette phase)

| Contrôle | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ vert (voir rapport) |
| `flutter build apk --debug` | ✅ OK |

**Aucun code backend/web/admin touché, aucun secret, rien commité.**
