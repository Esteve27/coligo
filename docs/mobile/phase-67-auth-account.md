# PHASE 67 — Auth mobile complet + Compte + Modifier mes informations

**Date :** 2026-07-19 · **Statut :** ✅ validée (code + `analyze` + `test`).
**Périmètre :** `apps/mobile/**` uniquement (aucun changement web / backend /
admin / Stripe / migration).

Réf. : [`mobile-api-contract.md`](./mobile-api-contract.md) ·
[`mobile-roadmap.md`](./mobile-roadmap.md) ·
[`phase-66-flutter-install-analyze.md`](./phase-66-flutter-install-analyze.md).

---

## 1. Objectif

Premier vrai flux mobile, câblé sur le backend ColiGo réel :

1. Connexion ; 2. Inscription (auto-login) ; 3. Restauration de session ;
4. Déconnexion ; 5. Page Compte ; 6. Modifier mes informations ; 7. Appels API
réels ; 8. Gestion propre des erreurs / loading / token / état utilisateur.

Le scaffold PHASE 65 (Riverpod, GoRouter, Dio, `flutter_secure_storage`, thème
ColiGo) a été **préservé et complété**, jamais refait.

---

## 2. Endpoints réellement utilisés

Aucun endpoint inventé. Tous existent déjà côté backend (vérifiés dans le code
`apps/backend/api/src` et documentés au contrat).

| Flux | Méthode / route | Réponse exploitée |
|---|---|---|
| Connexion | `POST /auth/login` | `{ user, accessToken, refreshToken }` |
| Inscription | `POST /auth/register` | `{ user, accessToken, refreshToken }` |
| Profil courant / restauration | `GET /users/me` | objet `user` |
| Rafraîchissement token | `POST /auth/refresh` `{ refreshToken }` | `{ accessToken, refreshToken }` (rotation) |
| Déconnexion serveur | `POST /auth/logout` `{ refreshToken }` | idempotent |
| Mise à jour profil | `PATCH /users/:id` | `user` mis à jour |

**Champs envoyés (whitelist stricte — `forbidNonWhitelisted`) :**

- `register` : `firstName`, `lastName`, `email`, `password`, + `phone` /
  `country` / `city` **si non vides**. **Aucun `role`** (compte unique).
- `PATCH /users/:id` : `firstName`, `lastName`, `phone`, `country`, `city`.
  `email` / `role` / `isKycVerified` sont **silencieusement ignorés** par le
  backend pour un non-admin → on **relit la réponse** et on n'affiche jamais
  l'email comme éditable.

---

## 3. Ce qui est fonctionnel

### Socle auth (`core` + `features/auth`)
- **Jetons access + refresh** stockés en `flutter_secure_storage` (Keychain /
  Keystore) — jamais en clair, jamais de token en dur.
- **Restauration de session au démarrage** : `GET /users/me` si un token existe ;
  échec ⇒ purge + état déconnecté. Aucun crash si backend indisponible.
- **Refresh automatique sur `401`** : intercepteur Dio single-flight (un seul
  `/auth/refresh` concurrent), rejoue la requête initiale une fois, purge si le
  refresh échoue. Les routes `/auth/login|register|refresh` en sont exclues.
- **État Riverpod** `SessionState` : `unknown` (au boot / splash) → `authenticated`
  ou `unauthenticated`. Les erreurs `ApiException` remontent aux écrans.

### Écrans
- **Login** : `Form` + validation (email/mot de passe), bouton désactivé pendant
  le chargement, spinner inline, message d'erreur clair (SnackBar rouge),
  redirection `/` au succès.
- **Register** : prénom, nom, email, téléphone (facultatif), mot de passe +
  **confirmation côté mobile**, validation minimale. L'API renvoyant un token,
  l'utilisateur est **connecté automatiquement**. Aucun champ obligatoire inventé.
