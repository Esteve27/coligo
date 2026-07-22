# PHASE 88-A — Audit global préproduction mobile ColiGo

**Date :** 2026-07-22 · **Base :** commit `187d6e1` (`test(mobile): harden
support security qa`). **Nature :** audit **lecture seule** + documentation.
**Aucune fonctionnalité ajoutée, aucune correction de code nécessaire,
backend/web/admin intacts, aucun secret touché, rien commité.**

## Conclusion courte

**Le mobile ColiGo est prêt pour la préproduction au niveau du code** : tous les
flux MVP critiques (auth, KYC, marketplace, bookings, paiement, tracking,
notifications, support) sont **implémentés, alignés sur le contrat backend, et
testés** (166/166). `flutter analyze` = 0 issue, APK debug **OK**, AAB release
signé **OK**. **Aucun P0 de code** trouvé. Le seul **P0 externe** est la
**configuration du domaine réel / Azure** (placeholders actuels, injectés via
`--dart-define`, phase 90-A). Les P1 sont le **test sur appareil Android réel**
(permissions, caméra, deep-link) et la **couverture de tests des écrans UI encore
non testés** (home/marketplace/messaging/wallet/legal/auth screens).

---

## 1. État global mobile

- **14 features** : account, auth, bookings, home, kyc, legal, marketplace,
  messages, notifications, parcels, payments, support, trips, wallet.
- **12 modèles** partagés, parsing tolérant.
- **25 fichiers de tests**, **166 tests** verts.
- **Navigation** go_router avec garde d'auth, splash, deep-link paiement.
- **i18n** FR/EN centralisée (`app_strings.dart`).
- **Sécurité** : secure storage, refresh 401 single-flight, aucun log sensible,
  secrets git-ignorés.

## 2. Cartographie des modules

| Module | Fichiers clés | Endpoints | État | Tests |
|---|---|---|---|---|
| Auth/session | `auth_service`, `session_controller`, login/register | `/auth/login,register,refresh`, `/users/me` | ✅ solide | session_controller, auth_user |
| Profil | `account/edit_account_screen` | `/users/me` (PATCH) | ✅ | (via session) |
| Home | `home/home_screen` (+ badge notif) | `/notifications/me/unread-count` | ✅ | notification_badge |
| Parcels | `parcels/*` (5) | `/parcels` (CRUD) | ✅ | parcel_model, detail_screens |
| Trips | `trips/*` (5) | `/trips` (CRUD) | ✅ | trip_model, detail_screens |
| Marketplace | `marketplace/marketplace_screens` | `/parcels`, `/trips` (filtré client) | ✅ | (indirect) |
| Bookings | `bookings/*` (5) | `/bookings`, `/bookings/:id`, `.../confirm-*`, `.../cancel*` | ✅ | booking_model, booking_tracking(+widget), codes_visibility, pricing |
| Messaging | `messages/*` (3) | `/messaging/conversations`, `/messaging/bookings/:id/messages` | ✅ MVP | message_model |
| Wallet | `wallet/*` (2) | `/payments/me/wallet` (lecture) | ✅ lecture seule | wallet_model |
| KYC | `kyc/*` (4) | `/kyc/me`, `/kyc`, `/kyc/uploads` (multipart) | ✅ | kyc_service, kyc_widget |
| Payments | `payments/*` (2) | `/payments/create-checkout-session`, `.../confirm-checkout-session` | ✅ | payment_service, payment_widget |
| Tracking | `bookings/widgets/tracking_actions` | `.../confirm-pickup`, `.../:id` (in_transit), `.../confirm-delivery`, `.../cancel*` | ✅ | booking_tracking(+widget) |
| Notifications | `notifications/*` (4) | `/notifications/me`, `.../unread-count`, `.../:id/read`, `.../me/read-all` | ✅ | notification(+badge+screen) |
| Support | `support/*` (6) | `/support-tickets/me`, `POST /`, `/:id`, `/:id/messages` | ✅ (sauf pièces jointes) | support_advanced, detail_widget, security_qa |
| Legal | `legal/legal_screen` | — (statique) | ✅ | — |
| Config | `core/config/app_config` | dart-define | ✅ | app_config |
| i18n | `shared/i18n/app_strings` | — | ✅ | status_labels |
| Routing | `app/router`, `app/main_shell` | — | ✅ | widget_test |

