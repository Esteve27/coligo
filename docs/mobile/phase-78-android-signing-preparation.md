# PHASE 78 — Préparation de la signature Android release (sans secret dans le repo)

**Date :** 2026-07-21 · **Base :** commit `803e09f`. **Nature :** configuration
Gradle de signature + durcissement `.gitignore` + doc. **Aucune keystore réelle
créée, aucun mot de passe/secret ajouté, aucun commit.** Backend/web/admin
intacts.

## Pourquoi une signature release est nécessaire

Google Play refuse un APK/AAB signé avec la **clé debug**. Chaque application
publiée doit être signée avec une **clé de release** stable et **secrète** : une
fois l'app publiée, toute mise à jour doit être signée avec **la même clé**
(sinon le Store la rejette). Cette clé ne doit **jamais** être committée.

## Configuration mise en place (cette phase)

`apps/mobile/android/app/build.gradle.kts` charge la signature depuis un fichier
**local non commité** :

- Lit `android/key.properties` (`rootProject.file("key.properties")`).
- **Si le fichier existe** → crée `signingConfigs.release` et signe le build
  `release` avec la vraie keystore.
- **Si le fichier est absent** (état actuel, dev, CI) → `signingConfig` du build
  `release` reste **non défini** : le build release n'est **pas signé**.

> ⚠️ **Aucun fallback sur la clé debug** (corrigé en PHASE 78-FIX). Un artefact
> release signé avec la clé **debug** serait **non publiable et trompeur**.
> La clé debug ne doit **jamais** signer une release destinée au Store. Un vrai
> build Play Store nécessite **obligatoirement** `android/key.properties` + une
> keystore locale.

Le build **debug** n'est pas affecté (il a sa propre signature debug intégrée) ;
`flutter analyze` / `flutter test` / `flutter build apk --debug` restent OK.
Aucun secret n'est référencé tant que `key.properties` n'existe pas : le repo
reste propre.

## Fichiers volontairement NON commités (secrets)

Ignorés par git (`android/.gitignore` **et** `apps/mobile/.gitignore`) :

- `key.properties` / `**/key.properties`
- `*.jks`, `*.keystore`, `upload-keystore.jks`, `release-key.jks`

`pubspec.lock` **reste suivi** (non ignoré).

## Créer la keystore localement (plus tard, HORS repo)

Stocker la keystore **en dehors du dépôt** (ex. `~/keys/`) :

```bash
keytool -genkey -v \
  -keystore ~/keys/coligo-upload.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias coligo-upload
```

`keytool` demandera un **mot de passe de keystore**, un **mot de passe de clé**
et des informations d'identité (CN, organisation, pays). Conserver ces mots de
passe dans un gestionnaire de secrets — **jamais dans le repo**.

## Créer `android/key.properties` localement (non commité)

Fichier `apps/mobile/android/key.properties` (ignoré par git) :

```properties
# EXEMPLE — valeurs FICTIVES, à remplacer localement. NE PAS COMMITTER.
storeFile=/home/<user>/keys/coligo-upload.jks
storePassword=CHANGE_ME_store
keyAlias=coligo-upload
keyPassword=CHANGE_ME_key
```

- `storeFile` : chemin **absolu** vers la keystore hors repo (recommandé).
- Aucune de ces valeurs ne doit apparaître dans un commit.

Dès que ce fichier existe, `flutter build apk/appbundle --release` produit un
artefact **signé release**.

## Commandes de build release (à utiliser une fois la keystore prête)

```bash
cd apps/mobile

# APK release signé
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.<domaine-officiel>/api/v1 \
  --dart-define=WEB_BASE_URL=https://<domaine-officiel>

# App Bundle (format Play Store) signé
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.<domaine-officiel>/api/v1 \
  --dart-define=WEB_BASE_URL=https://<domaine-officiel>
# -> build/app/outputs/bundle/release/app-release.aab
```

(Les valeurs `<domaine-officiel>` restent à confirmer — voir
[`phase-77`](./phase-77-release-preparation.md).)

## Risques & sauvegarde

- **Perte de la keystore = perte de la capacité de mise à jour** de l'app
  publiée (impossible de republier sous le même identifiant sans elle, hors Play
  App Signing). Sauvegarder la keystore **et** ses mots de passe dans **au moins
  deux** emplacements sûrs hors repo (gestionnaire de secrets + coffre chiffré).
- **Recommandé : activer Play App Signing** — Google conserve la clé de
  signature d'app ; vous ne gérez qu'une clé d'**upload** (récupérable en cas de
  perte via le support Google).
- Ne jamais partager la keystore par email/chat non chiffré.

## Ce qui reste à faire (PHASE 79)

1. Créer la keystore réelle hors repo + `android/key.properties` local.
2. Activer Play App Signing sur la Play Console.
3. Confirmer les domaines de production (`API_BASE_URL` / `WEB_BASE_URL`).
4. Bump version (`1.0.0+1`).
5. Générer un **AAB release signé** et le tester.
6. Fiche Play Store (captures, politique de confidentialité, Data Safety).

## Vérifications (cette phase)

| Contrôle | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 39/39 |
| `flutter build apk --debug` (dart-define locaux) | ✅ OK (config signing conditionnelle n'a rien cassé) |

**Aucun secret, aucune keystore réelle, aucun commit.**