- **Compte** : carte profil (nom, email, téléphone si présent, **badge KYC**
  vérifié / non vérifié), liste d'actions, **bouton Déconnexion**. Tolérant aux
  données absentes (fallback « Membre ColiGo »).
- **Modifier mes informations** : préremplissage depuis la session, édition
  prénom / nom / téléphone / pays / ville, **email en lecture seule**, appel
  `PATCH` réel, mise à jour de l'état local, confirmation (SnackBar vert),
  gestion d'erreurs. **Séparé du KYC** (écran distinct).

### Navigation
`GoRouter` avec garde d'auth (inchangée dans son principe) :
- non connecté → `/login` et `/register` accessibles, tout le reste redirige
  vers `/login` ;
- connecté → espace accessible, `/login` `/register` renvoient vers `/` ;
- `unknown` → `/splash` (spinner) le temps de la restauration — **pas de boucle** ;
- logout → retour `/login`.

---

## 4. Qualité

| Contrôle | Commande (`apps/mobile`) | Résultat |
|---|---|---|
| Dépendances | `flutter pub get` | ✅ OK |
| Analyse statique | `flutter analyze` | ✅ **0 erreur** |
| Tests | `flutter test` | ✅ **9/9 vert** |
| Build APK debug | `flutter build apk --debug` | ⏸️ **non retenté** (RAM machine, OOM Gradle — non-code, cf. PHASE 66) |

**Tests ajoutés :**
- `test/auth_user_test.dart` — parsing tolérant de `AuthUser.fromJson`.
- `test/session_controller_test.dart` — restauration / login / update / logout
  via un `AuthService` factice (aucune dépendance réseau).
- `test/widget_test.dart` — smoke test du démarrage (inchangé).

---

## 5. Comment tester localement

1. Démarrer le backend ColiGo (`http://localhost:4000`, préfixe `/api/v1`).
2. Émulateur Android : la base URL par défaut est `http://10.0.2.2:4000/api/v1`
   (l'hôte vu depuis l'émulateur). iOS/desktop : passer
   `--dart-define=API_BASE_URL=http://localhost:4000/api/v1`.
3. `cd apps/mobile && flutter run` (ou `flutter run --dart-define=...`).
4. Parcours : créer un compte → auto-connecté → onglet **Compte** → **Modifier
   mes informations** → enregistrer → **Se déconnecter** → se reconnecter →
   relancer l'app (la session est restaurée sans re-login).

---

## 6. Limites restantes

- **Build APK** non produit sur cette machine (RAM). À relancer avec plus de
  mémoire ; iOS nécessite macOS + Xcode.
- **Refresh sur 401** implémenté mais **non exercé en runtime** ici (pas d'app
  lancée). Access token = 7 j : le cas est rare mais géré.
- Pas de « mot de passe oublié » / vérification email dans cette phase (endpoints
  backend existent : `/auth/forgot-password`, `/auth/verify-email` — hors PHASE 67).
- Le badge KYC reflète `isKycVerified` du profil ; le **parcours** KYC reste son
  écran dédié (PHASE 70).

---

## 7. Fichiers touchés (apps/mobile)

- `lib/core/network/api_client.dart` — intercepteur refresh-on-401 single-flight.
- `lib/features/auth/auth_service.dart` — refresh token stocké, `phone` sur
  register, `updateProfile`, `me`, logout avec `refreshToken`.
- `lib/features/auth/session_controller.dart` — `phone` sur register, `updateUser`.
- `lib/features/auth/login_screen.dart` — Form + validation + spinner.
- `lib/features/auth/register_screen.dart` — écran complet (auto-login).
- `lib/features/account/account_screen.dart` — téléphone + badge KYC.
- `lib/features/account/edit_account_screen.dart` — formulaire d'édition réel.
- `lib/shared/i18n/app_strings.dart` — libellés auth / compte / validation.
- `lib/shared/widgets/button_spinner.dart` — spinner de bouton partagé (nouveau).
- `test/auth_user_test.dart`, `test/session_controller_test.dart` — nouveaux tests.