## 3. Audit navigation

- Garde d'auth : non connecté → `/login` ; connecté sur `/login|/register|/splash`
  → `/`. Splash pendant restauration. **Aucune boucle**.
- Toutes les routes de détail existent : `/bookings/:id`, `/messages/:bookingId`,
  `/parcels/:id`, `/trips/:id`, `/support/:id`, `/kyc`, `/wallet`, `/legal`,
  `/travelers`, `/senders`, `/support/new`, `/parcels/new`, `/trips/new`.
- Bottom nav : 5 onglets (Accueil, Colis, Trajets, Messages, Compte) via
  `IndexedStack`.
- Deep-link paiement `coligo://payment/*` capté globalement (`PaymentDeepLinkListener`).
- **Aucun lien admin**, **aucune route cassée**, **aucun écran placeholder
  critique**. Notifications support → `/support` (liste) **fonctionne toujours**.
- ⚠️ Limite mineure : `/support/:id` littéral vs `/support/new` — ordre correct
  (littéral avant paramètre), pas de collision.

## 4. Auth / session / profil

- Login/register/logout/restore ; `users/me` ; edit profile.
- **401** : refresh **single-flight** via `/auth/refresh`, rejeu **une seule
  fois** (`__retried`), flux d'auth exclus ; échec → purge storage → déconnecté.
  **Pas de boucle 401**. ✅
- Secure storage (Keychain/Keystore), tokens jamais en clair, **aucun log**.
- **Réponses :** session solide ✅ ; pas de risque de boucle 401 ✅ ; pas de
  donnée sensible loggée ✅. Écrans login/register **non testés en widget** (P1
  couverture).

## 5. KYC mobile

- `/kyc/me` (statut), soumission, upload multipart (`/kyc/uploads`), resubmit si
  rejeté, image_picker (**galerie + caméra**).
- Octets fichier **non loggés**. Parsing statut tolérant.
- **Réponses :** KYC prêt MVP ✅. Limites : upload caméra à **valider sur appareil
  réel** (permission déléguée à l'app caméra système ; manifest sans `CAMERA`,
  fonctionne via intent — à confirmer 91-A). Pas de crash si champs incomplets
  (parsing tolérant).

## 6. Paiements mobile

- Stripe **Checkout hébergé** (URL backend), ouverture navigateur externe,
  retour `coligo://payment/success?session_id=...` / `.../cancel`, confirmation
  `confirm-checkout-session`. Bouton « Payer » (expéditeur, accepted + non payé),
  anti double-tap, gestion erreurs/cancel.
- **Aucun secret Stripe** dans l'app ; **aucun** `release-payment` / `mark-paid`.
- **Réponses :** paiement prêt MVP ✅. Risque deep-link hors contexte : le listener
  parse `session_id` ; un lien sans session → traité « invalid » sans crash
  (couvert par `payment_service_test`). À valider sur appareil réel (91-A).

## 7. Tracking livraison mobile

- confirm-pickup (OTP 6 chiffres), mark-in-transit (`{status:'in_transit'}`
  uniquement), confirm-delivery (OTP), cancel, cancel-with-refund.
- Codes visibles **expéditeur seulement** ; **jamais** `paymentStatus` envoyé ;
  **aucun** release-payment ; états terminaux → aucune action.
- **Réponses :** tracking MVP prêt ✅. Preuves avancées (photo/signature/GPS)
  **absentes et clairement séparées** (phases 89-A). Erreurs backend affichées.

## 8. Notifications mobile

- Liste, unread-count, **badge home** (masqué 0, `99+`), mark-read, mark-all-read,
  navigation depuis `data` (kyc→/kyc, payout→/wallet, booking/payment/dispute/
  review→/bookings/:id, system+message→/messages/:id, system+ticket→/support).
- **Réponses :** notifications in-app prêtes MVP ✅. **Aucun push natif** (voulu).
  Limite : les notifs **support** deep-linkent vers `/support` (liste), pas vers
  `/support/:ticketId` (détail) — amélioration future.

## 9. Support mobile

- Liste, création, **détail + fil**, réponse utilisateur, réponses admin
  affichées, **notes internes filtrées** (backend + garde mobile), aucune route
  admin, aucune pièce jointe. Statuts : fermé → réponse masquée ; résolu →
  réponse possible.
