# PHASE 80 — Domaines production (local / emulator / production)

**Date :** 2026-07-21 · **Base :** commit `7917895`. **Nature :** stratégie de
configuration des URLs + petite correction `app_config.dart` + tests + doc.
**Aucune publication, aucun secret, rien commité.** Backend/web/admin **code**
intacts.

## Décision de marque & domaines cibles

| Élément | Valeur cible | Statut |
|---|---|---|
| Marque | **ColiGo** | ✅ validée |
| Domaine web | **https://coligo.app** | 🎯 cible (non achetée/configurée) |
| Domaine API | **https://api.coligo.app** | 🎯 cible (non achetée/configurée) |
| Plan B | `coligo-service.com` / `coligoservice.com` | secours |

> ⚠️ `coligo.app` n'est **pas** encore acheté/configuré. Aucune de ces URLs
> n'est codée en dur « comme vérité finale » dans l'app : elles doivent être
> **injectées au build** via `--dart-define` (voir plus bas).

## Stratégie local / emulator / production

La résolution est dans `apps/mobile/lib/core/config/app_config.dart`
(`AppConfig.resolve()`), **priorité aux `--dart-define`** puis défauts par
environnement (`APP_ENV`). En local, l'hôte est **résolu par plateforme** via
`kIsWeb` (API **et** Web) :

| Contexte | `API_BASE_URL` (défaut) | `WEB_BASE_URL` (défaut) |
|---|---|---|
| **Flutter Web local** (`kIsWeb`) | `http://localhost:4000/api/v1` | `http://localhost:3000` |
| **Android émulateur local** | `http://10.0.2.2:4000/api/v1` | `http://10.0.2.2:3000` |
| **Staging** (placeholder) | `https://api-staging.coligo.example/api/v1` | `https://staging.coligo.example` |
| **Production** (placeholder) | `https://api.coligo.example/api/v1` | `https://coligo.example` |
| **Production CIBLE** (à injecter) | `https://api.coligo.app/api/v1` | `https://coligo.app` |

- Les défauts **locaux** ne sont **pas** remplacés par les valeurs production.
- Les défauts staging/production restent des **placeholders `coligo.example`**
  non résolvables (jamais présentés comme finaux).
- La production **doit** passer les vraies URLs via `--dart-define`.

## Correction appliquée (cette phase)

`app_config.dart` : le défaut **local de `API_BASE_URL`** n'était pas
dépendant de la plateforme (toujours `10.0.2.2`, même sur Flutter Web).
Désormais un **hôte local commun** `localHost = kIsWeb ? 'localhost' : '10.0.2.2'`
sert **API et Web** → Flutter Web local utilise `localhost:4000`, l'émulateur
Android `10.0.2.2:4000`. Aucune valeur de production modifiée, aucun secret.

## Commandes de build

**Debug local — Android émulateur :**
```bash
cd apps/mobile
flutter build apk --debug \
  --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1 \
  --dart-define=WEB_BASE_URL=http://10.0.2.2:3000
```

**Debug local — Flutter Web (Chrome)** : lancer sans dart-define suffit
(défauts `localhost`), ou :
```bash
flutter run -d chrome \
  --dart-define=API_BASE_URL=http://localhost:4000/api/v1 \
  --dart-define=WEB_BASE_URL=http://localhost:3000
```

**APK release TECHNIQUE avec domaines cibles** (⚠️ non publiable — domaine pas
encore configuré) :
```bash
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.coligo.app/api/v1 \
  --dart-define=WEB_BASE_URL=https://coligo.app
```

**AAB release TECHNIQUE avec domaines cibles** (format Play Store) :
```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.coligo.app/api/v1 \
  --dart-define=WEB_BASE_URL=https://coligo.app
```

> ⚠️ **Ne pas publier** tant que le domaine `coligo.app`, le DNS, le HTTPS, le
> backend (Azure) et le web ne sont pas réellement configurés et joignables.
> Un AAB signé qui pointe vers un domaine non résolvable ne fonctionnera pas.

## Checklist DNS (à traiter plus tard, hors app mobile)

- [ ] Acheter `coligo.app` (plan B : `coligo-service.com` / `coligoservice.com`).
- [ ] `coligo.app` → frontend **web** (A/ALIAS/CNAME selon l'hébergeur).
- [ ] `api.coligo.app` → **backend API** (Azure).
- [ ] **HTTPS valide** (certificat TLS) sur les deux sous-domaines.
- [ ] **CORS backend** autorise les origines web/mobile légitimes.
- [ ] Variables d'environnement **backend production** (base de données, Stripe,
      secrets) configurées côté serveur — **jamais** dans l'app mobile.

## Checklist backend / web (plus tard — hors périmètre de cette phase)

- [ ] Backend déployé en production (Azure) derrière `api.coligo.app`.
- [ ] Web (Next.js) déployé derrière `coligo.app`.
- [ ] `NEXT_PUBLIC_API_URL` web aligné sur `https://api.coligo.app/api/v1`.
- [ ] Page KYC web accessible à `https://coligo.app/kyc` (cible de `kycUri`).
- [ ] Politique de confidentialité + CGU publiées (URLs publiques).

## Prochaine phase recommandée

**PHASE 81 — Domaine réel + déploiement backend/web production** : achat DNS,
HTTPS, déploiement Azure/web, puis régénération d'un AAB release signé pointant
vers les **vrais** `coligo.app` / `api.coligo.app`, et préparation de la fiche
Play Store (Play App Signing, version `1.0.0`, captures, confidentialité).

## Qualité (cette phase)

| Contrôle | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 42/42 (39 existants + 3 config) |
| `flutter build apk --debug` (local Android) | ✅ OK |

**Aucun secret affiché/committé. Aucune keystore modifiée. Rien commité.**
