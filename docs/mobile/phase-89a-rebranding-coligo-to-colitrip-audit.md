# PHASE 89-A — Audit rebranding ColiGo → ColiTrip

**Date :** 2026-07-23 · **Base :** commit `7f7694a` (`docs(mobile): audit
preproduction readiness`). **Nature :** audit **lecture seule** + plan de
migration. **Aucun renommage effectué, aucun code modifié, aucun remplacement
ColiGo → ColiTrip, backend/web/admin/mobile intacts, aucun secret touché, rien
commité.** Aucune recherche web externe, aucune conclusion juridique sur la
disponibilité du nom « ColiTrip ».

## Conclusion courte

Le nom **« ColiGo » est omniprésent** (~2 175 occurrences `coligo`, tous cas
confondus, hors `node_modules`/`build`/`docs` d'audit). Il se répartit en **4
familles** : (A) **texte visible utilisateur**, (B) **URLs/domaines publics**,
(C) **identifiants techniques internes**, (D) **identifiants sensibles**
(applicationId, bundle id, deep link paiement). **À renommer maintenant (89-B) :
uniquement le texte visible (A)** — libellés UI, nom d'app affiché, emails et
notifications visibles. **À NE PAS toucher maintenant :** packages, `com.coligo.
app`, `coligo://`, domaines, env vars, DB (C/D). Le squelette technique **reste
`coligo` provisoirement** — c'est sans risque et évite de casser signing,
imports, deep links et le retour Stripe.

---

## 1. Principe de migration

Rebranding **public d'abord, technique en dernier** :
1. **Texte visible** (89-B) — sans risque, réversible, aucun impact build.
2. **Assets/branding** (89-C).
3. **Domaine/URLs** (89-D) — coordonné avec l'achat de domaine + Azure.
4. **Deep links/callbacks paiement** (89-E) — décision `coligo://` vs `colitrip://`.
5. **Renommage technique interne** (89-F) — seulement si nécessaire.
6. **QA rebranding** (89-G).

Règle d'or : **le nom public devient ColiTrip ; le squelette technique peut
rester `coligo`** tant qu'il n'est pas visible de l'utilisateur.

## 2. Cartographie des occurrences (par zone)

| Zone | ~Occurrences `coligo` (i, hors artefacts) | Nature dominante |
|---|---|---|
| `apps/mobile` | ~849 | majorité **commentaires/docstrings** (technique) ; ~11 strings UI + app name (visible) |
| `apps/web` | ~593 | métadonnées + **texte marketing visible** + attributs `data-coligo-*` (technique) |
| `apps/backend` | ~238 | **emails/notifications visibles** + package + `coligo.local` |
| `apps/admin` | ~41 | métadonnées + libellés visibles |
| `docs` | ~454 | **docs d'audit historiques** (à conserver, ne pas réécrire) |
| racine | `package.json`, `README.md` | scope pnpm + doc |

## 3. Classement public / technique / sensible

### A. Public visible utilisateur — à renommer en priorité (89-B)
- **Mobile** : `AndroidManifest android:label="ColiGo"`, iOS `CFBundleDisplayName
  "ColiGo"`, `MaterialApp title: 'ColiGo'`, ~**11 chaînes** de `app_strings.dart`
  (« Votre compte ColiGo », « Un seul compte ColiGo », « Membre ColiGo »,
  « Support ColiGo », « tarif ColiGo par défaut », note wallet « traités par
  ColiGo », note KYC « site web ColiGo », legal « Contenu indicatif ColiGo »…).
- **Web** : `layout.tsx` `title: 'ColiGo — Livraison collaborative'`, textes
  marketing (`page.tsx` « Commencez avec ColiGo », etc.).
- **Admin** : `metadata.title: 'ColiGo Admin'`, description.
- **Backend** : **emails** (sujets « ColiGo — Ticket support créé… », corps
  « L'équipe ColiGo », nom expéditeur « ColiGo <no-reply@…> ») et **notifications
  in-app** (« Réponse du support ColiGo »).

### B. Public technique / URLs — coordonné avec le domaine (89-D)
- `WEB_BASE_URL` / `API_BASE_URL` (dart-define mobile ; env web/backend).
- Domaines placeholders : `coligo.app`, `coligo.example`, `api.coligo.*`,
  `coligo.local` (email), `coligo.invalid` (URL de test AAB).
- Liens publics dans docs release ; `buildTicketUrl` backend
  (`PUBLIC_WEB_APP_URL`).

### C. Technique interne — à garder temporairement (89-F si vraiment nécessaire)
- **Packages** : `@coligo/admin`, `@coligo/backend-api`, `@coligo/web`
  (package.json) ; **Dart** `pubspec name: coligo_mobile` (→ `package:
  coligo_mobile/...` dans **tous** les imports) ; iOS `CFBundleName coligo_mobile`.
- **Commentaires/docstrings** mentionnant ColiGo (majorité des ~849 mobile).
- Attributs web `data-coligo-*`, clés localStorage `coligo-notifications-updated`.
- Noms de tests, scripts, namespaces internes.

### D. Sensible / risqué — NE PAS toucher sans phase dédiée (89-E/89-F)
- **Android** `applicationId = "com.coligo.app"` (+ `namespace`, package Kotlin).
  → Changer = **nouvelle app Play Store** (perte d'historique, de reviews, de
  l'installe base).
- **iOS** `PRODUCT_BUNDLE_IDENTIFIER = com.coligo.app` (+ `CFBundleURLName
  com.coligo.app.payment`). → Changer = **nouvelle app App Store**.
- **Deep link** `coligo://payment/success|cancel` — enregistré dans
  `AndroidManifest` (`android:scheme="coligo"`), iOS `CFBundleURLSchemes
  [coligo]`, et **vérifié en dur** dans `payment_service.dart`
  (`uri.scheme != 'coligo'`). → Changer casse le **retour Stripe Checkout**.
- **Keystore / signing** Android (`key.properties`, `.jks`) — jamais touché.
- **Env vars**, **noms de base de données**, callbacks Stripe.

## 4. Audit mobile

| Élément | Fichier | Type | Renommer 89-B ? |
|---|---|---|---|
| Nom app (Android) | `AndroidManifest.xml` `android:label` | A visible | **Oui** |
| Nom app (iOS) | `Info.plist` `CFBundleDisplayName` | A visible | **Oui** |
| Titre app | `lib/app/coligo_app.dart` `title:'ColiGo'` | A visible | **Oui** |
| ~11 strings UI | `lib/shared/i18n/app_strings.dart` | A visible | **Oui** |
| Splash/branding | `assets/branding/*` | A visible (assets) | 89-C |
| Package Dart | `pubspec.yaml` `coligo_mobile` | C technique | **Non** (casse tous les imports) |
| `CFBundleName` | `Info.plist` | C technique | **Non** |
| applicationId/bundle | `build.gradle.kts`, `project.pbxproj` | **D sensible** | **Non** (nouvelle app store) |
| Deep link scheme | manifest/plist/`payment_service.dart` | **D sensible** | **Non** (casse Stripe) |
| Commentaires ColiGo | `lib/**` | C technique | Non (cosmétique, plus tard) |

**Réponses :** ColiGo **visible** = nom d'app + titre + ~11 libellés + assets.
ColiGo **technique** = package Dart, bundle/applicationId, deep link, commentaires.
**Peut devenir ColiTrip sans risque** : le texte visible (A) + assets (89-C).
**Doit rester `coligo` provisoirement** : package, applicationId, bundle id, deep
link. **Risque changement applicationId** = nouvelle app Play Store. **Risque
changement `coligo://`** = retour de paiement Stripe cassé + tests deep-link à
refaire.

## 5. Audit web

- **Visible** : `layout.tsx` `metadata.title`, textes marketing `page.tsx`,
  pages support/legal/auth, emails éventuels côté web.
- **Technique** : attributs `data-coligo-*`, clés localStorage
  `coligo-notifications-updated`, config domaines.
- **Priorité** : métadonnées + marketing (P0/P1). **Risque de casse** : faible
  pour le texte ; les clés localStorage/`data-*` ne doivent **pas** changer sans
  vérifier le code qui les lit (C).

## 6. Audit admin

- **Visible** : `metadata.title: 'ColiGo Admin'` + description ; libellés
  d'en-tête. Peu d'occurrences (~41).
- **Technique** : peu. **À renommer** : titre + libellés visibles (89-B).
  **Peut rester** : identifiants internes éventuels.

## 7. Audit backend

- **Visible utilisateurs** : **emails** (sujets, corps, nom expéditeur `EMAIL_FROM
  'ColiGo <no-reply@coligo.local>'`) et **notifications in-app** (titres
  « Support ColiGo », « support ColiGo a répondu »). → 89-B (texte) + 89-D
  (adresse `no-reply@` liée au domaine).
- **Technique** : package `@coligo/backend-api`, `coligo.local`, env vars,
  `PUBLIC_WEB_APP_URL`, CORS. → **ne pas renommer sans coordination** domaine
  (89-D) / package (89-F).
- **À ne pas renommer sans coordination** : env vars, DB, CORS, callbacks, scope
  package.

## 8. Audit docs / légal

- **À renommer** (nouvelle communication publique) : README public, futures pages
  legal/privacy/terms **visibles**, docs marketing.
- **À conserver comme traces techniques** : les docs d'audit historiques
  (`docs/mobile/phase-*.md`) — ce sont des **enregistrements datés** ; ne pas les
  réécrire automatiquement (ils décrivent l'état au moment T sous le nom ColiGo).
- **Ne pas réécrire automatiquement** : les rapports d'audit (dont celui-ci).

## 9. Risques de rebranding

| Risque | Cause | Gravité |
|---|---|---|
| Casse des imports Dart | renommer `coligo_mobile` | **élevé** |
| Casse imports TS | renommer `@coligo/*` | **élevé** |
| Nouvelle app Play/App Store | changer applicationId/bundle | **élevé** |
| Retour paiement Stripe cassé | changer `coligo://` | **élevé** |
| Perte signing Android | toucher keystore/`key.properties` | **élevé** |
| CORS/domaines cassés | changer domaines sans backend | **élevé** |
| Env vars désalignées | renommer partiellement | moyen |
| Tests textes cassés | remplacer libellés testés (ex. « Support ColiGo ») | moyen |
| SEO/domaine | changement de domaine public | moyen |
| Confusion docs historiques | réécriture globale des audits | faible |
| Logo/assets non adaptés | renommer texte sans nouveaux assets | faible |

> **Note tests** : au moins un test référence un libellé de marque
> (`support_detail_widget_test` attend « Support ColiGo »). Le rebranding du texte
> (89-B) devra **mettre à jour ces tests en même temps** — c'est attendu et fait
> partie de 89-B, pas un blocage.

## 10. Tableau d'audit

| Occurrence / famille | Fichiers | Visible ? | Type | Action | Phase | Risque | Priorité |
|---|---|---|---|---|---|---|---|
| Nom app affiché | Android `label`, iOS `CFBundleDisplayName` | Oui | Public | → ColiTrip | 89-B | faible | **P0** |
| Titre app | `coligo_app.dart` | Oui | Public | → ColiTrip | 89-B | faible | **P0** |
| Libellés UI mobile | `app_strings.dart` (~11) | Oui | Public | → ColiTrip (+ tests) | 89-B | faible | **P0** |
| Métadonnées web | `web layout.tsx` | Oui | Public | → ColiTrip | 89-B | faible | **P0** |
| Marketing web | `web page.tsx` | Oui | Public | → ColiTrip | 89-B | faible | P1 |
| Métadonnées admin | `admin layout.tsx` | Oui | Public | → ColiTrip | 89-B | faible | P1 |
| Emails backend | `emails.service.ts` | Oui | Public | → ColiTrip (texte) | 89-B | moyen | **P0** |
| Notifications backend | `support.service.ts`, `notifications` | Oui | Public | → ColiTrip (texte) | 89-B | moyen | P1 |
| Logo / splash / icon | `assets/branding/*` | Oui | Public | nouveaux assets | 89-C | faible | P1 |
| `WEB/API_BASE_URL`, domaines | config mobile/web/backend | Public tech | URL | coordonné domaine | 89-D | élevé | **P0** (préprod) |
| `no-reply@coligo.local` | `emails.service.ts` | Public tech | URL | coordonné domaine | 89-D | moyen | P1 |
| Deep link `coligo://payment` | manifest/plist/`payment_service.dart` | Tech (visible URL) | Sensible | décider garder/migrer | 89-E | élevé | P2 |
| Package `coligo_mobile` | `pubspec.yaml`, imports | Non | Technique | garder | 89-F | élevé | P3 |
| Packages `@coligo/*` | `package.json` | Non | Technique | garder | 89-F | élevé | P3 |
| `com.coligo.app` | Android/iOS | Non | Sensible | garder | 89-F | élevé | P3 |
| `data-coligo-*`, localStorage | web | Non | Technique | garder | 89-F | moyen | P3 |
| Commentaires/docstrings | `**/*` | Non | Technique | cosmétique plus tard | 89-F | faible | P3 |
| Docs d'audit historiques | `docs/mobile/phase-*.md` | Non | Technique | **conserver** | — | faible | P3 |

## 11. Roadmap (à ne PAS démarrer maintenant)

- **PHASE 89-B — Rebranding visible** : textes UI mobile/web/admin, nom d'app
  affiché, titres, slogans, emails & notifications **visibles**, legal visible +
  mise à jour des tests référençant le libellé. **Sans** toucher applicationId /
  deep links / packages.
- **PHASE 89-C — Assets/branding** : logo, icon, splash, couleurs, marketing.
- **PHASE 89-D — Domaine & URLs ColiTrip** : domaine, `WEB/API_BASE_URL`, CORS,
  Azure, `no-reply@`, docs release.
- **PHASE 89-E — Deep links / callbacks paiement** : décider `coligo://` (garder)
  vs `colitrip://` (migrer, double-scheme transitoire), Stripe callback, tests
  Android.
- **PHASE 89-F — Renommage technique interne éventuel** : packages, applicationId,
  bundle id, monorepo, imports, scripts — **seulement si vraiment nécessaire**.
- **PHASE 89-G — QA rebranding globale** : tests, builds, recherche résiduelle de
  « ColiGo » visible, validation mobile/web/admin.

## 12. Recommandation claire

**Renommer maintenant (89-B)** : uniquement le **texte visible utilisateur**
(app name, titres, libellés UI, emails/notifications visibles, legal visible) →
sans risque technique, réversible, sans impact sur les builds/signing/paiement.

**Garder `coligo` temporairement (C/D)** : packages (`coligo_mobile`,
`@coligo/*`), `applicationId`/`bundle id` (`com.coligo.app`), deep link
`coligo://payment`, domaines/env vars, DB, keystore. Ces éléments **ne sont pas
visibles** de l'utilisateur final et leur renommage prématuré casserait imports,
signing, retour Stripe et l'identité store — à traiter dans des phases dédiées et
coordonnées (89-D à 89-F).

## 13. Limites restantes

- Disponibilité juridique/commerciale de « ColiTrip » **non évaluée** (hors
  périmètre, aucune recherche externe).
- Le nom de domaine ColiTrip n'est pas choisi/acheté (préalable à 89-D).
- Nouveaux assets (logo/icon/splash) non produits (89-C).
- La décision `coligo://` vs `colitrip://` reste ouverte (89-E).