- **Réponses :** support avancé prêt **sauf pièces jointes** ✅ (→ 87-D). Deep-link
  notification support **vers le détail : absent** (ouvre la liste).

## 10. Marketplace / parcels / trips / bookings

- Colis : créer/lister/détail ; Trajets : créer/lister/détail ; Marketplace
  (voyageurs/expéditeurs) ; booking creation + detail ; messaging lié au booking.
- **Réponses :** flux expéditeur cohérent ✅ ; flux voyageur cohérent ✅ ; détails
  accessibles ✅. Actions web présentes mais **absentes mobile** : ouverture de
  **litige** (dispute) depuis mobile (web/admin l'ont) → P2 ; sinon parité MVP.
- ⚠️ Limite : `myParcels`/`myTrips` filtrés **côté client** (pas d'endpoint
  scopé) — OK MVP, à optimiser côté backend à l'échelle (P2).

## 11. Wallet

- Lecture seule (`/payments/me/wallet`) : soldes, transactions, payouts affichés.
- **Aucune** action dangereuse : pas de libération, pas de payout manuel.
- **Réponses :** wallet prêt lecture seule ✅. Aucun risque (aucune mutation).

## 12. i18n FR/EN

- Centralisée (`app_strings.dart`, helper `tr(fr, en)`), labels statut/catégorie.
- Scan heuristique : **aucun littéral FR accentué** hors `s.tr` dans `features`.
- **Réponses :** i18n cohérente ✅. Textes hardcodés critiques : aucun détecté ;
  quelques libellés courts anglais possibles (non bloquant). Corrections : néant
  requis pour la préproduction.

## 13. Configuration API/Web

- `--dart-define=API_BASE_URL` / `WEB_BASE_URL` ; défaut local `10.0.2.2`
  (Android) / `localhost` (web) ; staging/prod = **placeholders `coligo.example`
  non résolvables** (jamais forcés). AAB testé avec `coligo.invalid` (technique).
- **Réponses :** config local/debug correcte ✅ ; **techniquement prête pour prod
  via dart-define** ✅ ; reste pour la vraie préprod : **acheter/configurer le
  domaine réel + backend Azure** et injecter les URLs (P0 externe, phase 90-A).

## 14. Sécurité mobile

- Secure storage (tokens jamais en clair) ✅ ; **aucun** `print`/`debugPrint` ✅ ;
  OTP non stocké/loggé ✅ ; payloads sensibles non loggés ✅.
- Aucune route admin ✅ ; jamais `paymentStatus` ✅ ; jamais `release-payment` ✅.
- `.gitignore` : `key.properties`, `*.jks`, `*.keystore`, `build/`, `.env` ✅.
- Permissions Android : **INTERNET** seulement (KYC caméra déléguée au système).
- Deps : go_router, riverpod, dio, secure_storage, intl, lucide, url_launcher,
  image_picker, app_links — **aucun Firebase/APNs/push**. ✅
- **Réponses :** aucun secret exposé ; fichiers sensibles ignorés ; aucun risque
  de sécurité bloquant identifié.

## 15. Tests

- **166 tests** (25 fichiers). Répartition : bookings/tracking (~5 fichiers),
  paiements (2), notifications (3), support (3), KYC (2), modèles (parcel/trip/
  message/booking/wallet/secondary), config, session, labels, boot.
- **Bien testés** : bookings/tracking, paiements, notifications, support, KYC,
  parsing modèles.
- **Peu/pas testés (widget)** : home dashboard, marketplace, messaging screen,
  wallet screen, legal, account/edit, écrans login/register (P1 couverture).
- Aucun vrai backend appelé, aucun secret requis, aucun test flaky (le test
  « renvoi après erreur » a été volontairement retiré en 87-E pour éviter la
  fragilité SnackBar).

## 16. Builds

- `flutter pub get` : **OK**.
- `flutter analyze` : **No issues found!**
- `flutter test` : **166/166**.
- `flutter build apk --debug` (10.0.2.2) : **OK**.
- `flutter build appbundle --release` (coligo.invalid, technique) : **OK** (54.3 MB).
- Builds pnpm backend/web/admin : **non lancés** (optionnels « ne pas forcer si
  lent » ; audit mobile lecture seule, contrats déjà confirmés par lecture source).

## 17. Tableau global préproduction

| Domaine | État mobile | Tests | Build | Risque | Action nécessaire | Priorité |
|---|---|---|---|---|---|---|
| Auth/session | ✅ solide | ✅ (unit) | ✅ | faible | tests widget login/register | P1 |
| Profil | ✅ | partiel | ✅ | faible | — | P2 |
| Home/dashboard | ✅ | badge only | ✅ | faible | test widget home | P2 |
| Parcels | ✅ | ✅ modèle | ✅ | faible | — | P2 |
| Trips | ✅ | ✅ modèle | ✅ | faible | — | P2 |
| Marketplace | ✅ | indirect | ✅ | moyen | filtrage client → scoped backend | P2 |
| Bookings | ✅ | ✅ fort | ✅ | faible | — | — |
| Messaging | ✅ MVP | modèle only | ✅ | moyen | test widget conversation | P1 |
| KYC | ✅ | ✅ | ✅ | moyen | valider caméra/perm sur appareil | P1 |
| Paiements | ✅ | ✅ | ✅ | moyen | valider deep-link sur appareil | P1 |
| Wallet | ✅ lecture | ✅ modèle | ✅ | faible | — | P2 |
| Tracking | ✅ | ✅ fort | ✅ | faible | preuves avancées (89-A) | P2 |
| Notifications | ✅ | ✅ | ✅ | faible | deep-link support détail | P2 |
| Support | ✅ (sauf PJ) | ✅ | ✅ | faible | pièces jointes (87-D) | P2 |
| Legal | ✅ statique | — | ✅ | faible | — | P3 |
| i18n | ✅ cohérente | labels | ✅ | faible | revue EN complète | P2 |
| Navigation | ✅ | boot | ✅ | faible | — | — |
| Config API/Web | ✅ dart-define | ✅ | ✅ | **élevé** | **domaine réel + Azure** | **P0** |
| Sécurité | ✅ | ✅ (invariants) | ✅ | faible | — | — |
| Release Android | ✅ AAB signé | — | ✅ | moyen | test appareil réel | P1 |
| iOS | ❌ non configuré | — | — | moyen | setup macOS/TestFlight | P2 |
| Backend alignment | ✅ | — | — | faible | — | — |
| Web/admin alignment | ✅ (MVP) | — | — | faible | dispute mobile (parité) | P2 |

## 18. Priorités

- **P0 (bloquant préprod réelle)** : configuration **domaine réel + backend Azure**
  (externe, injecté via dart-define) — phase **90-A**. *(Aucun P0 de code.)*
- **P1 (avant bêta)** : test **Android appareil réel** (permissions, caméra KYC,
  deep-link paiement) ; **couverture de tests** des écrans non testés
  (login/register, conversation, home).
- **P2 (amélioration)** : marketplace filtrage scoped backend ; deep-link
  notification support → détail ; dispute mobile (parité web) ; revue i18n EN ;
  iOS setup.
- **P3 (plus tard)** : mobile money Afrique, pièces jointes support, preuves
  livraison (photo/signature/GPS), améliorations legal.

## 19. Roadmap recommandée (à ne PAS démarrer maintenant)

- **PHASE 88-B** — corrections P0/P1 mobile (couverture tests écrans manquants).
- **PHASE 88-C** — QA globale mobile renforcée.
- **PHASE 87-D** — pièces jointes support (backend d'abord).
- **PHASE 89-A** — preuves livraison avancées (backend/mobile).
- **PHASE 90-A** — vraie préproduction domaine/Azure (**débloque le P0**).
- **PHASE 91-A** — test Android réel.
- **PHASE 92-A** — préparation iOS macOS/TestFlight.
- **PHASE 93-A** — mobile money Afrique (audit fournisseurs).

## 20. Limites restantes

- Domaine/Azure réels non configurés (placeholders) — **P0 externe**.
- Pièces jointes support, preuves livraison, mobile money : **non implémentés**
  (volontairement, phases dédiées).
- Push natif absent (voulu) ; notifications = in-app uniquement.
- Écrans UI non couverts en tests widget (login/register/home/marketplace/
  messaging/wallet) — dette de tests, non bloquante.
- Parcels/trips filtrés côté client (pas d'endpoint scopé) — à optimiser backend.
- iOS non configuré/testé.
