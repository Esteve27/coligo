# PHASE 89-B — Rebranding visible ColiGo → ColiTrip (rapport final)

**Date :** 2026-07-23 · **Base :** commit `2a17b71` (`docs(mobile): audit
rebranding to ColiTrip`) + modifications non commitées de la phase.
**Nature :** implémentation du **rebranding du texte visible utilisateur**
uniquement (famille A de l'audit 89-A). **Aucun renommage technique**
(packages, `applicationId`, bundle id, deep link `coligo://`, domaines, env
vars, DB) — conformément au périmètre défini en 89-A. **Rien commité.**

## Conclusion courte

Le **texte visible** ColiGo → ColiTrip est **migré à 100 %** sur mobile, web,
admin et backend (emails + notifications). Le **squelette technique reste
`coligo`** (packages `@coligo/*`, `coligo_mobile`, `com.coligo.app`, deep link
`coligo://payment`, domaines/env, `ColiGoTheme`/`ColiGoBadge`/… et
docstrings) — intentionnellement, pour ne pas casser imports, signing, retour
Stripe ni l'identité store. Tests et builds au vert.

## 1. Modifications appliquées dans cette reprise

Trois derniers libellés **visibles** encore en ColiGo ont été complétés :

| Fichier | Élément | Avant → Après |
|---|---|---|
| `apps/backend/api/src/modules/emails/emails.service.ts:102` | Nom expéditeur `EMAIL_FROM` (défaut) | `ColiGo <no-reply@coligo.local>` → `ColiTrip <no-reply@coligo.local>` |
| `apps/mobile/ios/Runner/Info.plist:8` | `NSCameraUsageDescription` (dialogue permission iOS) | `ColiGo utilise l'appareil photo…` → `ColiTrip …` |
| `apps/mobile/ios/Runner/Info.plist:10` | `NSPhotoLibraryUsageDescription` (dialogue permission iOS) | `ColiGo accède à vos photos…` → `ColiTrip …` |

> Le **domaine** `no-reply@coligo.local` est **conservé** (relève de 89-D,
> coordination domaine). Seul le **nom** de marque a été migré.

## 2. État complet du rebranding visible (déjà migré + complété)

| Zone | Élément visible | Statut |
|---|---|---|
| Mobile | `AndroidManifest android:label` | ✅ `ColiTrip` |
| Mobile | iOS `CFBundleDisplayName` | ✅ `ColiTrip` |
| Mobile | `coligo_app.dart` `title` | ✅ `ColiTrip` |
| Mobile | `app_strings.dart` (~11 libellés FR/EN) | ✅ 11 × `ColiTrip`, 0 résidu |
| Mobile | iOS permissions caméra/photos | ✅ complété (cette reprise) |
| Web | `layout.tsx` `metadata.title` | ✅ `ColiTrip — Livraison collaborative` |
| Web | textes marketing / pages / légal visibles | ✅ 0 résidu visible |
| Admin | `metadata.title` + description | ✅ `ColiTrip Admin` |
| Backend | emails (sujets, corps, nom expéditeur) | ✅ complété (cette reprise) |
| Backend | notifications in-app | ✅ 0 résidu |

## 3. Explicitement conservé en `coligo` (hors périmètre 89-B)

Non visible utilisateur → intentionnellement inchangé (phases 89-D à 89-F) :

- Packages : `@coligo/admin`, `@coligo/backend-api`, `@coligo/web`,
  `coligo_mobile` (+ tous les imports Dart), iOS `CFBundleName`.
- `applicationId` / bundle id `com.coligo.app`.
- Deep link `coligo://payment/success|cancel` (manifest, plist,
  `payment_service.dart`) — changer casserait le retour Stripe Checkout.
- Domaines/URL : `coligo.local`, `coligo.app`, env `WEB/API_BASE_URL`, CORS.
- Identifiants de classes du design system : `ColiGoTheme`, `ColiGoBadge`,
  `ColiGoButton`, `ColiGoScaffold`, etc.
- Commentaires / docstrings mentionnant ColiGo (cosmétique, 89-F).
- `data-coligo-*`, clés localStorage `coligo-notifications-updated`.
- Fixture de test `support_advanced_test.dart` (`lastName: 'ColiGo'`, données
  mock non assertées, non visibles).
- Docs d'audit historiques `docs/mobile/phase-*.md` (traces datées).

## 4. Tests & builds (tous au vert)

| Vérification | Commande | Résultat |
|---|---|---|
| Tests mobile | `flutter test` (`apps/mobile`) | **168 tests — All tests passed!** |
| — dont `branding_test.dart` | marque visible = ColiTrip (FR & EN) | ✅ |
| — dont `support_detail_widget_test.dart` | attend `Support ColiTrip` | ✅ |
| Analyse statique mobile | `flutter analyze` | **No issues found!** |
| Typecheck backend | `npx tsc --noEmit` (`apps/backend/api`) | **exit 0** |
| Typecheck web | `npx tsc --noEmit` (`apps/web`) | **exit 0** |
| Typecheck admin | `npx tsc --noEmit` (`apps/admin`) | **exit 0** |

## 5. Scan résiduel final

`grep` sur `apps/**` (`.dart/.ts/.tsx/.xml/.plist`, hors artefacts) pour
« ColiGo » **en tant que mot de marque autonome** dans du texte visible :
**0 occurrence**. Les seules occurrences restantes sont des commentaires /
docstrings / identifiants de classe / fixture de test — toutes **techniques**
et hors périmètre 89-B.

## 6. Suite (non démarrée)

- **89-C** : assets/branding (logo, icon, splash, couleurs).
- **89-D** : domaine & URLs ColiTrip (`no-reply@`, `WEB/API_BASE_URL`, CORS).
- **89-E** : décision deep link `coligo://` vs `colitrip://`.
- **89-F** : renommage technique interne éventuel (packages, applicationId).
- **89-G** : QA rebranding globale.

## 7. Limites

- Disponibilité juridique/commerciale de « ColiTrip » non évaluée.
- Domaine ColiTrip non choisi/acheté (préalable 89-D).
- Nouveaux assets non produits (89-C).
- Décision `coligo://` vs `colitrip://` ouverte (89-E).
