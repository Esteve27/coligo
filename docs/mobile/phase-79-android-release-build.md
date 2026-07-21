# PHASE 79-B — Build Android release signé (keystore locale hors repo)

**Date :** 2026-07-21 · **Base :** commit `5bababa`. **Nature :** validation
technique de la signature release + génération APK/AAB signés. **Aucun secret
affiché ni committé. Rien commité.** Backend/web/admin intacts.

## Secrets (existence confirmée, contenu jamais affiché)

- `apps/mobile/android/key.properties` : **présent** et **ignoré par git**
  (`apps/mobile/android/.gitignore` → `key.properties`). Contenu non ouvert.
- Keystore locale : **présente** hors repo, dans le dossier privé de l'utilisateur
  (`Documents/ColiGo-Secrets/…`). Jamais copiée, jamais affichée.
- Vérification : `git ls-files` ne suit **aucun** `key.properties` / `*.jks` /
  `*.keystore`.

> ⚠️ Ni la keystore, ni `key.properties`, ni aucun mot de passe ne doivent
> apparaître dans le repo ou dans cette documentation.

## Signature vérifiée

`apksigner verify --verbose` sur l'APK release :

```
Verifies
Verified using v2 scheme (APK Signature Scheme v2): true
```

→ L'APK release est **correctement signé** avec la keystore locale (pas la clé
debug — le fallback debug a été retiré en PHASE 78-FIX).

## Commandes exécutées

```bash
cd apps/mobile
flutter pub get
flutter analyze
flutter test

# APK release signé (URLs TECHNIQUES .invalid — non publiable)
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.coligo.invalid/api/v1 \
  --dart-define=WEB_BASE_URL=https://coligo.invalid

# AAB release signé (format Play Store) — mêmes URLs techniques
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.coligo.invalid/api/v1 \
  --dart-define=WEB_BASE_URL=https://coligo.invalid
```

## Résultats

| Étape | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 39/39 |
| **APK release signé** | ✅ Built `app-release.apk` (~55 Mio), signature v2 vérifiée |
| **AAB release signé** | ✅ Built `app-release.aab` (~54 Mio) |

## Artefacts générés

- `apps/mobile/build/app/outputs/flutter-apk/app-release.apk`
- `apps/mobile/build/app/outputs/bundle/release/app-release.aab`

(Non suivis par git : `build/` est ignoré.)

## ⚠️ Avertissement — builds techniques non publiables

Ces artefacts utilisent des URLs **provisoires en `.invalid`**
(`https://api.coligo.invalid/api/v1`, `https://coligo.invalid`), volontairement
**non résolvables**. Ils servent uniquement à **valider la chaîne de signature
release** — **ne pas les publier**, ils ne joignent aucun backend réel.

## Rappels sécurité

- **Sauvegarder la keystore** (`.jks`) **et ses mots de passe** hors repo, dans
  au moins deux emplacements sûrs (gestionnaire de secrets + coffre chiffré).
  Perte de la keystore = perte de la capacité de mise à jour de l'app publiée
  (hors Play App Signing).
- Ne jamais committer `key.properties` / `.jks` / `.keystore`.

## Prochaine étape — PHASE 80

**Configuration des domaines de production** : remplacer les URLs `.invalid` par
les vrais domaines ColiGo (`API_BASE_URL` / `WEB_BASE_URL`) une fois confirmés,
puis régénérer un AAB release signé destiné au Play Store (+ Play App Signing,
version `1.0.0`, fiche store, politique de confidentialité).
